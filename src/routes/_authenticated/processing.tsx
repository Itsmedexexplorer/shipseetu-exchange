import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
import { analyzeProduct, type ListingResult } from "@/lib/ai.functions";
import { DEMO_TRANSCRIPT, generateListing } from "@/lib/ai-demo";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";
import { LIMITS } from "@/lib/validate";
import "./processing.css";

export const Route = createFileRoute("/_authenticated/processing")({
  head: () => ({
    meta: [
      { title: "Creating your catalog — ShilpSetu" },
      {
        name: "description",
        content: "Your photo and your story become a complete product listing.",
      },
      { property: "og:title", content: "Creating your catalog" },
      { property: "og:description", content: "Photo, voice and price in one pass." },
    ],
  }),
  component: ProcessingScreen,
});

function ProcessingScreen() {
  const t = useT();
  const { draft, patchDraft, language, guestPreview, ready } = useShilp();
  const navigate = useNavigate();
  const analyze = useServerFn(analyzeProduct);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const running = useRef<{ attempt: number; promise: Promise<ListingResult> } | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (guestPreview && draft.transcript.trim() === DEMO_TRANSCRIPT) {
      patchDraft(generateListing(DEMO_TRANSCRIPT));
      void navigate({ to: "/listing", replace: true });
      return;
    }
    if (guestPreview || !draft.photoId || !draft.transcript.trim()) {
      setError(guestPreview ? t("draft.writeHere") : t("draft.needInputs"));
      return;
    }
    let cancelled = false;
    if (running.current?.attempt !== attempt) {
      running.current = {
        attempt,
        promise: analyze({
          data: {
            photoId: draft.photoId,
            useStudio: draft.enhanced,
            transcript: draft.transcript,
            language: draft.spokenLanguage ?? language ?? "en",
          },
        }),
      };
    }
    const request = running.current;
    void request.promise
      .then((listing) => {
        if (cancelled || running.current !== request) return;
        const { price, quantity, ...details } = listing;
        patchDraft({
          ...details,
          ...(price && !draft.price ? { price } : {}),
          ...(quantity && draft.stockCount == null ? { stockCount: Number(quantity) } : {}),
        });
        void navigate({ to: "/listing", replace: true });
      })
      .catch((err: unknown) => {
        if (cancelled || running.current !== request) return;
        setError(
          err instanceof Error && err.message && err.message !== "Server Error"
            ? err.message
            : t("draft.error"),
        );
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, attempt]);

  const editManually = () => {
    running.current = null;
    patchDraft({ description: draft.description || draft.transcript.slice(0, LIMITS.description) });
    void navigate({ to: "/edit", replace: true });
  };

  const photo = draft.photo || draft.originalPhoto;

  return (
    <Screen className="min-h-[100dvh]">
      <TopBar title={t("draft.listing")} />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
        <h1 className="text-center text-3xl font-bold">{t("draft.title")}</h1>
        {photo ? (
          <img
            src={photo}
            alt={t("capture.productPhoto")}
            className="mx-auto w-full max-h-[49dvh] rounded-3xl object-contain"
          />
        ) : null}
        <div className="space-y-3 text-center" role="status">
          {error ? (
            <p>{error}</p>
          ) : (
            <>
              <p className="text-xl font-semibold">
                {ready ? t("draft.writing") : t("draft.opening")}
              </p>
              <div aria-hidden="true" className="draft-progress mx-auto">
                <span />
              </div>
            </>
          )}
        </div>
        <div className="mt-auto flex flex-col gap-3 pt-3">
          {error && !guestPreview && draft.photoId && draft.transcript.trim() ? (
            <Btn
              onClick={() => {
                setError("");
                setAttempt((value) => value + 1);
              }}
            >
              {t("draft.retry")}
            </Btn>
          ) : null}
          <Btn variant="outline" disabled={!ready} onClick={editManually}>
            {t("draft.manual")}
          </Btn>
        </div>
      </div>
    </Screen>
  );
}
