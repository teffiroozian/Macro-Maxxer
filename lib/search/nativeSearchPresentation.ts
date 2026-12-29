import { defaultSliceView } from "@/lib/pizzaPortions";
import type { ContentSearchResult } from "./searchAllContent";
import { getDefaultMenuItemNutrition } from "@/lib/nutrition";
import { resolveEffectiveIngredientNutrition } from "@/lib/ingredientNutrition";
import type { CoreMacros } from "@/types/nutrition";
import { variantLabelParts } from "@/lib/menuSections/ranking";
export function nativeResultCount(count: number, scope: "restaurants" | "menu-items") {
  const noun = scope === "restaurants" ? "restaurant" : "menu item";
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
// The size a result stands for ("4 piece"), as the menu cards' grey pill (G1, Tef 2026-12-16):
// only when the item comes in sizes and its name doesn't already say it.
function resultSize(name: string, count: number, kind: string | undefined, label: string | undefined) {
  if (count < 2 || kind === "component" || !label || !variantLabelParts(label).size) return undefined;
  const size = label.trim().replace(/\bCt\b/g, "ct");
  return name.toLowerCase().includes(size.toLowerCase()) ? undefined : size;
}
export function nativeResultPresentation(result: ContentSearchResult) {
  if (result.kind === "builder-entree") return { name: result.entreeOption.label, image: result.entreeOption.image, imagePresentation: undefined, nutrition: undefined, missing: [] as (keyof CoreMacros)[], note: "Build your own" };
  if (result.kind === "builder-ingredient") {
    const nutrition = resolveEffectiveIngredientNutrition(result.ingredient);
    return { name: result.ingredient.name, image: result.ingredient.image, imagePresentation: undefined, nutrition, missing: [] as (keyof CoreMacros)[], note: result.categoryLabel };
  }
  const item = result.item;
  const variants = item.variants ?? [];
  const variant = variants.find(v => v.id === item.defaultVariantId) ?? variants[0];
  const base = variants.find(v => v.id !== variant?.id);
  const source = variant && Number.isFinite(variant.nutritionMultiplier) ? { ...(base?.nutrition ?? item.nutrition), ...variant.nutrition } : variant?.nutrition ?? item.nutrition;
  const missing = (["calories", "protein", "carbs", "totalFat"] as (keyof CoreMacros)[]).filter(key => typeof source?.[key] !== "number" || !Number.isFinite(source[key]));
  // Pizzas show a slice, with the whole pizza in the caption; ranking still goes by the whole pizza.
  const whole = getDefaultMenuItemNutrition(item);
  const slices = defaultSliceView(item, whole);
  return { name: item.name, image: item.image, imagePresentation: item.imagePresentation, nutrition: slices?.slice ?? whole, missing, note: "", sliceCaption: slices?.caption, size: resultSize(item.name, variants.length, item.variantGroupKind, variant?.label) };
}
export function nativeResultKey(result: import("@/types/search").SearchResult) {
  return `${result.kind}:${result.restaurant.id}:${result.kind === "restaurant" ? "" : result.kind === "menu-item" ? result.item.id : result.kind === "builder-entree" ? result.entreeId : result.ingredient.id}`;
}
export const NATIVE_LAYOUT_KEY = "nativeSearchMenuLayout";
export function readNativeLayout(): "grid" | "list" {
  try { return window.localStorage.getItem(NATIVE_LAYOUT_KEY) === "list" ? "list" : "grid"; } catch { return "grid"; }
}
