import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDownUp,
  ArrowUpRight,
  AudioLines,
  ChevronDown,
  ImageOff,
  IndianRupee,
  Languages,
  MapPin,
  Search,
  Shapes,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { BottomNav } from "@/components/shilp/BottomNav";
import { MarketplaceVoice } from "@/components/shilp/MarketplaceVoice";
import { AppearanceControl } from "@/components/shilp/AppearanceControl";
import { Empty } from "@/components/shilp/ui";
import { useT } from "@/lib/i18n";
import { rupees, useShilp } from "@/lib/shilp-store";

type Sort = "new" | "low" | "high";
type MarketSearch = { q?: string; craft?: string; place?: string; maxPrice?: number; sort?: Sort };
const priceSteps = [500, 1500, 3000, 10000];

function validateMarketSearch(search: Record<string, unknown>): MarketSearch {
  const result: MarketSearch = {};
  if (typeof search["q"] === "string" && search["q"]) result.q = search["q"].slice(0, 60);
  if (typeof search["craft"] === "string" && search["craft"])
    result.craft = search["craft"].slice(0, 120);
  if (typeof search["place"] === "string" && search["place"])
    result.place = search["place"].slice(0, 180);
  const maxPrice = Number(search["maxPrice"]);
  if (priceSteps.includes(maxPrice)) result.maxPrice = maxPrice;
  const sort = search["sort"];
  if (sort === "low" || sort === "high") result.sort = sort;
  return result;
}

export const Route = createFileRoute("/market")({
  validateSearch: validateMarketSearch,
  head: () => ({
    meta: [
      { title: "Marketplace · ShilpSetu" },
      { name: "description", content: "Find handmade crafts and contact the maker directly." },
    ],
  }),
  component: MarketScreen,
});

