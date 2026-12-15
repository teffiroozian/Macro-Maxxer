import test from "node:test";
import assert from "node:assert/strict";

// Domino's is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { getSelectedIngredientCountsFromCustomizations } = await import("../lib/menuItemCard/ingredientCountCustomization.ts");
const { getCustomizationLabels } = await import("../lib/cart/customizationLabels.ts");
const { portionOptions, hasEasyPortion } = await import("../components/native/item/nativeItemModel.ts");
const { matchFoodIcon } = await import("../lib/foodIcons.ts");

const dp = getImportedRestaurant("dominos");
const menu = dp.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
const orderable = menu.items.filter((i) => !i.sourceOnly && !i.hidden && !i.bundle);
const vidOf = (item, label) => item.variants?.find((v) => v.label === label)?.id;
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
const LARGE_HT = 'Hand Tossed · Large 14"';
const cal = (item, label, counts = {}) => setup(item, label ? vidOf(item, label) : undefined).conf(counts).nutrition.calories;
const idOf = (item, label, name) => setup(item, label ? vidOf(item, label) : undefined).ing.find((g) => g.label === name)?.id;

test("Domino's opens in the staged preview with dominos.com's section order", async () => {
  assert.ok(dp, "dominos is in the staged catalog");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("dominos", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-07T12:00:00"));
  assert.deepEqual(groups.map((g) => g.title), (await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder));
});

test("70 items in 234 versions (10 drinks, 17 bottles); pizzas come in the 11 crust and size versions store #1100 sells", () => {
  assert.equal(orderable.length, 70);
  assert.equal(orderable.reduce((n, i) => n + (i.variants?.length || 1), 0), 234);
  for (const n of ["Pizza", "Cheese Pizza", "The People's Pizza - Deluxe", "Wisconsin 6-Cheese"]) assert.equal(byName(n).variants.length, 11, n);
  assert.equal(byName("Pizza").variants.find((v) => v.id === byName("Pizza").defaultVariantId).label, LARGE_HT);
  assert.deepEqual(byName("Hot Buffalo Wings").variants.map((v) => v.label), ["8-Piece", "16-Piece", "32-Piece"]);
  assert.deepEqual(byName("Mild Buffalo Wings").variants.map((v) => v.nutrition.calories), [520, 1040, 2080]);
});

test("whole pizzas are the guide's parts times the serving: Large Hand Tossed cheese 2280, with pepperoni 2360", () => {
  // Large Hand Tossed, 1/8 servings: crust 160, garlic seasoning 15, tomato sauce 10, cheese-only cheese 100 (topped 70), pepperoni 40.
  assert.equal(byName("Cheese Pizza").variants.find((v) => v.label === LARGE_HT).nutrition.calories, 2280);
  assert.equal(cal(byName("Cheese Pizza"), LARGE_HT), 2280);
  assert.equal(cal(byName("Pizza"), LARGE_HT), 2360);
  assert.equal(cal(byName("Cheese Pizza"), 'Hand Tossed · Medium 12"'), 1600);
  assert.equal(byName("Domino™").nutrition.calories, 1420);
});

test("pizza edits use Domino's own numbers: sauce swap, Light/Extra cheese, toppings", () => {
  const p = byName("Pizza");
  const sauce = idOf(p, LARGE_HT, "Robust Inspired Tomato Sauce"), alfredo = idOf(p, LARGE_HT, "Alfredo Sauce");
  assert.equal(cal(p, LARGE_HT, { [sauce]: 0, [alfredo]: 1 }), 2360 - 80 + 240);
  const cheese = idOf(p, LARGE_HT, "Cheese");
  assert.equal(cal(p, LARGE_HT, { [cheese]: 0.5 }), 2360 - 160);
  assert.equal(cal(p, LARGE_HT, { [cheese]: 2 }), 2360 + 240);
  assert.equal(cal(p, LARGE_HT, { [idOf(p, LARGE_HT, "Italian Sausage")]: 1 }), 2360 + 560);
  const tab = p.customizationByVariantId[p.defaultVariantId].ingredientCategories.find((t) => t.name === "Toppings");
  assert.equal(menu.customizationRules.ingredientCategories[tab.id].minQuantity, 1, "a topped pizza keeps at least one topping");
  assert.ok(!byName("Cheese Pizza").customizationByVariantId[byName("Cheese Pizza").defaultVariantId].ingredientCategories.some((t) => t.name === "Toppings" && t.ingredients.some((id) => /add-on/.test(id))), "no add-on toppings on the cheese pizza");
});

test("specialty pizzas: Hand Tossed is Domino's printed total; parts come off and never go below the crust", () => {
  const d = byName("The People's Pizza - Deluxe");
  assert.equal(cal(d, LARGE_HT), 2720); // 340 per 1/8 pizza
  const { ing, conf } = setup(d, vidOf(d, LARGE_HT));
  const all = Object.fromEntries(ing.filter((g) => g.defaultCount > 0).map((g) => [g.id, 0]));
  assert.equal(conf(all).nutrition.calories, 1280, "everything off leaves the Large Hand Tossed crust");
  assert.ok(cal(d, LARGE_HT, { [idOf(d, LARGE_HT, "Pepperoni")]: 0 }) < 2720);
});

test("sides scale the guide's serving to what Domino's sells", () => {
  assert.deepEqual(byName("Hot Buffalo Wings").variants.map((v) => v.nutrition.calories), [520, 1040, 2080]);
  assert.equal(byName("Philly Cheese Steak Sandwich").nutrition.calories, 740);
  assert.equal(byName("3 Chocolate Lava Cakes").nutrition.calories, 1080);
  const g = byName("Classic Garden Salad");
  assert.equal(cal(g), 70 + 220, "comes with ranch dressing");
  assert.equal(cal(g, undefined, { [idOf(g, undefined, "Ranch Dressing")]: 0, [idOf(g, undefined, "Balsamic Dressing")]: 1 }), 70 + 130);
  const w = byName("Hot Buffalo Wings");
  assert.equal(cal(w, "8-Piece", { [idOf(w, "8-Piece", "Ranch Dipping Cup")]: 1 }), 520 + 160);
});

test("drinks come from the makers' labels (shared packaged-drinks reference), whole bottle as sold", () => {
  const drinks = menu.items.filter((i) => i.category === "Drinks");
  assert.deepEqual(drinks.map((i) => i.name), ["Coke®", "Diet Coke®", "Coca-Cola Zero Sugar", "Fanta® Orange", "Sprite®", "Mr. Pibb", "Dasani® Bottle Water", "Minute Maid® Fruit Punch", "Lemonade Bottle", "Pink Lemonade"]);
  const cal = (name, label) => {
    const it = drinks.find((i) => i.name === name);
    const v = it.variants ? it.variants.find((x) => x.label === label) : it;
    return Math.round(v.nutrition.calories);
  };
  assert.equal(cal("Coke®", "20 oz bottle"), 240, "Coca-Cola's own 20 fl oz label");
  assert.equal(cal("Coke®", "2-liter bottle"), 810, "20 fl oz label scaled to 67.6 fl oz, label-rounded");
  assert.equal(cal("Fanta® Orange", "20 oz bottle"), 270);
  assert.equal(cal("Sprite®", "20 oz bottle"), 230);
  assert.equal(cal("Minute Maid® Fruit Punch", "20 oz bottle"), 280, "2.5 servings of 110 cal (275), label-rounded");
  assert.equal(cal("Mr. Pibb", "20 oz bottle"), 250, "12 fl oz label (150 cal) scaled to 20 fl oz");
  assert.equal(cal("Lemonade Bottle", "20 oz bottle"), 250, "2.5 servings of 100 cal");
  assert.equal(cal("Pink Lemonade"), 850, "sold as a 2-liter only");
  assert.equal(cal("Coca-Cola Zero Sugar"), 0);
  assert.equal(cal("Diet Coke®", "2-liter bottle"), 0);
  assert.equal(cal("Dasani® Bottle Water", "20 oz bottle"), 0);
  const coke = drinks.find((i) => i.name === "Coke®");
  assert.match(coke.source.generated.nutrition.url, /^https:\/\/www\.coca-cola\.com\//);
  assert.ok(menu.categoryOrder.indexOf("Drinks") === menu.categoryOrder.indexOf("Extras") - 1, "Drinks sit just before Extras");
});

test("no ice options", () => {
  for (const i of menu.items) for (const v of i.variants ?? []) assert.ok(!/\bice\b/i.test(v.label), `${i.name} ${v.label}`);
  assert.ok(!menu.ingredients.some((g) => /\bice\b/i.test(g.name)));
});

test("missing macros are never shown as 0", () => {
  const problems = [];
  const check = (where, n) => {
    if (!n) return;
    if (typeof n.calories !== "number" || !Number.isFinite(n.calories)) problems.push(`${where}: calories ${n.calories}`);
    if (n.calories >= 5 && ["protein", "carbs", "totalFat"].every((m) => n[m] === 0)) problems.push(`${where}: all macros 0 on ${n.calories} cal`);
  };
  for (const i of menu.items) { check(i.name, i.nutrition); for (const v of i.variants ?? []) check(`${i.name} ${v.label}`, v.nutrition); }
  assert.deepEqual(problems, []);
});

test("every ingredient gets a food icon (new: pepperoni, pineapple, garlic and three sauce-cup tints)", () => {
  const missing = [...new Set(menu.ingredients.map((g) => g.name))].filter((n) => !matchFoodIcon(n)).sort();
  assert.deepEqual(missing, []);
});

test("click-through: every Domino's item, version and edit gives a real total and a cart label that reads back", () => {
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
