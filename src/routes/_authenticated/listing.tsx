import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AiBadge, Btn, Screen, Title, TopBar } from "@/components/shilp/ui";
import { rupees, useShilp } from "@/lib/shilp-store";
import { useT } from "@/lib/i18n";
import { hasListingDetails, isListingPrice } from "@/lib/validate";

export const Route = createFileRoute("/_authenticated/listing")({
  validateSearch: (search: Record<string, unknown>): { source?: "transcript" } =>
    search["source"] === "transcript" ? { source: "transcript" } : {},
  head: () => ({
    meta: [
      { title: "Your product story is ready — ShilpSetu" },
      {
        name: "description",
        content: "An editable title, description and keywords written from your voice.",
      },
      { property: "og:title", content: "Your product story is ready" },
      { property: "og:description", content: "Every AI field stays editable." },
    ],
  }),
  component: ListingScreen,
});

function ListingScreen() {
  const { draft, guestPreview, ready } = useShilp();
  const { source } = Route.useSearch();
  const t = useT();
  const hasPrice = isListingPrice(draft.price);
  const canSetPrice = ready && hasListingDetails(draft.title, draft.description);
  const navigate = useNavigate();
  return (
    <Screen>
      <TopBar title="Listing" />
      <Title>{guestPreview && source !== "transcript" ? "Your sample draft" : "Your draft"}</Title>

      <div className="px-5">
        {draft.photo ? (
          <div className="relative overflow-hidden rounded-[1.35rem] bg-sand">
            <img
              src={draft.photo}
              alt={draft.title || "Product"}
              className="aspect-[4/3] w-full object-contain"
            />
            {guestPreview || source === "transcript" ? null : (
              <span className="absolute top-3 left-3">
                <AiBadge />
              </span>
            )}
          </div>
        ) : null}

        <div className="mt-4 space-y-1 divide-y divide-forest/13">
          {draft.reviewNote ? (
            <p
              role="status"
              className="mb-2 rounded-xl bg-terracotta/10 px-3 py-2 font-semibold text-terracotta-deep"
            >
              {draft.reviewNote}
            </p>
          ) : null}
          <Block label="Product title">
            <p className="text-2xl leading-tight font-extrabold">{draft.title}</p>
          </Block>
          <Block label="Description">
            <p className="leading-relaxed opacity-80">{draft.description}</p>
          </Block>
          <Block label="Keywords">
            <div className="flex flex-wrap gap-2">
              {draft.keywords.map((k) => (
                <span
                  key={k}
                  className="rounded-full bg-sage/25 px-3 py-1.5 text-sm font-bold text-forest"
                >
                  {k}
                </span>
              ))}
            </div>
          </Block>
          <div className="grid grid-cols-2 gap-3">
            <Block label="Category">
              <p className="font-bold">{draft.category}</p>
            </Block>
            <Block label="Material">
              <p className="font-bold">{draft.material}</p>
            </Block>
          </div>
          {draft.craft ? <Block label="Craft type">{draft.craft}</Block> : null}
          {hasPrice || draft.stockCount != null ? (
            <div className="grid grid-cols-2 gap-3">
              {hasPrice ? (
                <Block label={t("publishReview.price")}>
                  <p className="font-bold">{rupees(draft.price)}</p>
                </Block>
              ) : null}
              {draft.stockCount != null ? (
                <Block label={t("detail.inStock")}>
                  <p className="font-bold">{draft.stockCount}</p>
                </Block>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-auto space-y-2 px-5 pt-8 pb-8">
        {!canSetPrice && ready ? (
          <p className="text-sm text-forest/75">
            Add a title and description before setting a price.
          </p>
        ) : null}
        <Btn
          variant="forest"
          disabled={!canSetPrice}
          onClick={() => navigate({ to: hasPrice ? "/review" : "/costs" })}
        >
          {hasPrice ? t("publishReview.heading") : "Set a price"}
        </Btn>
        {hasPrice ? (
          <Btn variant="outline" onClick={() => navigate({ to: "/costs" })}>
            Check fair price
          </Btn>
        ) : null}
        <Btn variant="ghost" onClick={() => navigate({ to: "/edit" })}>
          Edit draft
        </Btn>
      </div>
    </Screen>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="py-3">
      <p className="mb-1 text-sm font-semibold text-forest/75">{label}</p>
      {children}
    </div>
  );
}
