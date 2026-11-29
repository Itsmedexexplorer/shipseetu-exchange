import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, AudioLines, ImageOff, PackageCheck, PackageX, Search } from "lucide-react";
import { useRef, useState } from "react";
import { BottomNav } from "@/components/shilp/BottomNav";
import { Empty } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import {
  inventoryStatuses,
  validateInventorySearch,
  type InventorySearch,
} from "@/lib/listing-search";
import { rupees, useShilp, type Product } from "@/lib/shilp-store";
import { useStockStatus } from "@/lib/use-stock-status";

export const Route = createFileRoute("/_authenticated/catalog")({
  validateSearch: validateInventorySearch,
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

const filterKey = {
  all: "catalog.all",
  published: "catalog.published",
  draft: "catalog.drafts",
  soldout: "catalog.soldout",
} as const;

const stockDetail = {
  published: "catalog.stockAvailable",
  draft: "catalog.stockDraft",
  soldout: "catalog.stockSoldOut",
} as const;

function CatalogScreen() {
  const { myProducts: products, resetDraft, language } = useShilp();
  const t = useT();
  const navigate = useNavigate();
  const catalogNavigate = Route.useNavigate();
  const filters = Route.useSearch();
  const { q = "", status = "all" } = filters;
  const activeFilter = useRef<HTMLButtonElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const changeSearch = (patch: InventorySearch) =>
    void catalogNavigate({
      search: (previous) => validateInventorySearch({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });

  const term = q.trim().toLocaleLowerCase();
  const list = products
    .filter((item) => item.title.toLocaleLowerCase().includes(term))
    .filter((item) => status === "all" || item.status === status);

  const addListing = () => {
    resetDraft();
    void navigate({ to: "/voice" });
  };
  const title = t("studio.inventory");
  const searchLabel = language === "hi" ? "सूची में खोजें" : "Search inventory";

  return (
    <main
      id="workspace-content"
      tabIndex={-1}
      className="relative flex min-h-full flex-1 flex-col bg-ivory px-4 pt-3 text-forest sm:px-6 desktop:px-0 desktop:pt-0"
    >
      <header className="market-header rounded-[1.4rem] bg-patina px-4 py-4 sm:px-6 desktop:px-8 desktop:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-brand text-[clamp(2rem,6vw,3.5rem)] leading-tight">{title}</h1>
            <p className="text-sm font-medium text-forest/75">
              {products.length}{" "}
              {products.length === 1 ? t("catalog.product") : t("catalog.products")}
            </p>
          </div>
          <button
            type="button"
            onClick={addListing}
            className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-4 text-sm font-bold text-ivory desktop:min-h-12 desktop:px-5 desktop:text-base"
          >
            <AudioLines size={18} aria-hidden="true" /> {t("studio.newListing")}
          </button>
        </div>
        <label className="mt-4 flex w-full max-w-md items-center gap-2 rounded-full border border-forest/25 bg-white px-3 focus-within:border-forest">
          <Search size={18} aria-hidden="true" className="shrink-0" />
          <input
            type="search"
            maxLength={120}
            className="min-h-11 min-w-0 flex-1 rounded-full bg-transparent px-1 text-base focus-visible:outline-offset-0"
            aria-label={searchLabel}
            placeholder={searchLabel}
            value={q}
            onChange={(event) => changeSearch({ q: event.target.value })}
          />
        </label>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {inventoryStatuses.map((item) => (
            <button
              key={item}
              ref={status === item ? activeFilter : undefined}
              type="button"
              onClick={() => changeSearch({ status: item })}
              aria-pressed={status === item}
              className={`press min-h-11 rounded-full px-3 text-sm font-semibold ${
                status === item
                  ? "bg-forest text-ivory"
                  : "border border-forest/20 bg-ivory text-forest"
              }`}
            >
              {t(filterKey[item])}
            </button>
          ))}
        </div>
      </header>

      <p role="status" className="sr-only">
        {announcement}
      </p>
      <div className="mt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] desktop:pb-8">
        {list.length === 0 ? (
          <Empty
            title={t(products.length ? "catalog.noMatches" : "catalog.emptyTitle")}
            body={t(products.length ? "catalog.noMatchesBody" : "catalog.emptyBody")}
          />
        ) : (
          <ul role="list" className="inventory-list">
            {list.map((product) => {
              return (
                <li
                  key={product.id}
                  className="inventory-row rounded-2xl border border-forest/15 bg-white/60 p-3 desktop:px-4"
                >
                  <Link
                    to="/product/$id"
                    params={{ id: product.id }}
                    search={{ from: "catalog", filters }}
                    className="press flex min-w-0 items-center gap-3 rounded-xl desktop:gap-4"
                  >
                    <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-sand desktop:size-20">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt=""
                          loading="lazy"
                          className="size-full object-contain"
                        />
                      ) : (
                        <ImageOff size={20} strokeWidth={1.5} aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base leading-tight font-bold [overflow-wrap:anywhere] desktop:text-lg">
                        {product.title}
                      </span>
                      <span className="mt-1 block font-semibold text-terracotta-deep tabular-nums">
                        {rupees(product.price)}
                      </span>
                    </span>
                    <ArrowUpRight
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 text-forest/75"
                    />
                  </Link>
                  <div className="inventory-stock">
                    <div className="min-w-0 leading-tight">
                      <p
                        className={`font-bold ${product.status === "soldout" ? "text-terracotta-deep" : "text-forest"}`}
                      >
                        {t(filterKey[product.status])}
                      </p>
                      <p className="mt-1 text-xs text-forest/75">
                        {t(stockDetail[product.status])}
                      </p>
                    </div>
                    {product.status !== "draft" ? (
                      <StockStatusButton
                        product={product}
                        onSaved={(nextStatus) => {
                          if (status !== "all") activeFilter.current?.focus();
                          setAnnouncement(`${product.title}: ${t(filterKey[nextStatus])}`);
                        }}
                      />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <BottomNav />
    </main>
  );
}

function StockStatusButton({
  product,
  onSaved,
}: {
  product: Product;
  onSaved: (status: "published" | "soldout") => void;
}) {
  const t = useT();
  const stock = useStockStatus();
  const nextStatus = product.status === "soldout" ? "published" : "soldout";
  const Icon = nextStatus === "published" ? PackageCheck : PackageX;

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={stock.saving}
        aria-busy={stock.saving}
        onClick={async () => {
          if (await stock.save(product.id, nextStatus)) onSaved(nextStatus);
        }}
        className="press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-forest/25 bg-ivory px-2.5 text-center text-sm font-semibold hover:bg-patina disabled:opacity-65 desktop:px-3"
      >
        <Icon size={16} className="shrink-0" aria-hidden="true" />
        {t(
          stock.saving
            ? "detail.stockSaving"
            : nextStatus === "published"
              ? "detail.backInStock"
              : "detail.markSoldOut",
        )}
      </button>
      {stock.failed ? (
        <p role="alert" className="text-sm font-semibold text-terracotta-deep">
          {t("detail.stockSaveFailed")}
        </p>
      ) : null}
    </div>
  );
}
