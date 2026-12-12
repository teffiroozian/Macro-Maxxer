import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// BK is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { resolveComboSideOptions, resolveComboDrinkOptions, resolveComboMealConfig } = await import("../lib/comboMeals.ts");
const { calculateFullComboNutritionTotals } = await import("../lib/menuItemCard/totals.ts");
const { getSelectedIngredientCountsFromCustomizations } = await import("../lib/menuItemCard/ingredientCountCustomization.ts");
const { getCustomizationLabels } = await import("../lib/cart/customizationLabels.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal, stepCount } = await import("../lib/bundles.ts");
const { portionOptions, hasEasyPortion, buildCustomizeGroups } = await import("../components/native/item/nativeItemModel.ts");

const bk = getImportedRestaurant("bk");
const menu = bk.menu;
const byName = n => menu.items.find(i => i.name === n);
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};

test("BK opens in the staged preview with its own section order", async () => {
  assert.ok(bk, "bk is in the staged catalog");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("bk", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-04T12:00:00"));
  assert.deepEqual(groups.map(g => g.title), (await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder));
  assert.ok(groups[0].rows.some(r => r.name === "Whopper"), "Whopper is under Burgers");
});

test("Mello Yello Zero uses the maker's 0-calorie label, marked Estimated (bk.com lists a wrong 190 cal)", () => {
  const item = byName("Mello Yello Zero");
  assert.deepEqual(item.variants.map(v => v.label), ["Value", "Small", "Medium", "Large"]);
  for (const v of item.variants) {
    assert.equal(v.nutrition.calories, 0, v.label);
    assert.equal(v.nutrition.carbs, 0, v.label);
    assert.equal(v.nutritionEstimated, true, v.label);
    assert.match(v.estimateNote, /Coca-Cola/);
    assert.equal(v.nutrition.sodium, undefined, `${v.label}: sodium is not published per cup size`);
  }
});

test("Whopper: Make it a combo with fries and a Coca-Cola by default", () => {
  const item = byName("Whopper");
  assert.equal(item.nutrition.calories, 710);
  const config = resolveComboMealConfig("bk", item, menu.items);
  const sides = resolveComboSideOptions("bk", item, menu.items);
  const drinks = resolveComboDrinkOptions("bk", item, menu.items);
  const side = sides.find(s => s.id === config.defaultSideId), drink = drinks.find(d => d.id === config.defaultDrinkId);
  assert.equal(side?.name, "French Fries");
  assert.equal(drink?.name, "Coca-Cola");
  assert.ok(sides.length >= 5 && drinks.length >= 20, "choices offered");
  assert.equal(drinks.find(d => d.name === "Mello Yello Zero")?.nutrition.calories, 0);
  const sideVariant = side.variants[0], drinkVariant = drink.variants[0];
  const total = calculateFullComboNutritionTotals({ isComboEligibleCategory: true, comboType: "combo-meal", selectedComboSide: side, selectedComboSideVariant: sideVariant, selectedComboDrink: drink, selectedComboDrinkVariant: drinkVariant });
  assert.equal(total.calories, sideVariant.nutrition.calories + drinkVariant.nutrition.calories);
});

test("Whopper: Mayo Easy / Extra use BK's own numbers and read back from the cart", () => {
  const item = byName("Whopper");
  const { ing, conf } = setup(item);
  const mayo = ing.find(i => i.label === "Mayo");
  assert.ok(hasEasyPortion(mayo));
  assert.deepEqual(portionOptions(mayo).map(o => o.label), ["None", "Easy", "Regular", "Extra"]);
  assert.equal(conf({}).nutrition.calories, 710);
  const at = c => conf({ [mayo.id]: c });
  assert.equal(at(0.5).nutrition.calories, 710 - 79);
  assert.equal(at(2).nutrition.calories, 710 + 78); // BK's Extra is 1.5x a Regular sauce
  assert.equal(at(0).nutrition.calories, 710 - 158);
  for (const [c, label] of [[0.5, "Mayo: Easy"], [2, "Mayo: Extra"]]) {
    const labels = getCustomizationLabels(at(c).customizations);
    assert.deepEqual(labels, [label]);
    assert.equal(getSelectedIngredientCountsFromCustomizations(ing, labels)[mayo.id], c);
  }
});

test("bundles: card total = default picks in the picker", () => {
  const bundles = menu.items.filter(i => i.bundle);
  assert.ok(bundles.length >= 10);
  for (const b of bundles) {
    const slots = resolveBundleSlots(b.bundle, menu.items);
    assert.equal(bundleTotal(slots, defaultBundleSelection(b.bundle.slots)).calories, b.nutrition.calories, b.name);
  }
});

test("click-through: every BK item, size and edit gives a real total and a cart label that reads back", () => {
  const problems = [];
  for (const item of menu.items.filter(i => !i.sourceOnly && !i.hidden && !i.bundle)) {
    for (const v of item.variants ?? [{ id: undefined, nutrition: item.nutrition }]) {
      const { ing, conf } = setup(item, v.id);
      const base = conf({}).nutrition.calories;
      if (Math.abs(base - v.nutrition.calories) > 10) problems.push(`${item.name} ${v.label ?? ""}: page ${base} vs card ${v.nutrition.calories}`);
      const tabs = ((v.id && item.customizationByVariantId?.[v.id]) || item.customization)?.ingredientCategories ?? [];
      const editable = ing.filter(g => tabs.some(t => t.ingredients.includes(g.id)));
      const labels = editable.map(g => g.label);
      labels.forEach((l, i) => labels.indexOf(l) !== i && problems.push(`${item.name}: two edits read "${l}"`));
      for (const g of editable) for (const c of hasEasyPortion(g) ? portionOptions(g).map(o => o.count) : [0, 1, ...(g.maxQuantity >= 2 ? [2] : [])].filter(c => c >= (g.minQuantity ?? 0))) {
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

test("BK patties can be taken off: None is the item minus the patty's exact calories", () => {
  const item = byName("Whopper");
  const { ing, conf } = setup(item);
  const patty = ing.find(i => i.label === "Whopper® Patty");
  assert.equal(patty.minQuantity, undefined);
  assert.ok(portionOptions(patty).some(o => o.count === 0), "None is offered");
  const tabs = [{ id: "t", label: "Toppings", selectionMode: "quantity", ingredients: ing }];
  const row = buildCustomizeGroups({ tabs, ingredientCounts: {}, baselineCounts: {}, item, addons: {}, sauceCounts: {}, baselineSauceCounts: {} })[0].rows.find(r => r.key === patty.id);
  assert.equal(row.control.min ?? 0, 0, "stepper goes down to 0");
  const pattyCalories = patty.nutrition?.calories ?? menu.ingredients.find(i => i.id === patty.id).nutrition.calories;
  assert.equal(conf({ [patty.id]: 0 }).nutrition.calories, 710 - pattyCalories);
  assert.equal(conf({ [patty.id]: 0 }).nutrition.calories, 440);
  assert.equal(conf({ [patty.id]: 2 }).nutrition.calories, 980);
  assert.equal(menu.ingredients.filter(i => i.minQuantity != null).length, 0, "no ingredient has a minimum");
});

test("King Jr. Meals: the toy is the 0-cal default and Soft Serve treats can be added, two cones = +400", () => {
  for (const name of ["Cheeseburger King Jr. Meal", "Hamburger King Jr. Meal", "4 Pc. Chicken Nuggets King Jr. Meal", "6 Pc. Chicken Nuggets King Jr. Meal"]) {
    const b = byName(name);
    const treat = b.bundle.slots.find(s => s.label === "Treat");
    assert.equal(treat?.kind, "addon", name);
    assert.equal(treat.max, undefined, `${name}: no one-pick limit`);
    const slots = resolveBundleSlots(b.bundle, menu.items);
    const base = defaultBundleSelection(b.bundle.slots);
    assert.equal(bundleTotal(slots, base).calories, b.nutrition.calories, name);
    const cone = stepCount(base, treat, "bk-soft-serve-cone", 1);
    assert.equal(bundleTotal(slots, cone).calories, b.nutrition.calories + 200, name);
    const twoCones = stepCount(cone, treat, "bk-soft-serve-cone", 1);
    assert.equal(bundleTotal(slots, twoCones).calories, b.nutrition.calories + 400, `${name}: two cones`);
  }
});

test("known gaps list Mello Yello Zero once, as Estimated", () => {
  const { knownGaps } = JSON.parse(readFileSync(new URL("./fixtures/first-launch/staged-preview.json", import.meta.url), "utf8")).restaurants.find((r) => r.entry.id === "bk");
  assert.deepEqual(knownGaps.filter(g => /Mello Yello Zero/.test(g.name)).map(g => g.reasons[0].slice(0, 10)), ["Estimated:"]);
});
