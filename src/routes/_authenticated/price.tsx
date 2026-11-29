import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, IndianRupee } from "lucide-react";
import { useState } from "react";
import { Btn, Field, Screen, Title, TopBar } from "@/components/shilp/ui";
import { rupees, useShilp } from "@/lib/shilp-store";
import { hasListingDetails, isListingPrice } from "@/lib/validate";

export const Route = createFileRoute("/_authenticated/price")({
  head: () => ({
    meta: [
      { title: "Find your fair price — ShilpSetu" },
      {
        name: "description",
        content: "An explainable price range based on your costs, time and skill.",
      },
      { property: "og:title", content: "Find your fair price" },
      { property: "og:description", content: "Not a random number — here is the why." },
    ],
  }),
  component: PriceScreen,
});

function PriceScreen() {
  const { draft, patchDraft, ready, marketProducts } = useShilp();
  const navigate = useNavigate();
  const [margin, setMargin] = useState("25");
  const [override, setOverride] = useState<string | null>(null);
  const c = draft.costs;
  const total = (Number(c.material) || 0) + (Number(c.labour) || 0) + (Number(c.other) || 0);
  const marginRate = Math.min(80, Number(margin)) / 100;
  const floor = Math.ceil(total / (1 - marginRate));
  const matches = [draft.craft, draft.category]
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  const comparable = marketProducts
    .filter(
      (product) =>
        product.id !== draft.listingId &&
        [product.craft, product.category].some((value) =>
          matches.includes(value.trim().toLowerCase()),
        ),
    )
    .map((item) => Number(item.price))
    .filter((value) => Number.isSafeInteger(value) && value > 0)
    .sort((a, b) => a - b);
  const middle = Math.floor(comparable.length / 2);
  const median =
    comparable.length % 2
      ? comparable[middle]
      : comparable.length
        ? Math.round(((comparable[middle - 1] ?? 0) + (comparable[middle] ?? 0)) / 2)
        : undefined;
  const suggested = total > 0 ? Math.max(floor, median ?? 0) : (median ?? 0);
  const price = override ?? (draft.price || (suggested > 0 ? String(suggested) : ""));
  const hasDetails = ready && hasListingDetails(draft.title, draft.description);

  return (
    <Screen>
      <TopBar title="Listing" />
      <Title sub="Based on the costs you entered.">Price suggestion</Title>
      <div className="space-y-4 px-5">
        <div className="rounded-[1.45rem] bg-patina p-5 text-forest">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <IndianRupee size={17} strokeWidth={1.75} aria-hidden="true" /> Suggested price
          </p>
          <p className="mt-2 text-5xl leading-none font-bold tabular-nums">
            {suggested ? rupees(suggested) : "—"}
          </p>
          <p className="mt-2 text-sm text-forest/78">
            {median !== undefined
              ? `${comparable.length} comparable asking prices · median ${rupees(median)}`
              : "No comparable listings for this craft yet."}
          </p>
        </div>
        <dl className="divide-y divide-forest/13 border-y border-forest/13 text-forest">
          <div className="flex justify-between gap-3 py-3">
            <dt>Total cost</dt>
            <dd className="font-bold tabular-nums">{rupees(total)}</dd>
          </div>
          <div className="flex justify-between gap-3 py-3">
            <dt>Price to meet target margin</dt>
            <dd className="font-bold tabular-nums">{rupees(floor)}</dd>
          </div>
        </dl>
        <Field
          label="Target profit margin (%)"
          inputMode="numeric"
          maxLength={2}
          value={margin}
          hint="Enter 0–80%."
          onChange={(event) =>
            setMargin(
              event.target.value === "" ? "" : String(Math.min(80, Number(event.target.value))),
            )
          }
        />
        <Field
          label="Your price per piece (₹)"
          inputMode="numeric"
          value={price}
          onChange={(event) => setOverride(event.target.value)}
        />
        {suggested > 0 ? (
          <button
            type="button"
            className="min-h-11 text-sm font-bold underline"
            onClick={() => setOverride(String(suggested))}
          >
            Use suggested price
          </button>
        ) : null}
      </div>
      <div className="mt-auto px-5 pt-6 pb-7">
        <Btn
          variant="forest"
          disabled={!ready || (hasDetails && !isListingPrice(price))}
          onClick={() => {
            if (!hasDetails) {
              void navigate({ to: "/edit" });
              return;
            }
            if (!isListingPrice(price)) return;
            patchDraft({ price });
            void navigate({ to: "/review" });
          }}
        >
          {hasDetails ? "Confirm price for review" : "Add listing details"}{" "}
          <ArrowRight size={18} aria-hidden="true" />
        </Btn>
      </div>
    </Screen>
  );
}
