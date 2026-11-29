import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
import { analyzeProduct, type ListingResult } from "@/lib/ai.functions";
import { DEMO_TRANSCRIPT, generateListing } from "@/lib/ai-demo";
import { useShilp } from "@/lib/shilp-store";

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
            language: draft.spokenLanguage ?? language ?? "en",
          },
        }),
      };
    }
    void running.current.promise
      .then((listing) => {
        if (cancelled) return;
        const { price, quantity, ...details } = listing;
        patchDraft({
          ...details,
          ...(price && !draft.price ? { price } : {}),
          ...(quantity && draft.stockCount == null ? { stockCount: Number(quantity) } : {}),
        });
        void navigate({ to: "/listing", replace: true });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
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

  return (
    <Screen>
      <TopBar title="Listing" />
      {error ? (
        <div className="flex flex-1 flex-col justify-center gap-4 px-7 text-forest">
          <h1 className="text-3xl font-bold">Your draft</h1>
          <p role="status">{error}</p>
          {!guestPreview && draft.photoId && draft.transcript.trim() ? (
            <Btn
              variant="forest"
              onClick={() => {
                setError("");
                setAttempt((value) => value + 1);
              }}
            >
              Try again
            </Btn>
          ) : null}
          <Btn
            variant="outline"
            onClick={() => {
              patchDraft({ description: draft.description || draft.transcript });
              void navigate({ to: "/edit", replace: true });
            }}
          >
            Write it myself
          </Btn>
        </div>
      ) : (
        <div
          className="flex flex-1 flex-col justify-center gap-3 px-7 py-14 text-forest"
          role="status"
        >
          <LoaderCircle
            size={35}
            className="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          <h1 className="text-4xl font-bold">Writing your draft</h1>
          <p>Checking your photo against your story.</p>
        </div>
      )}
    </Screen>
  );
}
