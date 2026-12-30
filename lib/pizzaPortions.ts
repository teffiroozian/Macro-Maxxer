// Pizza slices and estimated totals. A slice is 1/N of the pizza as built (edits included);
// N comes from the restaurant's data (variant.slices), never assumed.
import type { CartItem, CartSlicePortion } from "../types/cart";
import type { ItemVariant, MenuItem } from "../types/menu";
import type { Nutrition } from "../types/nutrition";

export type SlicePortion = CartSlicePortion;

export const sliceCountOf = (variant?: Pick<ItemVariant, "slices"> | null) =>
  variant?.slices && Number.isInteger(variant.slices) && variant.slices > 1 ? variant.slices : undefined;

// A part of the pizza, or undefined for the whole thing.
export function partialPortion(slices: number | undefined, of: number | undefined): SlicePortion | undefined {
  if (!of || !slices || slices >= of) return undefined;
  return { slices: Math.max(1, Math.round(slices)), of };
}

export const portionFactor = (portion?: SlicePortion) => (portion ? portion.slices / portion.of : 1);

export function scaleNutrition(nutrition: Nutrition, factor: number): Nutrition {
  if (factor === 1) return nutrition;
  return Object.fromEntries(Object.entries(nutrition).map(([key, value]) => [
    key, typeof value === "number" && Number.isFinite(value) ? Math.round(value * factor * 100) / 100 : value,
  ])) as Nutrition;
}

export const slicesLabel = (count: number) => `${count} ${count === 1 ? "slice" : "slices"}`;
export const portionLabel = (portion?: SlicePortion) => (portion ? `${portion.slices} of ${portion.of} slices` : "");

export function cartItemPortion(item: Pick<CartItem, "selection">): SlicePortion | undefined {
  return item.selection.type === "standard" ? item.selection.portion : undefined;
}

// "Large 14"" from "Hand Tossed · Large 14"": the size part of a crust · size label.
export const sizePart = (label?: string) => (label ?? "").split("·").map((part) => part.trim()).filter(Boolean).pop() ?? "";

// The line under a pizza's name on the menu: Large 14" · 3,040 cal whole · 8 slices.
export function sliceCaption(variant: Pick<ItemVariant, "label" | "slices"> | undefined, wholeCalories: number | undefined) {
  const of = sliceCountOf(variant);
  if (!of) return undefined;
  const cal = typeof wholeCalories === "number" && Number.isFinite(wholeCalories) ? `${Math.round(wholeCalories).toLocaleString("en-US")} cal whole` : "";
  return [sizePart(variant?.label), cal, slicesLabel(of)].filter(Boolean).join(" · ");
}

// What a menu card's + adds: the card shows one slice, so + adds one slice (a pizza that isn't cut adds whole).
export const cardPortion = (variant?: Pick<ItemVariant, "slices"> | null) => partialPortion(1, sliceCountOf(variant));

// Opening a line of slices from the order: 3 × "1 of 8 slices" opens as 3 slices. More than one
// pizza's worth can't be shown as slices of one pizza, so that line keeps its slices and its count.
export function openedPortion(item: Pick<CartItem, "selection" | "quantity">): { slices?: number; times: number } {
  const portion = cartItemPortion(item);
  if (!portion) return { times: 1 };
  const total = portion.slices * item.quantity;
  return total <= portion.of ? { slices: total, times: 1 } : { slices: portion.slices, times: item.quantity };
}

export type EstimateState = { estimated: boolean; note?: string };

// Whether the total on screen is our estimate, and why.
export function estimateFor(
  item: Pick<MenuItem, "estimate">,
  variant: Pick<ItemVariant, "nutritionEstimated" | "estimateNote"> | undefined,
  { edited, toppings, reducedIds = [], increasedIds = [] }: { edited: boolean; toppings: number; reducedIds?: string[]; increasedIds?: string[] },
): EstimateState {
  const rule = item.estimate;
  if (rule?.whenEdited && edited) return { estimated: true, note: rule.note };
  if (rule?.whenReducedIds?.some((id) => reducedIds.includes(id))) return { estimated: true, note: rule.note };
  if (rule?.whenIncreasedIds?.some((id) => increasedIds.includes(id))) return { estimated: true, note: rule.note };
  if (rule?.minToppings && toppings >= rule.minToppings) return { estimated: true, note: rule.note };
  if (variant?.nutritionEstimated) return { estimated: true, note: variant.estimateNote };
  return { estimated: false };
}

// Toppings on the pizza: ingredients of the rule's tab with a count above zero.
export function countToppings(
  tabs: Array<{ label: string; ingredients: Array<{ id: string; defaultCount: number; isReadOnly?: boolean }> }>,
  counts: Record<string, number>,
  tabName = "Toppings",
) {
  const tab = tabs.find((t) => t.label.trim().toLowerCase() === tabName.toLowerCase());
  if (!tab) return 0;
  return new Set(tab.ingredients.filter((i) => (counts[i.id] ?? i.defaultCount) > 0).map((i) => i.id)).size;
}

// A menu-style view of an item whose default version is cut into slices: one slice's numbers,
// and the caption with the whole pizza. Undefined for everything else (it shows as before).
export function defaultSliceView(item: Pick<MenuItem, "variants" | "defaultVariantId">, whole: Nutrition) {
  const variant = item.variants?.find((v) => v.id === item.defaultVariantId) ?? item.variants?.[0];
  const of = sliceCountOf(variant);
  if (!of) return undefined;
  return { of, slice: scaleNutrition(whole, 1 / of), caption: sliceCaption(variant, whole.calories) ?? "" };
}
