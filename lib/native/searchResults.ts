import type { Filters } from "@/lib/menuSections/filterOptions";
import { itemMatchesNutritionFilters } from "@/lib/menuSections/filtering";
import { countActive, filterChips, type FilterChip } from "@/lib/native/restaurantMenu";
import {
  getMetricValue,
  getProteinScore,
  naturalDirection,
  type FullMenuDirection,
  type FullMenuMetric,
} from "@/lib/native/fullMenu";
import { nativeResultPresentation } from "@/lib/search/nativeSearchPresentation";
import type { ContentSearchResult } from "@/lib/search/searchAllContent";
import type { ItemImagePresentation } from "@/types/menu";

export type NativeSearchScope = "all" | "restaurants" | "menu-items";

// null keeps the shared search's own relevance order.
export type SearchRanking = { metric: FullMenuMetric; direction: FullMenuDirection } | null;

// How many menu items the All view shows before "See all".
export const ALL_SCOPE_ITEM_LIMIT = 5;
// How many serving restaurants All shows when no restaurant name matches.
export const ALL_SCOPE_RESTAURANT_LIMIT = 3;

// First tap ranks by the metric's natural direction, the next tap flips it.
export function nextRanking(current: SearchRanking, metric: FullMenuMetric): SearchRanking {
  if (current?.metric !== metric) return { metric, direction: naturalDirection(metric) };
  return { metric, direction: current.direction === "high" ? "low" : "high" };
}

const metricValue = (result: ContentSearchResult, metric: FullMenuMetric) =>
  result.kind === "menu-item" ? getMetricValue(result.item, metric) : undefined;

// Results without the metric (including build-your-own entries) go last in
// either direction. Array.sort is stable, so ties keep relevance order.
export function rankSearchResults(results: ContentSearchResult[], ranking: SearchRanking): ContentSearchResult[] {
  if (!ranking) return results;
  const sign = ranking.direction === "high" ? -1 : 1;
  return [...results].sort((a, b) => {
    const x = metricValue(a, ranking.metric);
    const y = metricValue(b, ranking.metric);
    if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1;
    return sign * (x - y);
  });
}

// Build-your-own entries have no nutrition of their own, so an active filter
// hides them, as it would any item that cannot prove it qualifies.
// The menu's nutrition limits (Filters keys), applied to search's menu items.
export function filterSearchResults(results: ContentSearchResult[], filters: Filters): ContentSearchResult[] {
  if (!countActive(filters)) return results;
  return results.filter((result) => result.kind === "menu-item" && itemMatchesNutritionFilters(result.item, filters));
}

// Protein Score and Fiber are not in the card's four macros, so ranking by
// them shows the value on the card.
export function rankingScore(result: ContentSearchResult, ranking: SearchRanking): number | undefined {
  return result.kind === "menu-item" && ranking?.metric === "score" ? getProteinScore(result.item) : undefined;
}

export function rankingNote(result: ContentSearchResult, ranking: SearchRanking): string {
  if (result.kind !== "menu-item" || !ranking) return "";
  // Protein Score shows as the app's own pill (rankingScore), not as text.
  if (ranking.metric === "score") return "";
  if (ranking.metric === "fiber") {
    const fiber = getMetricValue(result.item, "fiber");
    return fiber === undefined ? "" : `${Math.round(fiber)}g fiber`;
  }
  return "";
}

export type SearchFilterChip = FilterChip;
export const searchFilterChips = (filters: Filters): SearchFilterChip[] => filterChips(filters);

export type ServingRestaurant = {
  restaurant: ContentSearchResult["restaurant"];
  count: number;
  photos: { src: string; imagePresentation?: ItemImagePresentation }[];
};

// Restaurants with matching items, most matches first, for the Restaurants tab:
// "chicken" names one restaurant but is served at many. Name matches are left out.
export function restaurantsServing(results: ContentSearchResult[], nameMatchIds: string[]): ServingRestaurant[] {
  const byId = new Map<string, ServingRestaurant>();
  for (const result of results) {
    const { restaurant } = result;
    if (nameMatchIds.includes(restaurant.id)) continue;
    const entry = byId.get(restaurant.id) ?? { restaurant, count: 0, photos: [] };
    entry.count += 1;
    const { image, imagePresentation } = nativeResultPresentation(result);
    // Only real food photos: skip the app-logo fallback and repeats.
    if (image && image !== "/logo.svg" && entry.photos.length < 2 && !entry.photos.some((photo) => photo.src === image)) {
      entry.photos.push({ src: image, imagePresentation });
    }
    byId.set(restaurant.id, entry);
  }
  return [...byId.values()].sort((a, b) => b.count - a.count);
}
