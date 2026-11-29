export type MarketSort = "new" | "low" | "high";

export type MarketSearch = {
  q?: string;
  craft?: string;
  place?: string;
  maxPrice?: number;
  sort?: MarketSort;
};

export const priceSteps = [500, 1500, 3000, 10000];

export function validateMarketSearch(search: Record<string, unknown>): MarketSearch {
  const { q, craft, place, maxPrice: rawMaxPrice, sort } = search;
  const result: MarketSearch = {};
  if (typeof q === "string" && q) result.q = q.slice(0, 60);
  if (typeof craft === "string" && craft) result.craft = craft.slice(0, 120);
  if (typeof place === "string" && place) result.place = place.slice(0, 180);
  const maxPrice = Number(rawMaxPrice);
  if (priceSteps.includes(maxPrice)) result.maxPrice = maxPrice;
  if (sort === "low" || sort === "high") result.sort = sort;
  return result;
}

export const inventoryStatuses = ["all", "published", "draft", "soldout"] as const;
type InventoryStatus = (typeof inventoryStatuses)[number];
export type InventorySearch = { q?: string; status?: InventoryStatus };

export function validateInventorySearch(search: Record<string, unknown>): InventorySearch {
  const { q, status: rawStatus } = search;
  const result: InventorySearch = {};
  if (typeof q === "string" && q) result.q = q.slice(0, 120);
  const status = inventoryStatuses.find((item) => item === rawStatus);
  if (status && status !== "all") result.status = status;
  return result;
}

type ListingSearch = { from?: "market" | "catalog"; filters?: MarketSearch | InventorySearch };

export function validateListingSearch(search: Record<string, unknown>): ListingSearch {
  const { from, filters } = search;
  if (from !== "market" && from !== "catalog") return {};
  const input =
    filters && typeof filters === "object" && !Array.isArray(filters)
      ? (filters as Record<string, unknown>)
      : {};
  return {
    from,
    filters: from === "market" ? validateMarketSearch(input) : validateInventorySearch(input),
  };
}
