import test from "node:test";
import assert from "node:assert/strict";

// Five Guys is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { getSelectedIngredientCountsFromCustomizations } = await import("../lib/menuItemCard/ingredientCountCustomization.ts");
const { getCustomizationLabels } = await import("../lib/cart/customizationLabels.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal, stepCount, setChoice } = await import("../lib/bundles.ts");
const { portionOptions, hasEasyPortion } = await import("../components/native/item/nativeItemModel.ts");

const fg = getImportedRestaurant("fiveguys");
const menu = fg.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
const orderable = menu.items.filter((i) => !i.sourceOnly && !i.hidden && !i.bundle);
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
const cal = (item, counts = {}) => { const { conf } = setup(item); return conf(counts).nutrition.calories; };
const idOf = (item, label) => setup(item).ing.find((g) => g.label === label)?.id;

test("Five Guys opens in the staged preview with its own section order", async () => {
  assert.ok(fg, "fiveguys is in the staged catalog");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("fiveguys", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-06T12:00:00"));
  assert.deepEqual(groups.map((g) => g.title), (await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder));
});

test("34 items in 38 sizes; fries come Little, Regular and Large", () => {
  assert.equal(orderable.length, 34);
  assert.equal(orderable.reduce((n, i) => n + (i.variants?.length || 1), 0), 38);
  for (const n of ["Five Guys Style Fries", "Cajun Style Fries"]) assert.deepEqual(byName(n).variants.map((v) => v.label), ["Little", "Regular", "Large"]);
  assert.equal(byName("Five Guys Style Fries").variants.find((v) => v.id === byName("Five Guys Style Fries").defaultVariantId).label, "Regular");
});

test("burgers are the sum of Five Guys' parts: bun 240, patty 302, cheese 70, bacon 73", () => {
  const expected = { Hamburger: 844, Cheeseburger: 984, "Bacon Burger": 917, "Bacon Cheeseburger": 1057, "Little Hamburger": 542, "Little Cheeseburger": 612,
    "Little Bacon Burger": 615, "Little Bacon Cheeseburger": 685, "Hot Dog": 500, "Egg Sandwich": 400, "Egg & Cheese": 540, Milkshake: 531 };
  for (const [n, c] of Object.entries(expected)) { assert.equal(byName(n).nutrition.calories, c, n); assert.equal(cal(byName(n)), c, `${n} on the item page`); }
});

test("every topping starts off and adds its published number; any part can come off (no bun = Burger Bowl)", () => {
  const h = byName("Hamburger");
  const tab = h.customization.ingredientCategories.find((t) => t.name === "Toppings");
  assert.equal(tab.ingredients.length, 15);
  assert.equal(cal(h, { [idOf(h, "Mayo")]: 1 }), 844 + 111);
  assert.equal(cal(h, { [idOf(h, "Mayo")]: 1, [idOf(h, "Ketchup")]: 1, [idOf(h, "Grilled Onions")]: 1 }), 844 + 111 + 30 + 11);
  assert.equal(cal(h, { [idOf(h, "Bun")]: 0 }), 844 - 240);
  assert.equal(cal(h, { [idOf(h, "Beef Patties (2)")]: 0 }), 240);
  const v = byName("Veggie Sandwich");
  const vTab = v.customization.ingredientCategories.find((t) => t.name === "Toppings");
  assert.ok(!vTab.ingredients.some((id) => /lettuce|tomatoes/.test(id)), "toppings already on the sandwich are not offered twice");
});

test("shake mix-ins: 11, each adds its number; whipped cream comes off", () => {
  const s = byName("Milkshake");
  assert.equal(s.customization.ingredientCategories.find((t) => t.name === "Mix-ins").ingredients.length, 11);
  assert.equal(cal(s, { [idOf(s, "Oreo Crème")]: 1 }), 531 + 320);
  assert.equal(cal(s, { [idOf(s, "Whipped Cream")]: 0 }), 524);
});

test("sandwiches Five Guys prints only calories for are built from its parts, close to its printed number", () => {
  const expected = { "Grilled Cheese": [491, 470], "Patty Melt": [793, 790], BLT: [581, 600], "Egg & Bacon": [546, 560], "Bacon, Egg & Cheese": [686, 700] };
  for (const [n, [sum, printed]] of Object.entries(expected)) {
    const i = byName(n);
    assert.equal(i.nutrition.calories, sum, n);
    assert.ok(Math.abs(sum - printed) <= 50 && Math.abs(sum - printed) <= 0.1 * printed, `${n} within the conflict rule of fiveguys.com`);
    assert.ok(Number.isFinite(i.nutrition.carbs) && Number.isFinite(i.nutrition.totalFat), n);
  }
  const gc = byName("Grilled Cheese");
  assert.equal(cal(gc, { [idOf(gc, "Mayo (grilled in)")]: 0 }), 491 - 111);
});

test("no ice options anywhere", () => {
  const text = JSON.stringify(menu).toLowerCase();
  assert.ok(!/\bice\b|no ice|light ice|extra ice/.test(text.replace(/"(source|sourceurl|nutritionsourceattribution)":"[^"]*"/g, "")));
  for (const i of menu.items) for (const v of i.variants ?? []) assert.ok(!/ice/i.test(v.label), `${i.name} ${v.label}`);
});

// Five Guys prints "<1" for a macro under 1 g; that counts as 0. So a part under 5 cal (jalapeños, 3 cal) can rightly show 0 for all three.
test("missing macros are never shown as 0", () => {
  const problems = [];
  const check = (where, n) => {
    if (!n) return;
    for (const [k, v] of Object.entries(n)) if (v === 0 && k !== "transFat" && n.calories >= 5 && ["protein", "carbs", "totalFat"].every((m) => n[m] === 0)) problems.push(`${where}: ${k}=0 on a ${n.calories} cal item`);
    if (typeof n.calories !== "number" || !Number.isFinite(n.calories)) problems.push(`${where}: calories ${n.calories}`);
  };
  for (const i of menu.items) { check(i.name, i.nutrition); for (const v of i.variants ?? []) check(`${i.name} ${v.label}`, v.nutrition); }
  for (const g of menu.ingredients) check(g.name, g.nutrition);
  assert.deepEqual(problems, []);
});

test("click-through: every Five Guys item, size and edit gives a real total and a cart label that reads back", () => {
  const problems = [];
  for (const item of orderable) {
    for (const v of item.variants ?? [{ id: undefined, nutrition: item.nutrition }]) {
      const { ing, conf } = setup(item, v.id);
      const base = conf({}).nutrition.calories;
      if (Math.abs(base - v.nutrition.calories) > 10) problems.push(`${item.name} ${v.label ?? ""}: page ${base} vs card ${v.nutrition.calories}`);
      const tabs = ((v.id && item.customizationByVariantId?.[v.id]) || item.customization)?.ingredientCategories ?? [];
      const editable = ing.filter((g) => tabs.some((t) => t.ingredients.includes(g.id)));
      for (const g of editable) for (const c of hasEasyPortion(g) ? portionOptions(g).map((o) => o.count) : [0, 1, ...(g.maxQuantity >= 2 ? [2] : [])].filter((c) => c >= (g.minQuantity ?? 0))) {
        const picked = conf({ [g.id]: c });
        if (!Number.isFinite(picked.nutrition.calories) || picked.nutrition.calories < 0) problems.push(`${item.name} ${g.label}=${c}: ${picked.nutrition.calories}`);
        if (c === g.defaultCount) continue;
        const back = getSelectedIngredientCountsFromCustomizations(ing, getCustomizationLabels(picked.customizations))[g.id] ?? g.defaultCount;
        if (back !== c) problems.push(`${item.name} ${g.label}=${c}: cart reads back ${back}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});
