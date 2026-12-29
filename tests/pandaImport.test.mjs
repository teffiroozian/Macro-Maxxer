import test from "node:test";
import assert from "node:assert/strict";

// Panda Express (panda-express) is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal, stepCount, setChoice, isBundleComplete } = await import("../lib/bundles.ts");

const panda = getImportedRestaurant("panda-express");
const menu = panda.menu;
// The import's own items (Bowl/Plate builders made at load share their names).
const byName = (n) => menu.items.find((i) => i.name === n && !i.orderingPlan);
const orderable = menu.items.filter((i) => !i.sourceOnly && !i.bundle);
const slotsOf = (n) => resolveBundleSlots(byName(n).bundle, menu.items);
const keyOf = (slot, name) => slot.resolved.find((o) => o.item.name === name).id;

test("Panda Express opens in the staged preview with its own section order, logo and cover color", async () => {
  assert.ok(panda, "panda-express is in the staged catalog");
  assert.equal(panda.entry.coverColor, "#CE202E");
  assert.equal(panda.entry.logo, "/restaurants/panda-express/brand/logo.svg");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("panda-express", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-07T12:00:00"));
  // A thin main menu takes the meal sections too (Cane's combos, Panda's protein meals).
  assert.deepEqual(groups.map((g) => g.title).sort(), [...(await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder), "Balanced Protein Meals"].sort());
});

test("bases and entrées are Panda's published portions; the two new entrées are flagged Estimated", () => {
  assert.equal(byName("The Original Orange Chicken").nutrition.calories, 560);
  assert.equal(byName("Grilled Teriyaki Chicken").nutrition.protein, 38);
  assert.equal(byName("Chow Mein").nutrition.calories, 520);
  assert.equal(byName("Super Greens (Entrée)").nutrition.calories, 45);
  const newEntrees = ["Cantonese BBQ Brisket", "Grilled Mandarin Salmon"];
  for (const i of orderable) for (const n of [i.nutrition, ...(i.variants ?? []).map((v) => v.nutrition)])
    for (const k of ["calories", "protein", "carbs", "totalFat"]) assert.ok(Number.isFinite(n[k]), `${i.name} ${k}`);
  // New entrées: calories, protein, carbs and sat fat are on Panda's store menu. Brisket's fat and sodium come from the press,
  // Salmon's fat is worked out from its calories (sodium stays blank, never 0). Both are plate options, as on Panda's order page.
  assert.deepEqual(byName("Cantonese BBQ Brisket").nutrition, { calories: 410, protein: 44, carbs: 14, totalFat: 19, satFat: 5, sodium: 1040 });
  const brisket = byName("Cantonese BBQ Brisket").variants[0];
  assert.ok(brisket.nutritionEstimated && /press/.test(brisket.estimateNote));
  assert.deepEqual(byName("Grilled Mandarin Salmon").nutrition, { calories: 190, protein: 18, carbs: 7, totalFat: 10, satFat: 2 });
  const salmon = byName("Grilled Mandarin Salmon").variants[0];
  assert.ok(salmon.nutritionEstimated && /worked out/.test(salmon.estimateNote));
  for (const name of newEntrees) {
    assert.ok(slotsOf("Plate")[1].options.some((o) => o.itemId === byName(name).id), `${name} in plates`);
  }
});

test("Bowl, Plate and Bigger Plate: a base as two halves plus 1, 2 or 3 entrées", () => {
  for (const [name, entrees, card] of [["Bowl", 1, 1130], ["Plate", 2, 1690], ["Bigger Plate", 3, 2250]]) {
    const slots = slotsOf(name);
    assert.equal(byName(name).nutrition.calories, card, `${name} card`);
    assert.equal(bundleTotal(slots, defaultBundleSelection(slots)).calories, card, `${name} picker`);
    assert.equal(slots[0].kind, "mix"); assert.equal(slots[0].quantity, 2);
    assert.equal(slots[1].kind === "choice" ? 1 : slots[1].quantity, entrees);
  }
});

test("Half and Half: half Chow Mein + half Fried Rice; double Orange Chicken on a Plate", () => {
  const slots = slotsOf("Plate");
  let sel = defaultBundleSelection(slots);
  const base = slots[0], entree = slots[1];
  sel = { ...sel, [base.id]: {} };
  sel = stepCount(sel, base, keyOf(base, "Chow Mein (half)"), 1);
  sel = stepCount(sel, base, keyOf(base, "Fried Rice (half)"), 1);
  assert.equal(stepCount(sel, base, keyOf(base, "Super Greens (half)"), 1), sel, "only two halves");
  sel = { ...sel, [entree.id]: {} };
  sel = stepCount(sel, entree, keyOf(entree, "Kung Pao Chicken"), 1);
  sel = stepCount(sel, entree, keyOf(entree, "Kung Pao Chicken"), 1);
  assert.ok(isBundleComplete(slots, sel));
  const t = bundleTotal(slots, sel);
  assert.equal(t.calories, 520 / 2 + 610 / 2 + 270 * 2);
  assert.equal(t.protein, 14 / 2 + 15 / 2 + 20 * 2);
});

test("Cub Meals sum their kids-size parts; the drink choice is juice or water", () => {
  const slots = slotsOf("The Original Orange Chicken Cub Meal");
  assert.equal(byName("The Original Orange Chicken Cub Meal").nutrition.calories, 120 + 360 + 40);
  const drink = slots.find((s) => s.label === "Drink");
  const sel = setChoice(defaultBundleSelection(slots), drink.id, keyOf(drink, "Honest Kids Appley Ever After Juice"));
  assert.equal(bundleTotal(slots, sel).calories, 120 + 360 + 40 + 35);
});

test("fountain drinks come in Panda's four cup sizes, 22 oz by default", () => {
  const coke = byName("Coca-Cola");
  assert.deepEqual(coke.variants.slice(0, 4).map((v) => [v.label, v.nutrition.calories]), [["12 oz", 140], ["22 oz", 260], ["30 oz", 360], ["42 oz", 500]]);
  assert.equal(coke.variants.find((v) => v.id === coke.defaultVariantId).label, "22 oz");
  assert.ok(!menu.items.some((i) => /\bice\b/i.test(i.name)));
});

test("the four Panda Crafted Beverages carry their own calories and carbs; unknown sugars stay blank", () => {
  for (const [name, calories, carbs, sugars] of [["Peach Lychee Flavored Refresher", 210, 53], ["Pomegranate Pineapple Flavored Lemonade", 240, 62, 57],
    ["Watermelon Mango Flavored Refresher", 210, 53], ["Strawberry Dragonfruit Refresher", 140, 34, 32]]) {
    const n = byName(name).nutrition;
    assert.deepEqual([n.calories, n.carbs, n.protein, n.totalFat, n.sugars], [calories, carbs, 0, 0, sugars], name);
    assert.equal(byName(name).category, "Drinks");
  }
});

test("Balanced Protein Meals land on Panda's printed numbers; Teriyaki Sauce is optional", () => {
  for (const [name, cal, protein] of [["Double Protein Plate", 935, 85.5], ["Harmonious Macros Plate", 650, 63]]) {
    const slots = slotsOf(name);
    const t = bundleTotal(slots, defaultBundleSelection(slots));
    assert.equal(byName(name).nutrition.calories, cal, name);
    assert.equal(t.protein, protein, name);
    const sauce = slots.find((s) => s.kind === "addon");
    assert.equal(bundleTotal(slots, stepCount(defaultBundleSelection(slots), sauce, sauce.resolved[0].id, 1)).protein, protein, `${name} + sauce`);
  }
});

test("bottles the store sells: a 20 oz bottle on the fountain drink, plus Dasani and Coca-Cola Mexico", () => {
  assert.deepEqual(byName("Coca-Cola").variants.map((v) => v.label), ["12 oz", "22 oz", "30 oz", "42 oz", "20 oz bottle"]);
  assert.equal(byName("Coca-Cola").variants.at(-1).nutrition.calories, 240);
  assert.equal(byName("Coca-Cola Zero Sugar").variants.at(-1).nutrition.sodium, 65);
  assert.equal(byName("Coca-Cola Mexico").nutrition.calories, 150);
  assert.equal(byName("Dasani").nutrition.calories, 0);
});

test("Rangoon Nachos: two orders of rangoons plus one entrée portion, sauces off, matching the listed totals", () => {
  for (const [name, calories, protein, carbs] of [["Teriyaki Chicken Rangoon Nachos", 660, 48, 61], ["BBQ Brisket Rangoon Nachos", 790, 54, 62]]) {
    const slots = slotsOf(name);
    const total = bundleTotal(slots, defaultBundleSelection(slots));
    assert.deepEqual([total.calories, total.protein, total.carbs], [calories, protein, carbs], name);
    assert.equal(byName(name).nutrition.calories, calories, `${name} card`);
    assert.equal(slots[0].quantity, 2);
    assert.equal(slots[2].kind, "addon"); assert.equal(slots[2].resolved.length, 3);
  }
});
