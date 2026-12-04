import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolvePanelIngredients } from "../lib/itemDetails/ingredientResolution.ts";
import { resolveStandardItemConfiguration } from "../lib/cart/standardItemConfiguration.ts";
import { resolveComboSideOptions, resolveComboBundleOptions, isComboMealSelectionComplete, resolveComboMealConfig } from "../lib/comboMeals.ts";
import { calculateFullComboNutritionTotals } from "../lib/menuItemCard/totals.ts";
import { getSelectedIngredientCountsFromCustomizations, formatIngredientCountCustomizationLabel } from "../lib/menuItemCard/ingredientCountCustomization.ts";
import { getCustomizationLabels } from "../lib/cart/customizationLabels.ts";
const fx = JSON.parse(readFileSync(new URL("./fixtures/first-launch/staged-preview.json", import.meta.url)));
const menu = fx.restaurants.find(r => r.entry.id === "tacobell").menu;
const byName = n => menu.items.find(i => i.name === n);
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
test("protein per version: Taco Bell's own Easy/Extra numbers", () => {
  const want = { "Chalupa Supreme": { beef: [350, 315, 420, 280], chicken: [330, 305, 375, 285], steak: [340, 305, 390, 280] },
    "Burrito Supreme®": { beef: [390, 355, 460, 320], chicken: [370, 345, 415, 325], steak: [380, 345, 430, 320] } };
  for (const [name, vs] of Object.entries(want)) {
    const item = byName(name);
    for (const [v, [reg, easy, extra, none]] of Object.entries(vs)) {
      const vid = item.variants.find(x => x.label.toLowerCase() === v).id;
      const { ing, conf } = setup(item, vid);
      const prot = ing.filter(i => i.tabLabel === "Protein");
      const included = ing.filter(i => i.defaultCount >= 1).map(i => i.label);
      assert.equal(prot.length, 1, `${name} ${v}: one protein`);
      assert.ok(!included.some(l => /beef|chicken|steak/i.test(l) && l !== prot[0].label), `${name} ${v}: other filling not included (${included})`);
      const id = prot[0].id;
      const got = [conf({}).nutrition.calories, conf({ [id]: 0.5 }).nutrition.calories, conf({ [id]: 2 }).nutrition.calories, conf({ [id]: 0 }).nutrition.calories];
      assert.deepEqual(got, [reg, easy, extra, none]);
    }
  }
});
test("Easy label round-trips", () => {
  const item = byName("Crunchwrap Supreme®");
  const { ing, conf } = setup(item, item.defaultVariantId);
  const lettuce = ing.find(i => /lettuce/i.test(i.label));
  const c = conf({ [lettuce.id]: 0.5 });
  const labels = getCustomizationLabels(c.customizations);
  assert.deepEqual(labels, ["Lettuce: Easy"]);
  assert.equal(formatIngredientCountCustomizationLabel("Lettuce", 0.5), "Lettuce: Easy");
  assert.equal(getSelectedIngredientCountsFromCustomizations(ing, labels)[lettuce.id], 0.5);
});
test("Make it a combo: swaps, defaults and totals", () => {
  for (const name of ["Chicken Quesadilla", "Crunchwrap Supreme®", "Cantina Chicken Rolled Quesadilla", "Cantina Chicken Burrito", "Mexican Pizza", "Grande Toasted Breakfast Burrito Sausage", "Breakfast Quesadilla Sausage", "Breakfast Crunchwrap Bacon"]) {
    const item = byName(name), vid = item.defaultVariantId;
    const config = resolveComboMealConfig("tacobell", item, menu.items, vid);
    const sides = resolveComboSideOptions("tacobell", item, menu.items, vid);
    const bundles = resolveComboBundleOptions("tacobell", item, menu.items, vid);
    const side = sides.find(s => s.id === config.defaultSideId);
    const bundle = bundles.find(b => b.id === config.defaultBundleId);
    assert.ok(side, `${name}: default side resolves`);
    assert.ok(sides.length >= 2, `${name}: swaps offered`);
    const sideVariant = side.variants?.find(v => v.id === config.sideGroup.options.find(o => o.itemId === side.id).fixedVariantId);
    const total = calculateFullComboNutritionTotals({ isComboEligibleCategory: true, comboType: "combo-meal", selectedComboSide: side, selectedComboSideVariant: sideVariant, selectedComboBundle: bundle });
    const entree = (item.variants?.find(v => v.id === vid) ?? item).nutrition.calories;
    const complete = isComboMealSelectionComplete({ config, comboType: "combo-meal", selectedSideId: side.id, selectedSideVariantId: sideVariant?.id, selectedBundleId: bundle?.id });
    assert.ok(complete);
  }
});
