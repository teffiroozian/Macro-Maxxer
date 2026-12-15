import test from "node:test";
import assert from "node:assert/strict";

// MOD is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { getSelectedIngredientCountsFromCustomizations } = await import("../lib/menuItemCard/ingredientCountCustomization.ts");
const { getCustomizationLabels } = await import("../lib/cart/customizationLabels.ts");
const { matchFoodIcon } = await import("../lib/foodIcons.ts");
const { portionOptions, hasEasyPortion } = await import("../components/native/item/nativeItemModel.ts");
const { estimateFor } = await import("../lib/pizzaPortions.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal, stepCount, setChoice } = await import("../lib/bundles.ts");
const { getAllRestaurants } = await import("../lib/restaurants.ts");

const mod = getImportedRestaurant("mod");
const menu = mod.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
// The three Build Your Own items are made by the app from these parts (tests/modBuildYourOwn.test.mjs).
const orderable = menu.items.filter((i) => !i.sourceOnly && !i.hidden && !i.bundle && !i.orderingPlan);
const vidOf = (item, label) => item.variants?.find((v) => v.label === label)?.id;
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
const cal = (item, label, counts = {}) => setup(item, label ? vidOf(item, label) : undefined).conf(counts).nutrition.calories;
const idOf = (item, name) => setup(item).ing.find((g) => g.label === name)?.id;
const slotsOf = (n) => resolveBundleSlots(byName(n).bundle, menu.items);
const keyOf = (slot, name) => slot.resolved.find((o) => o.item.name === name).id;

test("MOD opens in the staged preview with its own section order; the live placeholder is gone", async () => {
  assert.ok(mod, "mod is in the staged catalog");
  assert.equal(mod.entry.coverColor, "#8B0E04");
  assert.equal(mod.entry.logo, "/restaurants/mod/brand/logo.svg");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("mod", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-08T12:00:00"));
  assert.deepEqual(groups.map((g) => g.title.toLowerCase()), (await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder).map((c) => c.toLowerCase()));
  const list = getAllRestaurants().filter((r) => r.id === "mod");
  assert.equal(list.length, 1, "one MOD");
  assert.ok(!list[0].isComingSoon && !/Staged Preview/.test(list[0].name), "the staged MOD, not the coming-soon placeholder");
});

test("52 items in 125 versions, plus the Kids Meal", () => {
  assert.equal(orderable.length, 52);
  assert.equal(orderable.reduce((n, i) => n + (i.variants?.length || 1), 0), 125);
  assert.equal(menu.items.filter((i) => i.bundle).length, 1);
  assert.deepEqual(byName("The MOD").variants.map((v) => v.label), ['Small 6" Thin', 'Regular 11" Thin', 'Extra Thick 11"', 'Cauliflower 11"', 'Gluten-Friendly 11"']);
});

test("crusts: thin and thick are MOD's calories with 2025 macros scaled (Estimated); cauliflower and gluten-friendly are exact", () => {
  const m = byName("The MOD");
  assert.deepEqual(m.variants.map((v) => [v.nutrition.calories, !!v.nutritionEstimated]), [[242, true], [552, true], [1018, true], [605, false], [735, false]]);
  assert.deepEqual([m.nutrition.calories, Math.round(m.nutrition.protein), Math.round(m.nutrition.carbs), Math.round(m.nutrition.totalFat)], [552, 21, 87, 12]);
});

test("signature pizzas: parts add up where MOD's printed total agrees, the printed total where it doesn't", () => {
  for (const [n, c] of [["Maddy's Favorite", 682], ["Aloha", 662], ["MOD-gherita", 722], ["Smoke Show", 972], ["OG Pepperoni", 906], ["Carnivore", 1121], ["Firebird", 850], ["Loaded Legend", 1011], ["Perfect Pesto", 888], ["Veg Out", 670], ["The Honor Roll", 917]])
    assert.equal(Math.round(byName(n).nutrition.calories), c, n);
  assert.ok(byName("OG Pepperoni").estimate?.whenReducedIds?.length, "OG Pepperoni removals are Estimated");
  assert.equal(byName("Carnivore").estimate, undefined);
  const mf = byName("Maddy's Favorite"), vid = vidOf(mf, 'Regular 11" Thin');
  assert.equal(cal(mf, 'Regular 11" Thin', { [setup(mf, vid).ing.find((g) => g.label === "Asiago").id]: 0 }), 682 - 130, "removing asiago takes off MOD's 130");
  assert.equal(byName("The Honor Roll").nutrition.protein ?? null, null, "Beef with Peppers and Onions has no panel, so macros stay blank");
});

test("salads use MOD's whole-salad numbers; the Kids Meal defaults to a small The MOD and milk", () => {
  const c = byName("Caesar");
  assert.deepEqual([c.nutrition.calories, c.nutrition.protein, c.nutrition.carbs, c.nutrition.totalFat], [660, 26, 28, 52]);
  const slots = resolveBundleSlots(menu.items.find((i) => i.bundle).bundle, menu.items);
  assert.equal(Math.round(bundleTotal(slots, defaultBundleSelection(slots)).calories), 352);
});

test("drinks and calories-only items keep macros blank", () => {
  assert.equal(byName("Coca-Cola").nutrition.calories, 200);
  for (const n of ["Pink Vanilla Cake Pop", "Pumpkin Spice Cake Pop"]) assert.deepEqual(byName(n).nutrition, { calories: 140 }, n);
  const s = byName("Strawberry Lemonade No Name Cake").nutrition;
  assert.deepEqual([s.calories, s.protein, s.carbs, s.totalFat], [330, 3, 41, 17]);
});

test("no ice options", () => {
  for (const i of menu.items) for (const v of i.variants ?? []) assert.ok(!/\bice\b/i.test(v.label), `${i.name} ${v.label}`);
  assert.ok(!menu.ingredients.some((g) => /\bice\b/i.test(g.name)));
});

test("every ingredient gets a food icon", () => {
  const missing = [...new Set(menu.ingredients.map((g) => g.name))].filter((n) => !matchFoodIcon(n)).sort();
  assert.deepEqual(missing, []);
});

test("click-through: every MOD item, version and edit gives a real total and a cart label that reads back", () => {
  const problems = [];
  for (const item of orderable) {
    for (const v of item.variants ?? [{ id: undefined, nutrition: item.nutrition }]) {
      const { ing, conf } = setup(item, v.id);
      const base = conf({}).nutrition.calories;
      if (Math.abs(base - v.nutrition.calories) > 0.5) problems.push(`${item.name} ${v.label ?? ""}: page ${base} vs card ${v.nutrition.calories}`);
      const tabs = ((v.id && item.customizationByVariantId?.[v.id]) || item.customization)?.ingredientCategories ?? [];
      const editable = ing.filter((g) => tabs.some((t) => t.ingredients.includes(g.id)));
      for (const g of editable) for (const c of hasEasyPortion(g) ? portionOptions(g).map((o) => o.count) : [0, 1, ...(g.maxQuantity >= 2 ? [2] : [])].filter((c) => c >= (g.minQuantity ?? 0))) {
        const picked = conf({ [g.id]: c });
        if (!Number.isFinite(picked.nutrition.calories) || picked.nutrition.calories < 0) problems.push(`${item.name} ${v.label ?? ""} ${g.label}=${c}: ${picked.nutrition.calories}`);
        if (c === g.defaultCount) continue;
        const back = getSelectedIngredientCountsFromCustomizations(ing, getCustomizationLabels(picked.customizations))[g.id] ?? g.defaultCount;
        if (back !== c) problems.push(`${item.name} ${v.label ?? ""} ${g.label}=${c}: cart reads back ${back}`);
      }
    }
  }
  assert.deepEqual(problems.slice(0, 30), []);
});
