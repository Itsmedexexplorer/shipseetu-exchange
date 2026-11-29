import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
import { analyzeProduct, type ListingResult } from "@/lib/ai.functions";
import { DEMO_TRANSCRIPT, generateListing } from "@/lib/ai-demo";
import { useShilp } from "@/lib/shilp-store";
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
      setError(
        guestPreview
          ? "Write your draft here."
          : "Add a photo and a craft story to generate a draft.",
      );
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
            language: language ?? "en",
          },
        }),
      };
    }
    const request = running.current;
    void request.promise
      .then((listing) => {
        if (cancelled || running.current !== request) return;
        patchDraft(listing);
        void navigate({ to: "/listing", replace: true });
      })
      .catch((err: unknown) => {
        if (cancelled || running.current !== request) return;
        setError(
          err instanceof Error && err.message && err.message !== "Server Error"
            ? err.message
            : "Couldn’t draft your listing. Your photo and story are saved.",
        );
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, attempt]);

  const editManually = () => {
    running.current = null;
    patchDraft({ description: draft.description || draft.transcript });
    void navigate({ to: "/edit", replace: true });
  };

  const photo = draft.photo || draft.originalPhoto;

  return (
    <Screen className="min-h-[100dvh]">
      <TopBar title="Listing" />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
        <h1 className="text-center text-3xl font-bold">Your draft</h1>
        {photo ? (
          <img
            src={photo}
            alt="Your product photo"
            className="mx-auto w-full max-h-[49dvh] rounded-3xl object-contain"
          />
        ) : null}
        <div className="space-y-3 text-center" role="status">
          {error ? (
            <p>{error}</p>
          ) : (
            <>
              <p className="text-xl font-semibold">
                {ready ? "Writing your draft…" : "Opening your draft…"}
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
              Try again
            </Btn>
          ) : null}
          <Btn variant="outline" disabled={!ready} onClick={editManually}>
            Edit manually
          </Btn>
        </div>
      </div>
    </Screen>
  );
}
