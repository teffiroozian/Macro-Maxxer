// Chick-fil-A's ordering feed only lists the parts of an item you can change, so a
// Chicken, Egg & Cheese Muffin arrives as just "American Cheese" and "Egg". The older
// hand-built menu (data/restaurants/chickfila.json) has each item's full recipe. This
// fills in the missing parts as informational ingredients: they show on the item page
// for reference, can't be edited, and add no nutrition (the base item already has it).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const LEGACY_PATH = resolve(process.cwd(), "data/restaurants/chickfila.json");

type Named = { id?: string; name: string };
type RecipeItem = {
  name: string;
  servingType?: string;
  variants?: unknown[];
  variantGroupKind?: string;
  informationalIngredients?: Array<{ id: string; label: string }>;
  ingredients?: string[];
  customization?: { ingredientCategories?: Array<{ ingredients?: string[] }> };
  addonRefs?: string[];
};

const key = (name: string) => name.toLowerCase().replace(/[®™]/g, "").replace(/[^a-z0-9]/g, "");
const slug = (name: string) => name.toLowerCase().replace(/[®™]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function backfillRecipeIngredients<T extends RecipeItem>(
  items: T[],
  ingredients: Named[],
  addonGroups: Record<string, { itemIds?: string[] }> | undefined,
  legacyPath = LEGACY_PATH,
): T[] {
  const legacy = JSON.parse(readFileSync(legacyPath, "utf8")) as { items: Array<{ name: string; ingredients?: string[] }>; ingredients: Named[] };
  const legacyName = new Map(legacy.ingredients.map((i) => [i.id, i.name]));
  const recipes = new Map(legacy.items.filter((i) => i.ingredients?.length).map((i) => [key(i.name), i.ingredients!]));
  const nameById = new Map<string, string>([...ingredients, ...(items as Named[])].flatMap((i) => (i.id ? [[i.id, i.name] as [string, string]] : [])));
  const idByKey = new Map(ingredients.flatMap((i) => (i.id ? [[key(i.name), i.id] as [string, string]] : [])));

  return items.map((item) => {
    // Drinks and treats in the old file carry toppings that aren't part of the drink itself.
    if (item.servingType === "drink" || item.servingType === "dessert") return item;
    const recipe = recipes.get(key(item.name));
    if (!recipe) return item;
    const informational = item.informationalIngredients ?? [];
    const present = new Set([
      ...(item.ingredients ?? []),
      ...(item.customization?.ingredientCategories ?? []).flatMap((c) => c.ingredients ?? []),
      ...(item.addonRefs ?? []).flatMap((ref) => addonGroups?.[ref]?.itemIds ?? []),
    ].map((id) => key(nameById.get(id) ?? id)));
    informational.forEach((i) => present.add(key(i.label)));
    const hasFilet = informational.some((i) => /filet/i.test(i.label));
    const added = recipe.flatMap((legacyId) => {
      const label = legacyName.get(legacyId);
      if (!label) return [];
      const k = key(label);
      // Skip the item itself (Hash Browns), sauces served on the side, a second filet,
      // and cheese on items where the cheese is a choice (Deluxe: American, Pepper Jack…).
      if (k === key(item.name) || present.has(k) || /sauce/i.test(label) || (hasFilet && /filet/i.test(label))) return [];
      // Items with a choice (Deluxe: cheese; Cobb Salad: nuggets, grilled filet…) already show
      // that choice, so the recipe's cheese or protein would be a second copy of it.
      if (item.variantGroupKind === "component" && (item.variants?.length ?? 0) >= 2 && /cheese|filet|nugget|strip|tender|chicken/i.test(label)) return [];
      present.add(k);
      return [{ id: idByKey.get(k) ?? `cfa-recipe-${slug(label)}`, label }];
    });
    return added.length ? { ...item, informationalIngredients: [...informational, ...added] } : item;
  });
}
