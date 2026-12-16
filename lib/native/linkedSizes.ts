import { variantLabelParts } from "@/lib/menuSections/ranking";
import { isGroupPieces } from "@/lib/menuSections/sectionRoles";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import type { ItemVariant, MenuItem } from "@/types/menu";

// Linked sizes on the menu: picking a size on one card moves the other cards
// in its section to the matching size.

export const sizeChoices = (item: MenuItem): ItemVariant[] => (item.variants?.length ?? 0) > 1 ? item.variants! : [];

// The sizes of one recipe: variants that differ only by size (5/8/12 ct, Small/Medium/Large),
// never flavors, cheeses or drinks. Fewer than two means no size bar.
export function recipeSizes(item: MenuItem, variantId: string | undefined): ItemVariant[] {
  if (item.variantGroupKind === "component") return [];
  const variants = item.variants ?? [];
  const current = variants.find((variant) => variant.id === variantId) ?? variants[0];
  if (!current) return [];
  const { size, recipe } = variantLabelParts(current.label);
  if (!size) return [];
  const sizes = variants.filter((variant) => {
    const parts = variantLabelParts(variant.label);
    return parts.size && parts.recipe === recipe;
  });
  return sizes.length > 1 ? sizes : [];
}

// Group counts (Chick-fil-A's 30 ct, McDonald's 40 piece) stay out of size pickers (Tef, 2026-12-16);
// the size in use always stays. One size left means no picker.
const COUNT = /\b(\d+)\s*(?:ct|count|pc|pcs|piece|pieces)\b/i;
export function personalSizes(item: MenuItem, sizes: ItemVariant[], keepId?: string): ItemVariant[] {
  const kept = sizes.filter((variant) => {
    if (variant.id === keepId) return true;
    const count = COUNT.exec(variant.label);
    return !count || !isGroupPieces(item.name, Number(count[1]));
  });
  return kept.length > 1 ? kept : [];
}

// What a menu card lets you pick: the recipe's sizes, or else its flavors (a Float's 10 sodas). Under 5
// choices show as a size bar, more as one dropdown pill (Tef, 2026-12-15: flavors had no selector).
// Component variants (a salad's protein and dressing swaps) stay on the item page.
export function cardChoices(item: MenuItem, variantId: string | undefined): ItemVariant[] {
  const sizes = personalSizes(item, recipeSizes(item, variantId), variantId);
  if (sizes.length) return sizes;
  if (item.variantGroupKind === "component") return [];
  const variants = item.variants ?? [];
  return variants.length > 1 ? variants : [];
}

const norm = (label: string) => label.trim().toLowerCase().replace(/\s+/g, " ");

const numbers = (item: MenuItem) => sizeChoices(item).map((variant) => {
  const n = resolveMenuItemVariantNutrition(item, variant, NaN);
  return { calories: n.calories ?? NaN, protein: n.protein ?? NaN };
});

// A last size more than twice the one before it is a party tray (30 ct): only another tray matches it.
const isTray = (values: { calories: number }[], index: number) =>
  index > 0 && index === values.length - 1 && values[index].calories > values[index - 1].calories * 2;

// 1) the same size name; 2) the closest protein (amount of chicken), or
// calories when the size has under 10g of protein; trays only match trays.
export function matchSize(from: MenuItem, fromId: string, to: MenuItem): string | undefined {
  const fromSizes = sizeChoices(from);
  const toSizes = sizeChoices(to);
  const index = fromSizes.findIndex((variant) => variant.id === fromId);
  if (index < 0 || !toSizes.length) return undefined;
  const same = toSizes.find((variant) => norm(variant.label) === norm(fromSizes[index].label));
  if (same) return same.id;
  // Flavors only follow the same flavor.
  if (!variantLabelParts(fromSizes[index].label).size) return undefined;
  const fromValues = numbers(from);
  const toValues = numbers(to);
  const picked = fromValues[index];
  const key = Number.isFinite(picked.protein) && picked.protein >= 10 ? "protein" : "calories";
  if (!Number.isFinite(picked[key])) return undefined;
  const tray = isTray(fromValues, index);
  let best: string | undefined;
  let gap = Infinity;
  toValues.forEach((value, k) => {
    if (isTray(toValues, k) !== tray || !Number.isFinite(value[key])) return;
    const d = Math.abs(value[key] - picked[key]);
    if (d < gap) { gap = d; best = toSizes[k].id; }
  });
  return best;
}
