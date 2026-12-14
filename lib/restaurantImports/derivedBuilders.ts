import type { IngredientItem, MenuItem, RestaurantMenu } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import type { OrderingGroup, OrderingOption } from "@/types/ordering";

// Build-your-own entrées for restaurants whose own data has every part with
// its nutrition but no build-your-own item (MOD Pizza). They are made from
// the restaurant's published items when the menu loads, so a re-import keeps
// them, and they open in the same builder as CAVA and Chipotle.
//
// A base (crust) is one of the restaurant's own versions minus the parts it
// comes with. Every other part is the restaurant's own number for adding it.

type BaseSource = { itemId: string; variantId: string; label: string };
type DerivedBuilder = {
  id: string;
  name: string;
  category: string;
  // Parts are gathered from these items' edit lists, for this size (or the
  // item's own list when it has no sizes).
  // `category` takes every item in that section (Subway: all its sandwiches).
  partsFrom: { itemIds?: string[]; category?: string; variantLabel?: string };
  // The restaurant's own placeholder this builder stands in for (a "Create
  // Your Own" item with no numbers). It stays resolvable but is hidden.
  replaces?: string;
  // Optional base choice; without one the build starts from nothing.
  base?: { label: string; options: BaseSource[] };
  // Groups in order, by the restaurant's group name; others are left out.
  groups: Array<{ name: string; from: string[]; min?: number; max?: number | null; defaults?: string[] }>;
};

const BUILDERS: Record<string, DerivedBuilder[]> = {
  mod: [
    {
      id: "mod-build-your-own-pizza",
      name: "Build Your Own Pizza",
      category: "Pizza",
      partsFrom: { itemIds: PIZZAS(), variantLabel: 'Regular 11" Thin' },
      base: {
        label: "Crust",
        options: [
          { itemId: "mod-one-topping", variantId: "mod-one-topping-regular-11-thin", label: 'Classic Thin 11"' },
          { itemId: "mod-one-topping", variantId: "mod-one-topping-extra-thick-11", label: 'Extra Thick 11"' },
          { itemId: "mod-one-topping", variantId: "mod-one-topping-cauliflower-11", label: 'Cauliflower 11"' },
          { itemId: "mod-one-topping", variantId: "mod-one-topping-gluten-friendly-11", label: 'Gluten-Friendly 11"' },
        ],
      },
      groups: [
        { name: "Sauce", from: ["Sauce"], defaults: ["Tomato Sauce"] },
        { name: "Cheese", from: ["Cheese"], defaults: ["Mozzarella"] },
        { name: "Meats", from: ["Meats", "Topping"] },
        { name: "Veggies & Herbs", from: ["Veggies & Herbs"] },
        { name: "Finishing Sauces", from: ["Finishing Sauces"] },
      ],
    },
    {
      id: "mod-build-your-own-mini-pizza",
      name: "Build Your Own Mini Pizza",
      category: "Pizza",
      partsFrom: { itemIds: PIZZAS(), variantLabel: 'Small 6" Thin' },
      base: { label: "Crust", options: [{ itemId: "mod-one-topping", variantId: "mod-one-topping-small-6-thin", label: 'Classic Thin 6"' }] },
      groups: [
        { name: "Sauce", from: ["Sauce"], defaults: ["Tomato Sauce"] },
        { name: "Cheese", from: ["Cheese"], defaults: ["Mozzarella"] },
        { name: "Meats", from: ["Meats", "Topping"] },
        { name: "Veggies & Herbs", from: ["Veggies & Herbs"] },
        { name: "Finishing Sauces", from: ["Finishing Sauces"] },
      ],
    },
    {
      id: "mod-build-your-own-salad",
      name: "Build Your Own Salad",
      category: "Salads",
      partsFrom: { itemIds: ["mod-garden", "mod-the-mod-salad", "mod-caesar", "mod-italian-chop", "mod-mediterranean"], variantLabel: "Regular" },
      groups: [
        { name: "Greens", from: ["Greens"], min: 1, defaults: ["Romaine"] },
        { name: "Cheese", from: ["Cheese"] },
        { name: "Meats", from: ["Meats"] },
        { name: "Veggies & Herbs", from: ["Veggies & Herbs"] },
        { name: "Dressing", from: ["Dressing"] },
      ],
    },
  ],
  // Sweetgreen's "Create Your Own" is a 0-calorie placeholder with the full
  // part list; the builder uses Sweetgreen's own number for every part.
  sweetgreen: [
    {
      id: "sweetgreen-build-your-own",
      name: "Create Your Own",
      category: "Custom",
      replaces: "sweetgreen-create-your-own",
      partsFrom: { itemIds: ["sweetgreen-create-your-own"] },
      groups: [
        { name: "Bases", from: ["Bases"], min: 1, max: 2, defaults: ["Chopped Romaine"] },
        { name: "Toppings", from: ["Toppings"], max: 4 },
        { name: "Premiums", from: ["Premiums"] },
        { name: "Dressings", from: ["Dressings"], max: 2 },
        { name: "Bread", from: ["Bread"] },
      ],
    },
  ],
  // Subway: bread, protein, cheese, veggies and sauces from every sandwich's
  // own edit list, at that size. Each part is Subway's own number.
  subway: (["6-inch", "Footlong"] as const).map((size) => ({
    id: `subway-build-your-own-${size === "6-inch" ? "6-inch" : "footlong"}`,
    name: `Build Your Own ${size}`,
    category: "Sandwiches",
    partsFrom: { category: "Sandwiches", variantLabel: size },
    groups: [
      { name: "Bread", from: ["Bread"], min: 1, max: 1, defaults: ["Artisan Italian"] },
      { name: "Protein", from: ["Protein"] },
      { name: "Cheese", from: ["Cheese"] },
      { name: "Add-Ons", from: ["Add-Ons"] },
      { name: "Veggies", from: ["Veggies"] },
      { name: "Sauces", from: ["Sauces"] },
      { name: "Seasonings", from: ["Seasonings"] },
    ],
  })),
};

