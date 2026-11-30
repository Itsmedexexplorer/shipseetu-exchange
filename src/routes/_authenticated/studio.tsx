import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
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

function StudioScreen() {
  const t = useT();
  const { draft, patchDraft, guestPreview } = useShilp();
  const navigate = useNavigate();
  const [cleaned, setCleaned] = useState(draft.enhanced ? draft.photo : null);
  const [showCleaned, setShowCleaned] = useState(draft.enhanced);
  const canClean = !draft.photoId || draft.enhanced;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [backdrop, setBackdrop] = useState("#f6f5f2");
  const [brighten, setBrighten] = useState(false);
  const renderFrame = useRef<((color: string, light: boolean) => string) | null>(null);
  const pending = useRef<AbortController | null>(null);
  const photo = draft.originalPhoto ?? draft.photo;
  const selected = showCleaned && cleaned ? cleaned : photo;

  useEffect(() => () => pending.current?.abort(), []);

  async function enhancePhoto() {
    if (!photo || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const { cutoutPhoto, frameStudioPhoto } = await import("@/lib/browser-photo");
      const cutout = await cutoutPhoto(photo);
      const preview = frameStudioPhoto(cutout, backdrop, brighten);
      if (!controller.signal.aborted) {
        renderFrame.current = (color, light) => frameStudioPhoto(cutout, color, light);
        setCleaned(preview);
        setShowCleaned(true);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : t("photoStudio.error"));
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
        <h1 className="text-4xl leading-tight font-bold text-forest">{t("photoStudio.review")}</h1>
        {selected ? (
          <>
            <img
              className="aspect-[4/3] w-full rounded-3xl bg-sand object-contain"
              src={selected}
              alt={showCleaned ? t("photoStudio.cleaned") : t("photoStudio.original")}
            />
            {showCleaned && renderFrame.current ? (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label>
                  Frame{" "}
                  <select
                    className="rounded-full border px-3 py-2"
                    value={backdrop}
                    disabled={busy}
                    onChange={(event) => {
                      const color = event.currentTarget.value;
                      setBackdrop(color);
                      setCleaned(renderFrame.current?.(color, brighten) ?? null);
                    }}
                  >
                    <option value="#f6f5f2">Studio white</option>
                    <option value="#e6e6e6">Soft gray</option>
                    <option value="#222222">Charcoal</option>
                  </select>
                </label>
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
                  Brighten
                </label>
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-terracotta-deep">
                {error}
              </p>
            ) : null}
            {cleaned || !canClean || guestPreview ? (
              <Btn onClick={() => void continueWithPhoto()} disabled={busy}>
                {t("photoStudio.use")}
              </Btn>
            ) : null}
            {canClean ? (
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
            ) : null}
            {canClean && !cleaned && !guestPreview ? (
              <Btn variant="ghost" onClick={() => void continueWithPhoto()} disabled={busy}>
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
