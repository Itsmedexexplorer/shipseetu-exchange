import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AudioLines, ImageOff, Search } from "lucide-react";
import { useRef, useState } from "react";
import { BottomNav } from "@/components/shilp/BottomNav";
import { StockVoiceDialog } from "@/components/shilp/StockVoiceDialog";
import { Empty, WorkspaceHeading } from "@/components/shilp/ui";
import { haptic } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import {
  inventoryStatuses,
  validateInventorySearch,
  type InventorySearch,
} from "@/lib/listing-search";
import { rupees, useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/_authenticated/catalog")({
  validateSearch: validateInventorySearch,
  head: () => ({
    meta: [
      { title: "My Catalog — ShilpSetu" },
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
  const { myProducts: products, draft, resetDraft, language } = useShilp();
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
    <main id="workspace-content" tabIndex={-1} className="workspace-content">
      <WorkspaceHeading
        title={title}
        art="inventory"
        actions={
          <button
            type="button"
            onClick={addListing}
            className="press matte-control matte-press-primary bg-primary text-primary-foreground"
          >
            <AudioLines size={18} aria-hidden="true" /> {t("studio.newListing")}
          </button>
        }
      >
        <div className="inventory-toolbar">
          <label className="matte-search">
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

          <div className="inventory-filters">
            {inventoryStatuses.map((item) => (
              <button
                key={item}
                ref={status === item ? activeFilter : undefined}
                type="button"
                onClick={() => {
                  if (item === status) return;
                  haptic();
                  changeSearch({ status: item });
                }}
                aria-pressed={status === item}
                className="press matte-control workspace-tab shrink-0 whitespace-nowrap"
              >
                {t(filterKey[item])}
              </button>
            ))}
          </div>
        </div>
      </WorkspaceHeading>

      <p role="status" className="sr-only">
        {announcement}
      </p>
      <div className="workspace-body">
        {list.length === 0 ? (
          <Empty
            title={t(products.length ? "catalog.noMatches" : "catalog.emptyTitle")}
            body={t(products.length ? "catalog.noMatchesBody" : "catalog.emptyBody")}
          />
        ) : (
          <ul role="list" className="inventory-list">
            {list.map((product) => (
              <li key={product.id} className="inventory-row">
                <Link
                  to="/product/$id"
                  params={{ id: product.id }}
                  search={{ from: "catalog", filters }}
                  className="inventory-identity"
                >
                  <span className="inventory-thumbnail">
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
                  <span className="inventory-name">
                    <span className="block text-base leading-tight font-bold [overflow-wrap:anywhere] desktop:text-lg">
                      {product.title}
                    </span>
                    <span className="mt-1 block font-semibold text-terracotta-deep tabular-nums">
                      {rupees(product.price)}
                    </span>
                  </span>
                  <span className="inventory-state">
                    <span className="inventory-status">{t(filterKey[product.status])}</span>
                    <span className="inventory-stock-note">
                      {product.status === "published" && product.stockCount != null
                        ? `${language === "hi" ? "स्टॉक में" : "In stock"}: ${product.stockCount}`
                        : t(stockDetail[product.status])}
                    </span>
                  </span>
                </Link>
                <div className="inventory-action">
                  {product.status !== "draft" ? (
                    <StockVoiceDialog
                      product={product}
                      onSaved={(nextStatus) => {
                        if (status !== "all" && status !== nextStatus) {
                          requestAnimationFrame(() => activeFilter.current?.focus());
                        }
                        setAnnouncement(`${product.title}: ${t(filterKey[nextStatus])}`);
                      }}
                    />
                  ) : draft.listingId === product.id ? (
                    <Link to="/edit" className="press matte-control inventory-action__button">
                      {t("edit.heading")}
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <BottomNav />
    </main>
  );
}
