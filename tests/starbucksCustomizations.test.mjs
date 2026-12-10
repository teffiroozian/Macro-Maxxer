import assert from "node:assert/strict";
import test from "node:test";

import { resolvePanelIngredientTabs } from "../lib/itemDetails/ingredientResolution.ts";
import { calculateIngredientCountTotals } from "../lib/menuItemCard/totals.ts";
import { STARBUCKS_GENERATED_RUNTIME_MENU as menu } from "../lib/restaurantBuilders/starbucks/generatedRuntimeAdapter.ts";

const item = (id) => menu.items.find((candidate) => candidate.id === id);
const grande = (drink) => drink.variants.find((variant) => variant.label === "Grande");
const tabsFor = (drink, variant) =>
  resolvePanelIngredientTabs(drink, menu.ingredients, undefined, menu.items, drink.variants, variant.id, menu.customizationRules);
const allIngredients = (tabs) => tabs.flatMap((tab) => tab.ingredients);

test("Starbucks Grande Caffè Mocha opens with its recipe counts", () => {
  const mocha = item("starbucks-408-hot");
  const tabs = tabsFor(mocha, grande(mocha));
  const byId = new Map(allIngredients(tabs).map((ingredient) => [ingredient.id, ingredient]));
  assert.equal(byId.get("starbucks-mocha-sauce").defaultCount, 4);
  assert.equal(byId.get("starbucks-espresso-shot").defaultCount, 2);
  assert.equal(byId.get("starbucks-whip-hot-grande").defaultCount, 1);
  const milk = tabs.find((tab) => tab.label === "Milk");
  assert.equal(milk.selectionMode, "single");
  assert.deepEqual(milk.ingredients.filter((i) => i.defaultCount > 0).map((i) => i.label), ["2% Milk"]);
  assert.equal(mocha.estimate.whenEdited, true);
});

test("Starbucks edits use Canada's published numbers", () => {
  const mocha = item("starbucks-408-hot");
  const variant = grande(mocha);
  const ingredients = allIngredients(tabsFor(mocha, variant));
  const milk = `starbucks-milk-${variant.id}`;
  // No whip: 70 cal (Canada Grande hot whipped cream). Canada's own Grande 2% No Whip mocha is 290; 360 - 70 = 290.
  assert.equal(calculateIngredientCountTotals({ "starbucks-whip-hot-grande": 0 }, ingredients).calories, -70);
  // Two more mocha pumps: 2 x 35.
  assert.equal(calculateIngredientCountTotals({ "starbucks-mocha-sauce": 6 }, ingredients).calories, 70);
  // Whole instead of 2%: Canada Grande Mocha with whip, Whole 400 vs 2% 360.
  assert.equal(calculateIngredientCountTotals({ [`${milk}-63`]: 0, [`${milk}-67`]: 1 }, ingredients).calories, 40);
});

test("Starbucks only offers parts with a published number", () => {
  const names = new Set(menu.ingredients.map((ingredient) => ingredient.name));
  for (const missing of ["Pecan Syrup", "Classic Syrup", "White Chocolate Mocha Sauce", "Vanilla Sweet Cream Cold Foam", "Oatmilk", "Almondmilk"]) {
    assert.equal(names.has(missing), false, missing);
  }
  assert.ok(menu.ingredients.every((ingredient) => !/ice/i.test(ingredient.name)));
});

test("Starbucks cold foams and sweet cream come from US panels by size", () => {
  const drink = item("starbucks-2122795-iced"); // Salted Caramel Cream Cold Brew
  const variant = grande(drink);
  const ingredients = allIngredients(tabsFor(drink, variant));
  const foam = ingredients.find((ingredient) => ingredient.id === "starbucks-us-2123557-grande");
  assert.equal(foam.defaultCount, 1);
  // 240 Grande - 5 Cold Brew - 2 vanilla pumps x 20 = 195.
  assert.equal(calculateIngredientCountTotals({ "starbucks-us-2123557-grande": 0 }, ingredients).calories, -195);
  const coldBrew = item("starbucks-2121255-iced");
  const options = allIngredients(tabsFor(coldBrew, grande(coldBrew))).map((ingredient) => ingredient.label);
  assert.ok(options.includes("Vanilla Sweet Cream"));
  assert.ok(options.includes("Vanilla Protein Cold Foam"));
});
