import test from "node:test";
import assert from "node:assert/strict";

// Habit is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { getSelectedIngredientCountsFromCustomizations } = await import("../lib/menuItemCard/ingredientCountCustomization.ts");
const { getCustomizationLabels } = await import("../lib/cart/customizationLabels.ts");
const { matchFoodIcon } = await import("../lib/foodIcons.ts");
const { getAllRestaurants } = await import("../lib/restaurants.ts");

const habit = getImportedRestaurant("habit");
const menu = habit.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
const orderable = menu.items.filter((i) => !i.sourceOnly && !i.hidden && !i.bundle);
const vidOf = (item, label) => item.variants?.find((v) => v.label === label)?.id;
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
const cal = (item, label, counts = {}) => setup(item, label ? vidOf(item, label) : undefined).conf(counts).nutrition.calories;
const idOf = (item, name) => setup(item).ing.find((g) => g.label === name)?.id;

test("Habit opens in the staged preview with its own section order; the live placeholder is gone", async () => {
  assert.ok(habit, "habit is in the staged catalog");
  assert.equal(habit.entry.coverColor, "#FFA200");
  assert.equal(habit.entry.logo, "/restaurants/habit/brand/logo.svg");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("habit", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-08T12:00:00"));
  assert.deepEqual(groups.map((g) => g.title.toLowerCase()), menu.categoryOrder.map((c) => c.toLowerCase()));
  const list = getAllRestaurants().filter((r) => r.id === "habit");
  assert.equal(list.length, 1, "one Habit");
  assert.ok(!list[0].isComingSoon && /Staged Preview/.test(list[0].name), "the staged Habit, not the coming-soon placeholder");
});

test("62 items in 68 versions", () => {
  assert.equal(orderable.length, 62);
  assert.equal(orderable.reduce((n, i) => n + (i.variants?.length || 1), 0), 68);
  assert.deepEqual(byName("Charburger").variants.map((v) => v.label), ["On a Bun", "Lettuce Wrap"]);
  assert.deepEqual(byName("Crispy Chicken Bites").variants.map((v) => v.label), ["5 pc", "10 pc"]);
});

test("cards are Habit's June 2026 table: Charburger 480, Double Char with Cheese 750, Santa Barbara Char 1070", () => {
  const expected = { Charburger: [480, 21, 43, 24], "Charburger with Cheese": [540, 24, 45, 29], "Double Charburger": [630, 34, 44, 33], "Double Char with Cheese": [750, 41, 47, 43],
    "Santa Barbara Char": [1070, 45, 65, 69], "Teriyaki Char": [580, 25, 53, 29], "Chicken Club": [900, 48, 57, 52], "Santa Barbara Cobb": [770, 51, 17, 54], "French Fries": [440, 4, 60, 27] };
  for (const [n, [c, p, cb, f]] of Object.entries(expected)) {
    const { calories, protein, carbs, totalFat } = byName(n).nutrition;
    assert.deepEqual([calories, protein, carbs, totalFat], [c, p, cb, f], n);
    assert.equal(cal(byName(n)), c, `${n} on the item page`);
  }
  assert.equal(cal(byName("Charburger"), "Lettuce Wrap"), 290);
  assert.equal(cal(byName("Crispy Chicken Bites"), "10 pc"), 480);
});

test("add-ons start off and add Habit's own numbers: cheese 60, patty 150, bacon 100", () => {
  const t = byName("Teriyaki Char");
  assert.equal(t.customization.ingredientCategories[0].ingredients.length, 17);
  assert.equal(cal(t, null, { [idOf(t, "American Cheese")]: 1 }), 640, "Teriyaki Char with Cheese = the menu page's 640");
  const c = byName("Charburger");
  assert.equal(cal(c, null, { [idOf(c, "Extra Beef Patty")]: 1 }), byName("Double Charburger").nutrition.calories);
  assert.equal(cal(c, null, { [idOf(c, "Bacon (2 Strips)")]: 1, [idOf(c, "Chunky Avocado")]: 1 }), 480 + 100 + 80);
  const s = byName("Mango Miso Crunch");
  assert.equal(s.customization.ingredientCategories[0].ingredients.length, 17);
  assert.equal(cal(s, null, { [idOf(s, "Avocado Half")]: 1 }), 550 + 80);
});

test("Garden Ranch with chicken is the salad plus Habit's chicken breast (420 + 180)", () => {
  const g = byName("Garden Ranch Salad");
  assert.deepEqual(g.variants.map((v) => [v.label, v.nutrition.calories, v.nutrition.protein]), [["Garden Ranch", 420, 9], ["With Chicken", 600, 39]]);
});

test("fountain drinks are Habit's 8 fl oz serving; Grilled Cheese and water are calories only", () => {
  for (const n of ["Pepsi", "Dr Pepper", "Mug Root Beer", "Strawberry Limeade"]) assert.deepEqual(byName(n).variants.map((v) => v.label), ["8 fl oz"], n);
  assert.equal(byName("Pepsi").nutrition.calories, 100);
  assert.equal(byName("Pepsi Zero Sugar").nutrition.carbs, 0);
  const gc = byName("Grilled Cheese").nutrition;
  assert.equal(gc.calories, 500);
  assert.ok(!Number.isFinite(gc.protein) && !Number.isFinite(gc.carbs) && !Number.isFinite(gc.totalFat), "macros blank, never 0");
  assert.equal(byName("Tropical Iced Tea").nutrition.carbs, 0, "0 cal with '<2' g carbs: a zero-calorie drink has zero macros");
});

test("no ice options", () => {
  for (const i of menu.items) for (const v of i.variants ?? []) assert.ok(!/\bice\b/i.test(v.label), `${i.name} ${v.label}`);
  assert.ok(!menu.ingredients.some((g) => /\bice\b/i.test(g.name)));
});

test("missing macros are never shown as 0", () => {
  const problems = [];
  const check = (where, n) => {
    if (!n) return;
    if (n.calories >= 5 && ["protein", "carbs", "totalFat"].every((m) => n[m] === 0)) problems.push(`${where}: all macros 0 on ${n.calories} cal`);
    if (!Number.isFinite(n.calories)) problems.push(`${where}: calories ${n.calories}`);
  };
  for (const i of menu.items) { check(i.name, i.nutrition); for (const v of i.variants ?? []) check(`${i.name} ${v.label}`, v.nutrition); }
  for (const g of menu.ingredients) check(g.name, g.nutrition);
  // Pickled Red Onion prints 10 cal with 0/0/0: Habit's own row.
  assert.deepEqual(problems.filter((p) => !/Pickled Red Onion/.test(p)), []);
});

test("every ingredient gets a food icon", () => {
  const missing = [...new Set(menu.ingredients.map((g) => g.name))].filter((n) => !matchFoodIcon(n)).sort();
  assert.deepEqual(missing, []);
});

test("click-through: every Habit item, version and add-on gives a real total and a cart label that reads back", () => {
  const problems = [];
  for (const item of orderable) {
    for (const v of item.variants ?? [{ id: undefined, nutrition: item.nutrition }]) {
      const { ing, conf } = setup(item, v.id);
      const base = conf({}).nutrition.calories;
      if (base !== v.nutrition.calories) problems.push(`${item.name} ${v.label ?? ""}: page ${base} vs card ${v.nutrition.calories}`);
      const tabs = item.customization?.ingredientCategories ?? [];
      for (const g of ing.filter((x) => tabs.some((t) => t.ingredients.includes(x.id)))) {
        const picked = conf({ [g.id]: 1 });
        if (!(picked.nutrition.calories >= base)) problems.push(`${item.name} + ${g.label}: ${picked.nutrition.calories}`);
        const back = getSelectedIngredientCountsFromCustomizations(ing, getCustomizationLabels(picked.customizations))[g.id];
        if (back !== 1) problems.push(`${item.name} + ${g.label}: cart reads back ${back}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});
