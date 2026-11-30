import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Btn, Screen, TopBar } from "@/components/shilp/ui";
import { analyzeProduct, type ListingResult } from "@/lib/ai.functions";
import { DEMO_TRANSCRIPT, generateListing } from "@/lib/ai-demo";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";
import { hasListingDetails } from "@/lib/validate";
import { listingFromTranscript } from "@/lib/listing-transcript";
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

  const prepareFromWords = (aiCosts?: ListingResult["costs"]) => {
    const local = listingFromTranscript(draft.transcript);
    return {
      title: draft.title || local.title,
      description: draft.description || local.description,
      material: draft.material || local.material,
      category: draft.category || local.category,
      craft: draft.craft || local.craft,
      price: draft.price || local.price,
      stockCount: draft.stockCount ?? local.stockCount,
      costs: {
        material: draft.costs.material || aiCosts?.material || local.costs.material,
        labour: draft.costs.labour || aiCosts?.labour || local.costs.labour,
        other: draft.costs.other || aiCosts?.other || local.costs.other,
        days: draft.costs.days || aiCosts?.days || local.costs.days,
      },
    };
  };

  useEffect(() => {
    if (!ready) return;
    const openTranscriptDraft = (listing?: ListingResult) => {
      const local = prepareFromWords(listing?.costs);
      if (!hasListingDetails(local.title, local.description)) return false;
      patchDraft({
        ...local,
        price: draft.price || listing?.price || local.price,
        stockCount:
          draft.stockCount ?? (listing?.quantity ? Number(listing.quantity) : local.stockCount),
      });
      void navigate({ to: "/listing", search: { source: "transcript" }, replace: true });
      return true;
    };
    if (guestPreview && draft.transcript.trim() === DEMO_TRANSCRIPT) {
      patchDraft(generateListing(DEMO_TRANSCRIPT));
      void navigate({ to: "/listing", replace: true });
      return;
    }
    if (guestPreview || !draft.photoId || !draft.transcript.trim()) {
      if (draft.transcript.trim() && openTranscriptDraft()) return;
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
        const { price, quantity, costs, ...details } = listing;
        if (!hasListingDetails(details.title, details.description) && openTranscriptDraft(listing))
          return;
        const local = prepareFromWords(costs);
        patchDraft({
          ...details,
          material: details.material || local.material,
          category: details.category || local.category,
          craft: details.craft || local.craft,
          price: draft.price || price || local.price,
          stockCount: draft.stockCount ?? (quantity ? Number(quantity) : local.stockCount),
          costs: local.costs,
        });
        void navigate({ to: "/listing", replace: true });
      })
      .catch((err: unknown) => {
        if (cancelled || running.current !== request) return;
        if (openTranscriptDraft()) return;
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
    patchDraft(prepareFromWords());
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
