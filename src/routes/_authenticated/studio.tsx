import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Info, LoaderCircle, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";
import { listingPhotoRequest } from "@/lib/listing-photos";

export const Route = createFileRoute("/_authenticated/studio")({
  head: () => ({
    meta: [
      { title: "AI Image Studio — ShilpSetu" },
      {
        name: "description",
        content: "Clean background, better lighting and studio framing for your product photo.",
      },
      { property: "og:title", content: "Make your product shine" },
      { property: "og:description", content: "Studio quality in seconds." },
    ],
  }),
  component: StudioScreen,
});

const frames = [
  { color: "#f6f5f2", label: "photoStudio.frameWhite" },
  { color: "#e6e6e6", label: "photoStudio.frameGray" },
  { color: "#222222", label: "photoStudio.frameCharcoal" },
] as const;

function StudioScreen() {
  const t = useT();
  const { draft, patchDraft, guestPreview } = useShilp();
  const navigate = useNavigate();
  const [cleaned, setCleaned] = useState(draft.enhanced ? draft.photo : null);
  const [showCleaned, setShowCleaned] = useState(draft.enhanced);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [backdrop, setBackdrop] = useState("#f6f5f2");
  const [brighten, setBrighten] = useState(false);
  const renderFrame = useRef<((color: string, light: boolean) => string) | null>(null);
  const pending = useRef<AbortController | null>(null);
  const photo = draft.originalPhoto ?? draft.photo;
  const selected = showCleaned && cleaned ? cleaned : photo;

  useEffect(() => () => pending.current?.abort(), []);

  async function browserCleanup(source: string) {
    const { cutoutPhoto, frameStudioPhoto } = await import("@/lib/browser-photo");
    const cutout = await cutoutPhoto(source);
    renderFrame.current = (color, light) => frameStudioPhoto(cutout, color, light);
    return frameStudioPhoto(cutout, backdrop, brighten);
  }

  async function enhancePhoto() {
    if (!photo || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setFallbackUsed(false);
    let photoId = draft.photoId;
    try {
      if (guestPreview) {
        const preview = await browserCleanup(photo);
        if (!controller.signal.aborted) {
          setCleaned(preview);
          setShowCleaned(true);
        }
        return;
      }

      if (!photoId) {
        const id = draft.pendingPhotoId ?? crypto.randomUUID();
        patchDraft({ pendingPhotoId: id });
        const uploaded = await listingPhotoRequest<{ id: string }>(
          `/api/listing-photos?id=${id}`,
          { image: photo },
          controller.signal,
        );
        photoId = uploaded.id;
        patchDraft({ photoId, pendingPhotoId: null });
      }

      const result = await listingPhotoRequest<{ image: string }>(
        "/api/enhance-photo",
        { id: photoId },
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setCleaned(result.image);
        setShowCleaned(true);
      }
    } catch (aiError) {
      if (controller.signal.aborted) return;
      try {
        const preview = await browserCleanup(photo);
        if (!guestPreview) {
          const id = photoId ?? draft.pendingPhotoId ?? crypto.randomUUID();
          patchDraft({ pendingPhotoId: id });
          const uploaded = await listingPhotoRequest<{ id: string }>(
            `/api/listing-photos?id=${id}`,
            { image: photo, studioImage: preview },
            controller.signal,
          );
          photoId = uploaded.id;
          patchDraft({ photoId, pendingPhotoId: null });
        }
        if (!controller.signal.aborted) {
          setCleaned(preview);
          setShowCleaned(true);
          setFallbackUsed(true);
        }
      } catch (fallbackError) {
        if (!controller.signal.aborted) {
          setError(
            fallbackError instanceof Error
              ? fallbackError.message
              : aiError instanceof Error
                ? aiError.message
                : t("photoStudio.error"),
          );
        }
      }
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const continueWithPhoto = async () => {
    if (!selected || !photo || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      let photoId = draft.photoId;
      const enhanced = showCleaned && Boolean(cleaned);
      if (!guestPreview && !photoId && navigator.onLine) {
        const id = draft.pendingPhotoId ?? crypto.randomUUID();
        patchDraft({ pendingPhotoId: id });
        const result = await listingPhotoRequest<{ id: string }>(
          `/api/listing-photos?id=${id}`,
          { image: photo, ...(enhanced ? { studioImage: selected } : {}) },
          controller.signal,
        );
        photoId = result.id;
      }
      if (controller.signal.aborted) return;
      patchDraft({ photo: selected, photoId, enhanced, pendingPhotoId: null });
      void navigate({ to: draft.transcript.trim() ? "/processing" : "/voice" });
    } catch (err) {
      if (!controller.signal.aborted)
        setError(err instanceof Error ? err.message : t("capture.uploadError"));
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title={t("capture.photo")} />
      <div className="flex flex-1 flex-col gap-4 px-6 pt-6 pb-9">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h1 className="text-4xl leading-tight font-bold text-forest">
            {t("photoStudio.review")}
          </h1>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="press inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-forest/80 hover:bg-surface"
              >
                <Info size={16} aria-hidden="true" />
                {t("photoStudio.beta")}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              aria-label={t("photoStudio.beta")}
              className="w-[min(18rem,calc(100vw-2rem))] rounded-2xl border-forest/15 bg-surface text-sm leading-relaxed text-forest motion-reduce:animate-none"
            >
              {t("photoStudio.betaInfo")}
            </PopoverContent>
          </Popover>
        </div>
        {selected ? (
          <>
            <img
              className="aspect-[4/3] w-full rounded-3xl bg-sand object-contain"
              src={selected}
              alt={showCleaned ? t("photoStudio.cleaned") : t("photoStudio.original")}
            />
            {showCleaned && renderFrame.current ? (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <span id="studio-frame-label">{t("photoStudio.frame")}</span>
                  <Select
                    value={backdrop}
                    disabled={busy}
                    onValueChange={(color) => {
                      setBackdrop(color);
                      setCleaned(renderFrame.current?.(color, brighten) ?? null);
                    }}
                  >
                    <SelectTrigger
                      aria-labelledby="studio-frame-label"
                      className="press h-11 w-auto min-w-36 gap-3 rounded-full border-forest/20 bg-surface px-4 text-forest"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent
                      align="start"
                      className="rounded-2xl border-forest/15 bg-surface text-forest motion-reduce:animate-none"
                    >
                      {frames.map(({ color, label }) => (
                        <SelectItem
                          key={color}
                          value={color}
                          className="min-h-11 cursor-pointer rounded-xl pl-3 focus:bg-patina focus:text-forest"
                        >
                          <span className="inline-flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="size-3.5 shrink-0 rounded-full border border-black/15"
                              style={{ backgroundColor: color }}
                            />
                            {t(label)}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={brighten}
                    disabled={busy}
                    onChange={(event) => {
                      const light = event.currentTarget.checked;
                      setBrighten(light);
                      setCleaned(renderFrame.current?.(backdrop, light) ?? null);
                    }}
                  />
                  {t("photoStudio.brighten")}
                </label>
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-terracotta-deep">
                {error}
              </p>
            ) : null}
            {fallbackUsed ? (
              <p role="status" className="text-sm text-forest/75">
                {t("photoStudio.fallbackUsed")}
              </p>
            ) : null}
            {cleaned ? (
              <Btn onClick={() => void continueWithPhoto()} disabled={busy}>
                {t("photoStudio.use")}
              </Btn>
            ) : null}
            <Btn
              variant={cleaned || guestPreview ? "outline" : "forest"}
              disabled={busy}
              onClick={() => {
                if (cleaned) setShowCleaned((previous) => !previous);
                else void enhancePhoto();
              }}
              icon={
                busy ? (
                  <LoaderCircle
                    size={18}
                    className="animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : (
                  <Sparkles size={18} aria-hidden="true" />
                )
              }
            >
              {busy
                ? t("photoStudio.cleaning")
                : cleaned
                  ? showCleaned
                    ? t("photoStudio.seeOriginal")
                    : t("photoStudio.seeCleaned")
                  : t("photoStudio.clean")}
            </Btn>
            {!cleaned ? (
              <Btn
                variant={guestPreview ? "forest" : "ghost"}
                onClick={() => void continueWithPhoto()}
                disabled={busy}
              >
                {t("photoStudio.useOriginal")}
              </Btn>
            ) : null}
          </>
        ) : (
          <Btn onClick={() => void navigate({ to: "/capture" })}>{t("photoStudio.add")}</Btn>
        )}
      </div>
    </Screen>
  );
}
