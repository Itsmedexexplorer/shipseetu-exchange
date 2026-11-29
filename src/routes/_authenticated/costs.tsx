import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Btn, Field, Screen, Title, TopBar } from "@/components/shilp/ui";
import { rupees, useShilp } from "@/lib/shilp-store";
import { useState } from "react";
import { digitsOnly, LIMITS } from "@/lib/validate";

export const Route = createFileRoute("/_authenticated/costs")({
  head: () => ({
    meta: [
      { title: "Know your real cost — ShipSeetu Exchange" },
      {
        name: "description",
        content: "Add material, labour and packaging costs to get a fair price.",
      },
      { property: "og:title", content: "Know your real cost" },
      { property: "og:description", content: "Simple numbers, no financial jargon." },
    ],
  }),
  component: CostsScreen,
});

function CostsScreen() {
  const { draft, patchDraft } = useShilp();
  const navigate = useNavigate();
  const [warn, setWarn] = useState(false);
  const c = draft.costs;
  const total = (Number(c.material) || 0) + (Number(c.labour) || 0) + (Number(c.other) || 0);

  const setCost = (k: keyof typeof c, v: string) => {
    setWarn(false);
    patchDraft({ costs: { ...c, [k]: digitsOnly(v, LIMITS.price) } });
  };

  const go = () => {
    if (total <= 0) return setWarn(true);
    navigate({ to: "/price" });
  };

  return (
    <Screen>
      <TopBar title="Listing" />
      <Title sub="Enter the cost of making one piece.">Your costs</Title>

      <div className="space-y-4 px-5">
        <Field
          label="Material cost"
          inputMode="numeric"
          placeholder="₹"
          value={c.material}
          onChange={(e) => setCost("material", e.target.value)}
        />
        <Field
          label="Labour (your time)"
          inputMode="numeric"
          placeholder="₹"
          value={c.labour}
          onChange={(e) => setCost("labour", e.target.value)}
        />
        <Field
          label="Packaging / other"
          inputMode="numeric"
          placeholder="₹"
          value={c.other}
          onChange={(e) => setCost("other", e.target.value)}
        />
        <Field
          label="Production time (optional)"
          placeholder="e.g. 3 days"
          maxLength={40}
          value={c.days}
          onChange={(e) => patchDraft({ costs: { ...c, days: e.target.value } })}
        />

        <div className="flex items-center justify-between gap-3 rounded-2xl bg-patina px-4 py-3 text-forest">
          <p className="text-sm font-semibold">Total cost</p>
          <p className="text-xl font-bold tabular-nums">{rupees(total)}</p>
        </div>
        {warn ? (
          <p role="alert" className="text-sm text-terracotta-deep">
            Enter at least one cost.
          </p>
        ) : null}
      </div>

      <div className="mt-auto px-5 pt-8 pb-8">
        <Btn variant="forest" onClick={go}>
          See price suggestion
        </Btn>
      </div>
    </Screen>
  );
}
