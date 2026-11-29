import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, IndianRupee } from "lucide-react";
import { Btn, Screen, Title, TopBar } from "@/components/shilp/ui";
import { advisePrice } from "@/lib/ai-demo";
import { rupees, useShilp } from "@/lib/shilp-store";
import { hasListingDetails, isListingPrice } from "@/lib/validate";

export const Route = createFileRoute("/_authenticated/price")({
  head: () => ({
    meta: [
      { title: "Find your fair price — ShipSeetu Exchange" },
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
  const { draft, patchDraft, ready } = useShilp();
  const navigate = useNavigate();
  const c = draft.costs;
  const total = (Number(c.material) || 0) + (Number(c.labour) || 0) + (Number(c.other) || 0);
  const advice = advisePrice(total);
  const price = String(advice.target);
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
            {rupees(advice.target)}
          </p>
          <p className="mt-2 text-sm text-forest/78">
            {rupees(advice.low)} to {rupees(advice.high)}
          </p>
        </div>
        <dl className="divide-y divide-forest/13 border-y border-forest/13 text-forest">
          <div className="flex justify-between gap-3 py-3">
            <dt>Total cost</dt>
            <dd className="font-bold tabular-nums">{rupees(advice.total)}</dd>
          </div>
          <div className="flex justify-between gap-3 py-3">
            <dt>Estimated margin</dt>
            <dd className="font-bold tabular-nums">{rupees(advice.profit)}</dd>
          </div>
        </dl>
      </div>
      <div className="mt-auto px-5 pt-6 pb-7">
        <Btn
          variant="forest"
          disabled={!ready || (hasDetails && (total <= 0 || !isListingPrice(price)))}
          onClick={() => {
            if (!hasDetails) {
              void navigate({ to: "/edit" });
              return;
            }
            if (total <= 0 || !isListingPrice(price)) return;
            patchDraft({ price });
            void navigate({ to: "/review" });
          }}
        >
          {hasDetails ? `Use ${rupees(advice.target)}` : "Add listing details"}{" "}
          <ArrowRight size={18} aria-hidden="true" />
        </Btn>
      </div>
    </Screen>
  );
}
