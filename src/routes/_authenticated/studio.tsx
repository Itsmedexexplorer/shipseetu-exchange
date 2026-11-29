import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";
import { listingPhotoRequest } from "@/lib/listing-photos";
import { shrinkDataUrl } from "@/lib/market-sync";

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const photo = draft.originalPhoto ?? draft.photo;
  const selected = showCleaned && cleaned ? cleaned : photo;

  useEffect(() => () => pending.current?.abort(), []);

  async function enhancePhoto() {
    if (!photo || pending.current) return;
    if (guestPreview) {
      setError(t("photoStudio.signIn"));
      return;
    }
    if (!draft.photoId) {
      setError(t("photoStudio.reupload"));
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const { image } = await listingPhotoRequest<{ image: string }>(
        "/api/enhance-photo",
        { id: draft.photoId },
        controller.signal,
      );
      const preview = await shrinkDataUrl(image);
      if (!controller.signal.aborted) {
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

  const continueWithPhoto = () => {
    if (!selected) return;
    patchDraft({ photo: selected, enhanced: showCleaned && Boolean(cleaned) });
    void navigate({ to: draft.transcript.trim() ? "/processing" : "/voice" });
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
            {error ? (
              <p role="alert" className="text-sm text-terracotta-deep">
                {error}
              </p>
            ) : null}
            {cleaned || guestPreview ? (
              <Btn onClick={continueWithPhoto} disabled={busy}>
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
            {!cleaned && !guestPreview ? (
              <Btn variant="ghost" onClick={continueWithPhoto} disabled={busy}>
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