function PIZZAS() {
  return ["mod-the-mod", "mod-maddy-s-favorite", "mod-og-pepperoni", "mod-carnivore", "mod-aloha", "mod-firebird", "mod-loaded-legend", "mod-mod-gherita", "mod-perfect-pesto", "mod-smoke-show", "mod-veg-out", "mod-the-honor-roll", "mod-one-topping"];
}

const CORE = ["calories", "protein", "carbs", "totalFat"] as const;
const ALL = [...CORE, "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"] as const;
const complete = (n?: Partial<Nutrition>) => Boolean(n) && CORE.every((key) => Number.isFinite(n![key]) && n![key]! >= 0);
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function subtract(total: Nutrition, parts: Array<Partial<Nutrition>>): Nutrition | undefined {
  const out: Partial<Nutrition> = {};
  for (const key of ALL) {
    if (total[key] === undefined) continue;
    const value = parts.reduce((left, part) => left - (part[key] ?? 0), total[key]!);
    out[key] = Math.max(0, Math.round(value * 100) / 100);
  }
  return complete(out) ? (out as Nutrition) : undefined;
}

export function addDerivedBuilders(restaurantId: string, menu: RestaurantMenu): RestaurantMenu {
  const builders = BUILDERS[restaurantId];
  if (!builders?.length) return menu;
  const byId = new Map(menu.items.map((item) => [item.id, item]));
  const ingredients = new Map((menu.ingredients ?? []).map((ingredient) => [ingredient.id, ingredient]));
  const made = builders.flatMap((builder) => {
    if (byId.has(builder.id)) return [];
    const item = makeBuilder(builder, byId, ingredients);
    return item ? [item] : [];
  });
  if (!made.length) return menu;
  const replaced = new Set(builders.flatMap((builder) => (builder.replaces && made.some((item) => item.id === builder.id) ? [builder.replaces] : [])));
  // First in their section, like the restaurant's own "Create your own".
  const items = menu.items.map((item) => (replaced.has(item.id) ? { ...item, sourceOnly: true } : item));
  for (const item of [...made].reverse()) {
    const at = items.findIndex((other) => other.categories[0] === item.categories[0]);
    items.splice(at < 0 ? items.length : at, 0, item);
  }
  return { ...menu, items };
}

