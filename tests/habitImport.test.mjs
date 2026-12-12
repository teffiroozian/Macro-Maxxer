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
const { estimateFor } = await import("../lib/pizzaPortions.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal, stepCount, setChoice } = await import("../lib/bundles.ts");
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
const slotsOf = (n) => resolveBundleSlots(byName(n).bundle, menu.items);
const keyOf = (slot, name) => slot.resolved.find((o) => o.item.name === name).id;

test("Habit opens in the staged preview with its own section order; the live placeholder is gone", async () => {
  assert.ok(habit, "habit is in the staged catalog");
  assert.equal(habit.entry.coverColor, "#FFA200");
  assert.equal(habit.entry.logo, "/restaurants/habit/brand/logo.svg");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("habit", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-08T12:00:00"));
  assert.deepEqual(groups.map((g) => g.title.toLowerCase()), (await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder).map((c) => c.toLowerCase()));
  const list = getAllRestaurants().filter((r) => r.id === "habit");
  assert.equal(list.length, 1, "one Habit");
  assert.ok(!list[0].isComingSoon && !/Staged Preview/.test(list[0].name), "the staged Habit, not the coming-soon placeholder");
});

test("71 items in 77 versions, plus 15 meals, kids meals and CharBoxes", () => {
  assert.equal(orderable.length, 71);
  assert.equal(orderable.reduce((n, i) => n + (i.variants?.length || 1), 0), 77);
  assert.equal(menu.items.filter((i) => i.bundle).length, 15);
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
  const tAdd = t.customization.ingredientCategories.find((x) => x.name === "Add-ons");
  assert.equal(tAdd.ingredients.length, 13, "17 minus the pineapple, teriyaki, caramelized onions and mayo already on it");
  assert.equal(cal(t, null, { [idOf(t, "American Cheese")]: 1 }), 640, "Teriyaki Char with Cheese = the menu page's 640");
  const c = byName("Charburger");
  assert.equal(cal(c, null, { [idOf(c, "Extra Beef Patty")]: 1 }), byName("Double Charburger").nutrition.calories);
  assert.equal(cal(c, null, { [idOf(c, "Bacon (2 Strips)")]: 1, [idOf(c, "Chunky Avocado")]: 1 }), 480 + 100 + 80);
  const s = byName("Mango Miso Crunch");
  assert.equal(s.customization.ingredientCategories.find((x) => x.name === "Add-ons").ingredients.length, 13);
  assert.equal(cal(s, null, { [idOf(s, "Avocado Half")]: 1 }), 550 + 80);
});

test("Garden Ranch with chicken is the salad plus Habit's chicken breast (420 + 180)", () => {
  const g = byName("Garden Ranch Salad");
  assert.deepEqual(g.variants.map((v) => [v.label, v.nutrition.calories, v.nutrition.protein]), [["Garden Ranch", 420, 9], ["With Chicken", 600, 39]]);
});

test("fountain drinks are Habit's 8 fl oz serving; Grilled Cheese is the table's row", () => {
  for (const n of ["Pepsi", "Dr Pepper", "Mug Root Beer", "Strawberry Limeade"]) assert.deepEqual(byName(n).variants.map((v) => v.label), ["8 fl oz"], n);
  assert.equal(byName("Pepsi").nutrition.calories, 100);
  assert.equal(byName("Pepsi Zero Sugar").nutrition.carbs, 0);
  for (const [n, c] of [["Patty Melt", 880], ["Steakhouse Peppercorn Char", 640], ["Peppermint Bark Shake", 680]]) assert.deepEqual(byName(n).nutrition, { calories: c }, `${n}: calories only, macros blank`);
  const gc = byName("Grilled Cheese").nutrition;
  assert.deepEqual([gc.calories, gc.protein, gc.carbs, gc.totalFat], [510, 15, 53, 26]);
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
        for (const c of g.defaultCount ? [0, 2] : [1]) {
          const picked = conf({ [g.id]: c });
          const want = c > g.defaultCount ? picked.nutrition.calories >= base : picked.nutrition.calories <= base && picked.nutrition.calories >= 0;
          if (!want) problems.push(`${item.name} ${g.label}=${c}: ${picked.nutrition.calories}`);
          const back = getSelectedIngredientCountsFromCustomizations(ing, getCustomizationLabels(picked.customizations))[g.id];
          if (back !== c) problems.push(`${item.name} ${g.label}=${c}: cart reads back ${back}`);
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("half-and-half sides are half of each side: Fifty Fifty 220 + 250", () => {
  assert.equal(byName("Fifty Fifty").nutrition.calories, 470);
  assert.equal(byName("Sweet Potato Fries & Fries").nutrition.calories, 407);
  assert.equal(byName("Tempura Green Beans & Fries").nutrition.calories, 345);
});

test("meals: the sandwich + a side (fries by default) + an optional 8 fl oz drink", () => {
  const expected = { "Charburger Meal": 920, "Double Char Meal": 1070, "Santa Barbara Char Meal": 1510, "Chicken Club Meal": 1340, "Veggie Burger Meal": 920 };
  for (const [n, c] of Object.entries(expected)) {
    const slots = slotsOf(n);
    assert.equal(byName(n).nutrition.calories, c, n);
    assert.equal(bundleTotal(slots, defaultBundleSelection(slots)).calories, c, `${n} picker`);
  }
  const slots = slotsOf("Charburger Meal");
  const side = slots.find((s) => s.label === "Side"), drink = slots.find((s) => s.kind === "addon");
  let sel = setChoice(defaultBundleSelection(slots), side.id, keyOf(side, "Onion Rings"));
  assert.equal(bundleTotal(slots, sel).calories, 480 + 500);
  sel = stepCount(sel, drink, keyOf(drink, "Pepsi"), 1);
  assert.equal(bundleTotal(slots, sel).calories, 480 + 500 + 100);
  assert.equal(stepCount(sel, drink, keyOf(drink, "Dr Pepper"), 1), sel, "one drink");
});

test("kids meals: entrée + Kids Fries or Apple Sauce + an optional kids drink", () => {
  const slots = slotsOf("Kids Charburger Meal");
  assert.equal(byName("Kids Charburger Meal").nutrition.calories, 330 + 190);
  const side = slots.find((s) => s.label === "Side"), drink = slots.find((s) => s.kind === "addon");
  const sel = stepCount(setChoice(defaultBundleSelection(slots), side.id, keyOf(side, "Apple Sauce")), drink, keyOf(drink, "Kids Milk"), 1);
  assert.equal(bundleTotal(slots, sel).calories, 330 + 50 + 210);
});

test("CharBoxes: Classic is 4 Charburgers with Cheese, 4 fries, 4 ranch; Build Your Own picks 4 of each", () => {
  assert.equal(byName("Classic Family CharBox").nutrition.calories, 4 * 540 + 4 * 440 + 4 * 130);
  const slots = slotsOf("Build Your Own Family CharBox");
  assert.deepEqual(slots.map((s) => [s.label, s.kind, s.quantity]), [["Burgers", "mix", 4], ["Sides", "mix", 4], ["Sauces", "mix", 4]]);
  const burgers = slots[0];
  let sel = { ...defaultBundleSelection(slots), [burgers.id]: {} };
  for (const n of ["Double Char with Cheese", "Double Char with Cheese", "Teriyaki Char", "Portabella Char"]) sel = stepCount(sel, burgers, keyOf(burgers, n), 1);
  assert.equal(stepCount(sel, burgers, keyOf(burgers, "Teriyaki Char"), 1), sel, "only four burgers");
  assert.equal(bundleTotal(slots, sel).calories, 750 * 2 + 580 + 700 + 4 * 440 + 4 * 130);
});

test("removals: cheese is exact, other listed parts subtract Habit's row and mark the total Estimated", () => {
  const c = byName("Charburger with Cheese");
  assert.deepEqual(c.customization.ingredientCategories[0].ingredients.map((id) => menu.ingredients.find((g) => g.id === id).name), ["American Cheese", "Caramelized Onions", "Mayo"]);
  assert.equal(cal(c, null, { [idOf(c, "American Cheese")]: 0 }), 480, "= Habit's Charburger");
  assert.equal(cal(c, null, { [idOf(c, "Mayo")]: 0 }), 440);
  assert.equal(cal(c, null, { [idOf(c, "Mayo")]: 2 }), 640, "Extra = one more of Habit's 100-cal serving");
  const est = (ids) => estimateFor(c, undefined, { edited: ids.length > 0, toppings: 0, reducedIds: ids });
  assert.equal(est([idOf(c, "American Cheese")]).estimated, false, "cheese off is exact");
  assert.equal(est([idOf(c, "Mayo")]).estimated, true);
  assert.equal(est([]).estimated, false, "Extra or add-ons stay exact");
  const d = byName("Double Char with Cheese");
  assert.equal(cal(d, null, { [idOf(d, "American Cheese (2 Slices)")]: 0 }), 630, "= Habit's Double Charburger");
  const cobb = byName("Santa Barbara Cobb");
  assert.equal(cal(cobb, null, { [idOf(cobb, "Classic Ranch Dressing")]: 0 }), 770 - 210, "no dressing");
  for (const n of ["BBQ Bacon Char", "Portabella Char", "Grilled Chicken Sandwich", "Sirloin Steak Sandwich", "Ahi Tuna Filet Sandwich", "Veggie Burger with Cheese"])
    assert.ok(!byName(n).customization.ingredientCategories.some((t) => t.name === "Ingredients"), `${n}: its listed parts exceed its total, so nothing is removable`);
});