function MarketScreen() {
  const { marketProducts, marketStatus, retryMarket, role, signedIn, accountId } = useShilp();
  const t = useT();
  const navigate = Route.useNavigate();
  const { q = "", craft = "", place = "", maxPrice = 0, sort = "new" } = Route.useSearch();
  const [openFilters, setOpenFilters] = useState(false);
  const changeSearch = (patch: MarketSearch) =>
    void navigate({
      search: (previous) => validateMarketSearch({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });

  const { crafts, places, ceiling } = useMemo(() => {
    const crafts = new Set<string>();
    const places = new Set<string>();
    let ceiling = 0;
    for (const product of marketProducts) {
      const craft = (product.craft || product.category || "").trim();
      const location = (product.seller?.location || "").trim();
      if (craft) crafts.add(craft);
      if (location) places.add(location);
      ceiling = Math.max(ceiling, Number(product.price) || 0);
    }
    return { crafts: [...crafts].sort(), places: [...places].sort(), ceiling };
  }, [marketProducts]);

  const term = q.trim().toLocaleLowerCase();
  const list = useMemo(() => {
    const matches = marketProducts.filter((product) => {
      if (craft && (product.craft || product.category || "").trim() !== craft) return false;
      if (place && (product.seller?.location || "").trim() !== place) return false;
      if (maxPrice && (Number(product.price) || 0) > maxPrice) return false;
      if (!term) return true;
      const index = [
        product.title,
        product.craft,
        product.category,
        product.material,
        product.seller?.name,
        product.seller?.location,
        ...(product.keywords ?? []),
      ]
        .join(" ")
        .toLocaleLowerCase();
      return term.split(/\s+/).every((word) => index.includes(word));
    });
    if (sort === "low") return matches.sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === "high") return matches.sort((a, b) => Number(b.price) - Number(a.price));
    return matches.sort((a, b) => b.createdAt - a.createdAt);
  }, [marketProducts, term, craft, place, maxPrice, sort]);

  const activeCount =
    Number(Boolean(craft)) +
    Number(Boolean(place)) +
    Number(Boolean(maxPrice)) +
    Number(sort !== "new");
  const clearFilters = () => changeSearch({ craft: "", place: "", maxPrice: 0, sort: "new" });
  const chooseCraft = (value: string) => changeSearch({ craft: value });
  const studioReady = signedIn && role === "artisan" && accountId;
  const isLoading = marketStatus === "loading" && marketProducts.length === 0;
  const isUnavailable = marketStatus === "unavailable" && marketProducts.length === 0;

  return (
    <main className="min-w-0 bg-ivory px-4 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] text-forest sm:px-6 desktop:px-0 desktop:pt-0 desktop:pb-8">
      <header className="rounded-[1.55rem] bg-patina px-4 pt-5 pb-4 sm:px-6 sm:py-6 desktop:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div>
            <h1 className="text-[clamp(2rem,6.5vw,3.35rem)] leading-[1.05] font-bold">
              {t("market.name")}
            </h1>
            <p className="mt-1 text-sm text-forest/80 sm:text-base">{t("market.title")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {studioReady ? (
              <Link
                to="/home"
                className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-3.5 text-sm font-bold text-ivory"
              >
                <AudioLines size={17} strokeWidth={1.8} aria-hidden="true" /> {t("studio.heading")}
              </Link>
            ) : (
              <Link
                to="/setup"
                search={{ as: "artisan", from: "market" }}
                className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/35 px-3.5 text-sm font-bold"
              >
                <AudioLines size={17} strokeWidth={1.8} aria-hidden="true" /> {t("market.sell")}
              </Link>
            )}
            <Link
              to="/language"
              search={{ from: "market" }}
              title={t("market.language")}
              aria-label={t("market.language")}
              className="press grid size-11 place-items-center rounded-full border border-forest/25"
            >
              <Languages size={19} strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <AppearanceControl compact />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <div className="relative flex min-h-[3.125rem] min-w-0 flex-1 items-center gap-2 rounded-full border border-forest/24 bg-surface px-2.5 focus-within:border-forest">
            <Search size={19} strokeWidth={1.75} aria-hidden="true" className="ml-1 shrink-0" />
            <input
              type="search"
              maxLength={60}
              value={q}
              onChange={(event) => changeSearch({ q: event.target.value })}
              placeholder={t("market.searchHint")}
              aria-label={t("market.search")}
              className="min-h-11 min-w-0 flex-1 rounded-full bg-transparent text-sm placeholder:text-forest/75 focus-visible:outline-offset-0 sm:text-base [&::-webkit-search-cancel-button]:appearance-none"
            />
            {q ? (
              <button
                type="button"
                onClick={() => changeSearch({ q: "" })}
                title={t("market.searchClear")}
                aria-label={t("market.searchClear")}
                className="press grid size-11 shrink-0 place-items-center rounded-full"
              >
                <X size={17} aria-hidden="true" />
              </button>
            ) : null}
            <MarketplaceVoice onSearch={(text) => changeSearch({ q: text })} />
          </div>
          <button
            type="button"
            onClick={() => setOpenFilters((open) => !open)}
            aria-controls="market-filters"
            aria-expanded={openFilters}
            aria-label={t("market.filters")}
            title={t("market.filters")}
            className={`press inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-2 rounded-full border px-2.5 font-semibold sm:px-4 desktop:hidden ${openFilters || activeCount ? "border-forest bg-forest text-ivory" : "border-forest/28 bg-surface text-forest"}`}
          >
            <SlidersHorizontal size={18} strokeWidth={1.8} aria-hidden="true" />
            <span className="hidden sm:inline">{t("market.filters")}</span>
            {activeCount ? <span className="font-bold tabular-nums">{activeCount}</span> : null}
          </button>
        </div>
      </header>
      <div className="desktop:mt-6 desktop:grid desktop:grid-cols-[minmax(12rem,14rem)_minmax(0,1fr)] desktop:items-start desktop:gap-7">
        <aside
          id="market-filters"
          aria-label={t("market.filters")}
          className={`${openFilters ? "block" : "hidden"} mt-3 rounded-2xl border border-forest/15 bg-surface/55 p-4 desktop:sticky desktop:top-5 desktop:mt-0 desktop:block desktop:p-5`}
        >
          <h2 className="mb-4 hidden text-lg font-bold desktop:block">{t("market.filters")}</h2>
          <div className="grid gap-3 min-[360px]:grid-cols-2 desktop:grid-cols-1">
            <FilterSelect
              Icon={Shapes}
              label={t("market.byCraft")}
              value={craft}
              onValue={chooseCraft}
            >
              <option value="">{t("market.allCrafts")}</option>
              {craft && !crafts.includes(craft) ? <option>{craft}</option> : null}
              {crafts.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </FilterSelect>
            <FilterSelect
              Icon={MapPin}
              label={t("market.byPlace")}
              value={place}
              onValue={(value) => changeSearch({ place: value })}
            >
              <option value="">{t("market.allPlaces")}</option>
              {place && !places.includes(place) ? <option>{place}</option> : null}
              {places.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </FilterSelect>
            <FilterSelect
              Icon={IndianRupee}
              label={t("market.byPrice")}
              value={String(maxPrice)}
              onValue={(value) => changeSearch({ maxPrice: Number(value) })}
            >
              <option value="0">{t("market.anyPrice")}</option>
              {priceSteps
                .filter((step) => ceiling === 0 || step < ceiling * 2 || step === maxPrice)
                .map((step) => (
                  <option key={step} value={step}>
                    {t("market.under")} {rupees(step)}
                  </option>
                ))}
            </FilterSelect>
            <FilterSelect
              Icon={ArrowDownUp}
              label={t("market.sort")}
              value={sort}
              onValue={(value) => changeSearch({ sort: value as Sort })}
            >
              <option value="new">{t("market.sortNew")}</option>
              <option value="low">{t("market.sortLow")}</option>
              <option value="high">{t("market.sortHigh")}</option>
            </FilterSelect>
          </div>
          {activeCount ? (
            <button
              type="button"
              onClick={clearFilters}
              className="press mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold underline underline-offset-4"
            >
              <X size={15} aria-hidden="true" /> {t("market.clear")}
            </button>
          ) : null}
        </aside>

        <section aria-label={t("market.name")} className="min-w-0">
          {crafts.length > 1 ? (
            <div
              aria-label={t("market.byCraft")}
              role="group"
              className="mt-4 flex gap-2 overflow-x-auto py-1 [scrollbar-width:thin] desktop:mt-0 desktop:flex-wrap"
            >
              {[
                "",
                ...crafts.slice(0, 4).filter((item) => item !== craft),
                ...(craft ? [craft] : []),
              ].map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={craft === item}
                  onClick={() => chooseCraft(item)}
                  className={`press min-h-11 max-w-[13rem] shrink-0 truncate rounded-full border px-3.5 text-sm font-semibold ${craft === item ? "border-forest bg-forest text-ivory" : "border-forest/24 bg-surface/55"}`}
                >
                  {item || t("market.allCrafts")}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-4 mb-2 text-sm font-medium text-forest/75" aria-live="polite">
            {isLoading
              ? t("market.loading")
              : isUnavailable
                ? ""
                : `${list.length} ${t(list.length === 1 ? "market.result" : "market.results")}`}
          </div>

          {isLoading ? (
            <div
              aria-hidden="true"
              className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 desktop:grid-cols-3 desktop:min-[86rem]:grid-cols-4"
            >
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="aspect-[1/1.15] rounded-2xl bg-sand motion-safe:animate-pulse"
                />
              ))}
            </div>
          ) : list.length === 0 ? (
            <div>
              <Empty
                title={t(
                  isUnavailable
                    ? "market.loadError"
                    : marketProducts.length
                      ? "market.noMatchTitle"
                      : "market.emptyTitle",
                )}
                body={t(
                  isUnavailable
                    ? "market.loadErrorBody"
                    : marketProducts.length
                      ? "market.noMatchBody"
                      : "market.emptyBody",
                )}
              />
              {isUnavailable ? (
                <button
                  type="button"
                  onClick={retryMarket}
                  className="press mx-auto mt-2 block min-h-11 font-bold underline underline-offset-4"
                >
                  {t("market.retry")}
                </button>
              ) : null}
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-x-3 gap-y-4 min-[360px]:grid-cols-2 sm:gap-5 desktop:grid-cols-3 desktop:min-[86rem]:grid-cols-4">
              {list.map((product, index) => (
                <li key={product.id} className="min-w-0">
                  <Link
                    to="/product/$id"
                    params={{ id: product.id }}
                    className="press group flex h-full flex-col overflow-hidden rounded-2xl border border-forest/15 bg-surface/62 hover:border-forest/32"
                  >
                    <div className="relative grid aspect-square place-items-center overflow-hidden bg-sand desktop:aspect-[4/3]">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt=""
                          loading={index < 2 ? "eager" : "lazy"}
                          decoding="async"
                          className="absolute inset-0 size-full object-contain"
                        />
                      ) : (
                        <span className="flex flex-col items-center gap-2 text-sm text-forest/75">
                          <ImageOff size={25} strokeWidth={1.5} aria-hidden="true" />{" "}
                          {t("market.noPhoto")}
                        </span>
                      )}
                      {product.status === "soldout" ? (
                        <span className="absolute top-2 left-2 rounded-full bg-ivory px-2.5 py-1 text-xs font-bold">
                          {t("catalog.soldout")}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-1 flex-col p-3 sm:p-4">
                      <h2 className="line-clamp-2 text-base leading-snug font-bold sm:text-lg">
                        {product.title}
                      </h2>
                      <p className="mt-1 truncate text-xs text-forest/75 sm:text-sm">
                        {product.seller?.name || t("market.anArtisan")}
                      </p>
                      {product.seller?.location ? (
                        <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-forest/75 sm:text-sm">
                          <MapPin
                            size={13}
                            strokeWidth={1.7}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{product.seller.location}</span>
                        </p>
                      ) : null}
                      <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
                        <p className="font-bold text-terracotta-deep tabular-nums sm:text-lg">
                          {rupees(product.price)}
                        </p>
                        <span
                          className="grid size-8 shrink-0 place-items-center rounded-full bg-patina group-hover:bg-forest group-hover:text-ivory"
                          aria-hidden="true"
                        >
                          <ArrowUpRight size={16} strokeWidth={1.8} />
                        </span>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <BottomNav />
    </main>
  );
}

function FilterSelect({
  Icon,
  label,
  value,
  onValue,
  children,
}: {
  Icon: LucideIcon;
  label: string;
  value: string;
  onValue: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="min-w-0">
      <span className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
        <Icon size={16} strokeWidth={1.75} aria-hidden="true" /> {label}
      </span>
      <span className="relative block">
        <select
          value={value}
          aria-label={label}
          onChange={(event) => onValue(event.target.value)}
          className="min-h-11 w-full appearance-none truncate rounded-xl border border-forest/25 bg-surface px-2.5 pr-7 text-sm text-forest"
        >
          {children}
        </select>
        <ChevronDown
          size={15}
          className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2"
          aria-hidden="true"
        />
      </span>
    </label>
  );
}
