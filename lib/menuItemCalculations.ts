import type { MenuItem } from "@/types/menu";
import type { ResolvedPanelIngredient } from "@/lib/itemDetails/types";
import { getDefaultMenuItemNutrition } from "@/lib/nutrition";

export function normalizeCategory(category: string) {
  return category.trim().toLowerCase();
}

// Structural/internal source records (organizational nodes, variant-container
// parents, modifier-only pickers — see MenuItem.sourceOnly) are real data an
// item relationship can still resolve by id, but never a standalone item a
// user browses on their own. Every surface that builds a user-facing list of
// "these are the items" (menu grid, search index, rankings) should filter
// through this before rendering; anything resolving a specific id for an
// internal relationship (combo side/drink options, ingredient lookups, cart
// items) should keep using the unfiltered list.
export function isStandaloneMenuItem(item: MenuItem) {
  const end = item.importClassification?.availability.endsAt;
  return item.sourceOnly !== true && (!end || Date.parse(end) > Date.now());
}

export function compareByDefaultOrder(left: MenuItem, right: MenuItem) {
  const leftOrder = left.defaultOrder ?? Number.POSITIVE_INFINITY;
  const rightOrder = right.defaultOrder ?? Number.POSITIVE_INFINITY;
  if (leftOrder !== rightOrder) return leftOrder - rightOrder;
  return left.name.localeCompare(right.name);
}

export function formatDelta(value: number) {
  return `${value >= 0 ? "+" : ""}${value}`;
}

export function formatMacro(value?: number) {
  return value === undefined || Number.isNaN(value) ? "—g" : `${value}g`;
}

export function formatCalories(value?: number) {
  return value === undefined || Number.isNaN(value) ? "—" : String(value);
}

export function sumNutrition(base?: number, delta = 0) {
  if (base === undefined) return undefined;
  return base + delta;
}

export function sumNutritionWithFallback(base?: number, delta = 0) {
  if (delta === 0) return base;
  return (base ?? 0) + delta;
}

export function addonFat(addon?: MenuItem) {
  return addon?.nutrition.totalFat ?? 0;
}

export function menuItemFat(item?: MenuItem) {
  return item ? getDefaultMenuItemNutrition(item).totalFat : 0;
}

export function menuItemFatWithFallback(item?: MenuItem) {
  return menuItemFat(item);
}

export function getDefaultVariantId(item?: MenuItem) {
  if (!item) return undefined;
  const variants = item.variants ?? [];
  if (variants.length === 0) return undefined;
  if (item.defaultVariantId && variants.some((variant) => variant.id === item.defaultVariantId)) {
    return item.defaultVariantId;
  }
  return variants[0]?.id;
}

export function getDefaultIngredientCounts(resolvedIngredients: ResolvedPanelIngredient[]) {
  return resolvedIngredients.reduce<Record<string, number>>((acc, ingredient) => {
    acc[ingredient.id] = ingredient.defaultCount;
    return acc;
  }, {});
}
