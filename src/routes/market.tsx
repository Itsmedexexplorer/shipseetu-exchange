import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDownUp,
  ArrowUpRight,
  AudioLines,
  ImageOff,
  ImagePlus,
  IndianRupee,
  Languages,
  MapPin,
  Search,
  Shapes,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { rankByPhoto } from "@/lib/visual-search";
import { BottomNav } from "@/components/shilp/BottomNav";
import { MarketplaceVoice } from "@/components/shilp/MarketplaceVoice";
import { AppearanceControl } from "@/components/shilp/AppearanceControl";
import { Empty, WorkspaceHeading } from "@/components/shilp/ui";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { guestPreviewEnabled } from "@/lib/guest-preview.functions";
import { useT } from "@/lib/i18n";
import { priceSteps, validateMarketSearch, type MarketSearch } from "@/lib/listing-search";
import { rupees, useShilp } from "@/lib/shilp-store";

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
  const { marketProducts, marketStatus, retryMarket, role, signedIn } = useShilp();
  const t = useT();
  const navigate = Route.useNavigate();
  const filters = Route.useSearch();
  const { q = "", craft = "", place = "", maxPrice = 0, sort = "new" } = filters;
  const [openFilters, setOpenFilters] = useState(false);
  const [imageScores, setImageScores] = useState<Map<string, number> | null>(null);
  const [imageStatus, setImageStatus] = useState("");
  const imageSearch = useRef<AbortController | null>(null);
  useEffect(() => () => imageSearch.current?.abort(), []);
  async function searchImage(file: File) {
    imageSearch.current?.abort();
    const controller = new AbortController();
    imageSearch.current = controller;
    setImageScores(null);
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) {
      setImageStatus("Choose an image under 10 MB.");
      return;
    }
    setImageStatus("Comparing listing photos…");
    try {
      const scores = await rankByPhoto(file, marketProducts, controller.signal);
      if (controller.signal.aborted) return;
      setImageScores(scores.size ? scores : null);
      setImageStatus(
        scores.size
          ? "Sorted by visual similarity to your photo."
          : "No listing photos could be compared.",
      );
    } catch {
      if (!controller.signal.aborted)
        setImageStatus("Couldn’t open that image. Try a different photo.");
    }
  }
  const filterButton = useRef<HTMLButtonElement>(null);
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
    if (imageScores)
      return matches
        .filter((product) => imageScores.has(product.id))
        .sort((a, b) => imageScores.get(a.id)! - imageScores.get(b.id)!);
    if (sort === "low") return matches.sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === "high") return matches.sort((a, b) => Number(b.price) - Number(a.price));
    return matches.sort((a, b) => b.createdAt - a.createdAt);
  }, [marketProducts, term, craft, place, maxPrice, sort, imageScores]);

  const activeCount =
    Number(Boolean(craft)) +
    Number(Boolean(place)) +
    Number(Boolean(maxPrice)) +
    Number(sort !== "new");
  const clearFilters = () => changeSearch({ craft: "", place: "", maxPrice: 0, sort: "new" });
  const chooseCraft = (value: string) => changeSearch({ craft: value });
  const studioReady = signedIn && role === "artisan";
  const isLoading = marketStatus === "loading" && marketProducts.length === 0;
  const isUnavailable = marketStatus === "unavailable" && marketProducts.length === 0;
  const configured = isSupabaseConfigured();

  return (
    <main id="workspace-content" tabIndex={-1} className="workspace-content">
      <WorkspaceHeading
        title={t("market.name")}
        art="market"
        actions={
          <>
            <Link
              to="/language"
              search={{ from: "market" }}
              title={t("market.language")}
              aria-label={t("market.language")}
              className="press matte-icon"
            >
              <Languages size={19} strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <AppearanceControl compact />
          </>
        }
      />
      <div className="workspace-body">
        <div className="workspace-market-tools">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="text-sm text-muted-foreground sm:text-base">{t("market.title")}</p>
            {studioReady ? (
              <Link
                to="/home"
                className="press matte-control matte-press-primary bg-primary text-primary-foreground"
              >
                <AudioLines size={17} strokeWidth={1.8} aria-hidden="true" /> {t("studio.heading")}
              </Link>
            ) : (
              <Link
                to={signedIn ? "/accounts" : "/onboarding"}
                className="press matte-control workspace-tab"
              >
                <AudioLines size={17} strokeWidth={1.8} aria-hidden="true" /> {t("market.sell")}
              </Link>
            )}
          </div>

          <div className="mt-4 flex items-center gap-2 desktop:mt-6 desktop:max-w-2xl">
            <div className="matte-search flex-1">
              <Search size={19} strokeWidth={1.75} aria-hidden="true" className="ml-1 shrink-0" />
              <input
                type="search"
                maxLength={60}
                value={q}
                onChange={(event) => changeSearch({ q: event.target.value })}
                placeholder={t("market.searchHint")}
                aria-label={t("market.search")}
                className="min-h-11 min-w-0 flex-1 rounded-full bg-transparent text-base placeholder:text-forest/75 focus-visible:outline-offset-0 [&::-webkit-search-cancel-button]:appearance-none"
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
              ref={filterButton}
              type="button"
              onClick={() => setOpenFilters((open) => !open)}
              aria-controls="market-filters"
              aria-expanded={openFilters}
              className={`press inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-2 rounded-full border px-2.5 font-semibold sm:px-4 desktop:hidden ${openFilters || activeCount ? "border-forest bg-forest text-ivory" : "border-forest/28 bg-surface text-forest"}`}
            >
              <SlidersHorizontal size={18} strokeWidth={1.8} aria-hidden="true" />
              <span className="text-sm">{t("market.filters")}</span>
              {activeCount ? (
                <span className="text-sm font-bold tabular-nums">({activeCount})</span>
              ) : null}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3">
            <label className="press inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold underline underline-offset-4 focus-within:outline focus-within:outline-2">
              <ImagePlus size={18} aria-hidden="true" /> Search by photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) void searchImage(file);
                  event.currentTarget.value = "";
                }}
              />
            </label>
            {imageScores ? (
              <button
                className="min-h-11 text-sm font-semibold underline"
                type="button"
                onClick={() => {
                  setImageScores(null);
                  setImageStatus("");
                }}
              >
                Clear photo search
              </button>
            ) : null}
            {imageStatus ? (
              <p role="status" className="text-sm text-forest/80">
                {imageStatus}
              </p>
            ) : null}
          </div>
        </div>
        <div className="market-layout">
          <aside
            id="market-filters"
            aria-labelledby="market-filter-title"
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !openFilters || !filterButton.current?.offsetWidth)
                return;
              event.preventDefault();
              setOpenFilters(false);
              filterButton.current.focus();
            }}
            className={`market-sidebar ${openFilters ? "block" : "hidden"} mt-3 rounded-2xl border border-forest/18 bg-surface/60 p-4 desktop:block`}
          >
            <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-x-2 border-b border-forest/12 pb-2">
              <h2 id="market-filter-title" className="text-lg leading-tight font-bold">
                {t("market.filters")}
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (activeCount) clearFilters();
                }}
                aria-disabled={!activeCount}
                className="press min-h-11 text-sm font-semibold underline underline-offset-4 aria-disabled:no-underline aria-disabled:opacity-60"
              >
                {t("market.clear")}
              </button>
            </div>
            <div className="grid gap-x-3 gap-y-4 min-[360px]:grid-cols-2 desktop:grid-cols-1">
              <FilterSelect
                Icon={Shapes}
                label={t("market.byCraft")}
                value={craft}
                onValue={chooseCraft}
              >
                <SelectItem value="filter:">{t("market.allCrafts")}</SelectItem>
                {craft && !crafts.includes(craft) ? (
                  <SelectItem value={`filter:${craft}`}>{craft}</SelectItem>
                ) : null}
                {crafts.map((item) => (
                  <SelectItem key={item} value={`filter:${item}`}>
                    {item}
                  </SelectItem>
                ))}
              </FilterSelect>
              <FilterSelect
                Icon={MapPin}
                label={t("market.byPlace")}
                value={place}
                onValue={(value) => changeSearch({ place: value })}
              >
                <SelectItem value="filter:">{t("market.allPlaces")}</SelectItem>
                {place && !places.includes(place) ? (
                  <SelectItem value={`filter:${place}`}>{place}</SelectItem>
                ) : null}
                {places.map((item) => (
                  <SelectItem key={item} value={`filter:${item}`}>
                    {item}
                  </SelectItem>
                ))}
              </FilterSelect>
              <FilterSelect
                Icon={IndianRupee}
                label={t("market.byPrice")}
                value={String(maxPrice)}
                onValue={(value) => changeSearch({ maxPrice: Number(value) })}
              >
                <SelectItem value="filter:0">{t("market.anyPrice")}</SelectItem>
                {priceSteps
                  .filter((step) => ceiling === 0 || step < ceiling * 2 || step === maxPrice)
                  .map((step) => (
                    <SelectItem key={step} value={`filter:${step}`}>
                      {t("market.under")} {rupees(step)}
                    </SelectItem>
                  ))}
              </FilterSelect>
              <FilterSelect
                Icon={ArrowDownUp}
                label={t("market.sort")}
                value={sort}
                onValue={(value) =>
                  changeSearch({ sort: value === "low" || value === "high" ? value : "new" })
                }
              >
                <SelectItem value="filter:new">{t("market.sortNew")}</SelectItem>
                <SelectItem value="filter:low">{t("market.sortLow")}</SelectItem>
                <SelectItem value="filter:high">{t("market.sortHigh")}</SelectItem>
              </FilterSelect>
            </div>
          </aside>

          <section aria-label={t("market.name")} className="min-w-0">
            {crafts.length > 1 ? (
              <div
                aria-label={t("market.byCraft")}
                role="group"
                className="mt-4 flex gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:thin] desktop:mt-0 desktop:flex-wrap"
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

            <div
              className="mt-3 mb-3 border-b border-forest/12 pb-2 text-sm font-medium text-forest/75"
              aria-live="polite"
            >
              {isLoading
                ? t("market.loading")
                : isUnavailable
                  ? ""
                  : `${list.length} ${t(list.length === 1 ? "market.result" : "market.results")}`}
            </div>

            {isLoading ? (
              <div aria-hidden="true" className="market-grid">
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
                {isUnavailable && configured ? (
                  <button
                    type="button"
                    onClick={retryMarket}
                    className="press mx-auto mt-2 block min-h-11 font-bold underline underline-offset-4"
                  >
                    {t("market.retry")}
                  </button>
                ) : isUnavailable && guestPreviewEnabled ? (
                  <Link
                    to={studioReady ? "/home" : "/auth"}
                    search={studioReady ? {} : { next: "/home" }}
                    className="press mx-auto flex min-h-11 w-fit items-center px-3 font-bold underline underline-offset-4"
                  >
                    {t(studioReady ? "guest.sampleTitle" : "guest.tryStudio")}
                  </Link>
                ) : null}
              </div>
            ) : (
              <ul className="market-grid" role="list">
                {list.map((product, index) => (
                  <li key={product.id} className="min-w-0">
                    <Link
                      to="/product/$id"
                      params={{ id: product.id }}
                      search={{ from: "market", filters }}
                      className="market-card press group flex h-full flex-col rounded-2xl border border-forest/15 bg-surface/62 hover:border-forest/40"
                    >
                      <div className="relative grid aspect-square place-items-center overflow-hidden rounded-t-[inherit] bg-sand desktop:aspect-[5/4]">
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
                          <span className="absolute top-2 left-2 rounded-md border border-terracotta-deep/25 bg-ivory px-2 py-1 text-xs font-bold text-terracotta-deep">
                            {t("catalog.soldout")}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-1 flex-col p-3 sm:p-4">
                        <h2
                          title={product.title}
                          className="line-clamp-2 min-h-[2lh] text-base leading-tight font-bold [overflow-wrap:anywhere] sm:text-lg"
                        >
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
                        <div className="mt-auto flex items-center justify-between gap-1.5 pt-3">
                          <p className="font-bold text-terracotta-deep tabular-nums [overflow-wrap:anywhere] sm:text-lg">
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
    <div className="min-w-0">
      <span className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
        <Icon size={16} strokeWidth={1.75} aria-hidden="true" /> {label}
      </span>
      <Select
        value={`filter:${value}`}
        onValueChange={(selected) => onValue(selected.slice("filter:".length))}
      >
        <SelectTrigger aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}
