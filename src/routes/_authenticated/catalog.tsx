import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AudioLines, ChevronRight } from "lucide-react";
import { useState } from "react";
import { BottomNav } from "@/components/shilp/BottomNav";
import { Empty, StatusChip } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { rupees, useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/catalog")({
  head: () => ({
    meta: [
      { title: "My Catalog — ShipSeetu Exchange" },
      {
        name: "description",
        content: "Your own digital storefront: published listings and drafts in one place.",
      },
      { property: "og:title", content: "My Catalog" },
      { property: "og:description", content: "Every craft you have listed so far." },
    ],
  }),
  component: CatalogScreen,
});

const filters = ["All", "Published", "Drafts", "Out of stock"] as const;
const filterKey = {
  All: "catalog.all",
  Published: "catalog.published",
  Drafts: "catalog.drafts",
  "Out of stock": "catalog.soldout",
} as const;

function CatalogScreen() {
  const { myProducts: products, resetDraft, language } = useShilp();
  const t = useT();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");

  const list = products
    .filter((item) => item.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    .filter((p) =>
      filter === "All"
        ? true
        : filter === "Published"
          ? p.status === "published"
          : filter === "Out of stock"
            ? p.status === "soldout"
            : p.status === "draft",
    );

  const addListing = () => {
    resetDraft();
    void navigate({ to: "/voice" });
  };
  const title = t("studio.inventory");
  const searchLabel = language === "hi" ? "सूची में खोजें" : "Search inventory";

  return (
    <div className="relative flex min-h-full flex-1 flex-col bg-ivory">
      <header className="mx-4 rounded-[1.45rem] bg-patina px-4 pt-5 pb-3 sm:mx-5">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="font-bold text-[clamp(2rem,7vw,3.2rem)] leading-tight text-forest">
            {title}
          </h1>
          <p className="shrink-0 text-xs font-semibold opacity-65 desktop:hidden">
            {products.length} {products.length === 1 ? t("catalog.product") : t("catalog.products")}
          </p>
          <button
            type="button"
            onClick={addListing}
            className="press hidden min-h-12 items-center gap-2 rounded-full bg-terracotta px-5 font-bold text-white desktop:inline-flex"
          >
            <AudioLines size={18} aria-hidden="true" /> {t("studio.newListing")}
          </button>
        </div>
        <input
          type="search"
          className="mt-4 block min-h-12 w-full max-w-sm rounded-full border border-forest/25 bg-white px-4"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`press min-h-11 shrink-0 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap ${
                filter === f
                  ? "bg-forest text-ivory"
                  : "border border-forest/20 bg-ivory text-forest"
              }`}
            >
              {t(filterKey[f])}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-4 space-y-4 px-5 pb-[calc(9rem+env(safe-area-inset-bottom))] desktop:space-y-0 desktop:pb-8">
        {list.length === 0 ? (
          <Empty title={t("catalog.emptyTitle")} body={t("catalog.emptyBody")} />
        ) : (
          list.map((p) => (
            <Link
              key={p.id}
              to="/product/$id"
              params={{ id: p.id }}
              className="press block overflow-hidden rounded-2xl bg-white ring-1 ring-charcoal/10 desktop:grid desktop:grid-cols-[5rem_1fr] desktop:items-center desktop:gap-5 desktop:rounded-none desktop:border-b desktop:border-forest/15 desktop:bg-transparent desktop:py-3 desktop:ring-0"
            >
              {p.image ? (
                <img
                  src={p.image}
                  alt={p.title}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover desktop:aspect-square desktop:rounded-xl"
                />
              ) : (
                <div className="aspect-[16/10] w-full bg-sand desktop:aspect-square desktop:rounded-xl" />
              )}
              <div className="flex items-center gap-3 p-4 desktop:px-0 desktop:py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-extrabold">{p.title}</p>
                  <p className="font-bold text-terracotta">{rupees(p.price)}</p>
                </div>
                <StatusChip status={p.status} />
                <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-forest/75" />
              </div>
            </Link>
          ))
        )}
      </div>

      <button
        onClick={addListing}
        className="press fixed right-6 bottom-[calc(7rem+env(safe-area-inset-bottom))] z-30 flex h-14 items-center gap-2 rounded-full bg-terracotta px-6 font-extrabold text-white shadow-[0_16px_36px_-12px_rgba(0,0,0,.6)] desktop:hidden"
      >
        <AudioLines size={20} aria-hidden="true" /> {t("studio.newListing")}
      </button>

      <BottomNav />
    </div>
  );
}