function makeBuilder(builder: DerivedBuilder, byId: Map<string, MenuItem>, ingredients: Map<string, IngredientItem>): MenuItem | undefined {
  // Not every item in the section has this size: a sandwich only sold as a
  // 6-inch still lends its parts to the 6-inch builder, not the Footlong.
  // Parts by group name, first number wins per part name.
  const parts = new Map<string, Map<string, IngredientItem>>();
  const sources = builder.partsFrom.itemIds ?? [...byId.values()].filter((item) => !item.sourceOnly && !item.orderingPlan && (item.category ?? item.categories?.[0]) === builder.partsFrom.category).map((item) => item.id);
  for (const itemId of sources) {
    const item = byId.get(itemId);
    const variant = builder.partsFrom.variantLabel === undefined ? undefined : item?.variants?.find((v) => v.label === builder.partsFrom.variantLabel);
    if (!item || (builder.partsFrom.variantLabel !== undefined && !variant)) continue;
    const edits = (variant && item.customizationByVariantId?.[variant.id]) ?? item.customization;
    for (const category of edits?.ingredientCategories ?? []) {
      const group = parts.get(category.name) ?? new Map<string, IngredientItem>();
      parts.set(category.name, group);
      for (const id of category.ingredients ?? []) {
        const ingredient = ingredients.get(id);
        if (!ingredient || group.has(ingredient.name)) continue;
        group.set(ingredient.name, ingredient);
      }
    }
  }

  const groups: OrderingGroup[] = [];
  if (builder.base) {
    const options = builder.base.options.flatMap((base): OrderingOption[] => {
      const item = byId.get(base.itemId);
      const variant = item?.variants?.find((v) => v.id === base.variantId);
      if (!item || !variant) return [];
      const included = (item.ingredientsByVariantId?.[variant.id] ?? item.ingredients ?? []).map((id) => ingredients.get(id)?.nutrition ?? {});
      const crust = subtract(variant.nutrition, included);
      return crust ? [{ id: slug(base.label), label: base.label, max: 1, effect: { kind: "add", nutrition: crust }, role: "ingredient" }] : [];
    });
    if (!options.length) return undefined;
    options[0].defaultQuantity = 1;
    groups.push({ id: "crust", label: builder.base.label, min: 1, max: 1, options });
  }
  for (const spec of builder.groups) {
    const seen = new Set<string>();
    const options = spec.from.flatMap((name) => [...(parts.get(name)?.values() ?? [])]).flatMap((ingredient): OrderingOption[] => {
      if (!ingredient.nutrition || seen.has(ingredient.name) || !complete(ingredient.nutrition)) return [];
      const panel = ingredient.nutrition;
      seen.add(ingredient.name);
      // Extra only where the restaurant's own Extra is exactly twice the part.
      const extra = ingredient.nutritionDeltaByCount?.["2"]?.calories;
      const doubles = extra !== undefined && Math.abs(extra - panel.calories * 2) <= 1;
      return [{
        id: slug(ingredient.name), label: ingredient.name, max: doubles ? 2 : 1,
        defaultQuantity: spec.defaults?.includes(ingredient.name) ? 1 : 0,
        effect: { kind: "add", nutrition: panel as Nutrition }, role: "ingredient", ingredientCategory: spec.name,
        ...(ingredient.image ? { image: ingredient.image } : {}),
      }];
    });
    if (options.length) groups.push({ id: slug(spec.name), label: spec.name, min: spec.min ?? 0, max: spec.max ?? null, options });
  }
  if (groups.length < 2) return undefined;

  const nutrition: Partial<Nutrition> = {};
  for (const key of ALL) {
    const values = groups.flatMap((group) => group.options).filter((option) => option.defaultQuantity).map((option) => option.effect.kind === "none" ? 0 : option.effect.nutrition[key]);
    if (values.every((value) => value !== undefined)) nutrition[key] = values.reduce((sum, value) => sum! + value!, 0);
  }
  const reference = byId.get(builder.base?.options[0]?.itemId ?? sources[0]);
  return {
    id: builder.id,
    name: builder.name,
    image: reference?.image ?? "/logo.svg",
    category: builder.category,
    categories: [builder.category],
    servingType: "entree",
    importClassification: { capabilities: ["builder"], availability: { kind: "permanent" }, nutrition: "calculated" },
    nutrition: nutrition as Nutrition,
    defaultOrder: -1,
    orderingPlan: { id: `${builder.id}:plan`, label: "Build your own", required: true, baseNutrition: Object.fromEntries(ALL.map((key) => [key, 0])) as unknown as Nutrition, groups },
  };
}
