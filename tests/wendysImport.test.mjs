import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolvePanelIngredients } from "../lib/itemDetails/ingredientResolution.ts";
import { resolveStandardItemConfiguration } from "../lib/cart/standardItemConfiguration.ts";
import { resolveComboSideOptions, resolveComboDrinkOptions, resolveComboMealConfig } from "../lib/comboMeals.ts";
import { calculateFullComboNutritionTotals } from "../lib/menuItemCard/totals.ts";
import { getSelectedIngredientCountsFromCustomizations } from "../lib/menuItemCard/ingredientCountCustomization.ts";
import { getCustomizationLabels } from "../lib/cart/customizationLabels.ts";
import { resolveBundleSlots, defaultBundleSelection, bundleTotal } from "../lib/bundles.ts";

const fx = JSON.parse(readFileSync(new URL("./fixtures/first-launch/staged-preview.json", import.meta.url)));
const menu = fx.restaurants.find(r => r.entry.id === "wendys").menu;
const byName = n => menu.items.find(i => i.name === n);
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};

test("Dave's Single: Wendy's numbers, Light = half and Extra = double of the ingredient", () => {
  const item = byName("Dave's Single®");
  const { ing, conf } = setup(item);
  const mayo = ing.find(i => i.label === "Mayonnaise");
  assert.equal(conf({}).nutrition.calories, 560);
  const light = conf({ [mayo.id]: 0.5 }).nutrition.calories, extra = conf({ [mayo.id]: 2 }).nutrition.calories, none = conf({ [mayo.id]: 0 }).nutrition.calories;
  assert.ok(Math.abs(560 - light - 29.2) < 1, `light ${light}`);
  assert.ok(Math.abs(extra - 560 - 58.4) < 1, `extra ${extra}`);
  assert.ok(Math.abs(560 - none - 58.4) < 1, `none ${none}`);
});

test("half portion reads Light at Wendy's and round-trips", () => {
  const item = byName("Dave's Single®");
  const { ing, conf } = setup(item);
  const mayo = ing.find(i => i.label === "Mayonnaise");
  const labels = getCustomizationLabels(conf({ [mayo.id]: 0.5 }).customizations);
  assert.deepEqual(labels, ["Mayonnaise: Light"]);
  assert.equal(getSelectedIngredientCountsFromCustomizations(ing, labels)[mayo.id], 0.5);
});

test("Cobb Salad: Ranch is in the 660; another dressing swaps it", () => {
  const item = byName("Cobb Salad");
  const { ing, conf } = setup(item);
  const ranch = ing.find(i => i.label === "Ranch Dressing"), caesar = ing.find(i => i.label === "Caesar Dressing");
  assert.equal(ranch.defaultCount, 1);
  assert.equal(conf({}).nutrition.calories, 660);
  const swapped = conf({ [ranch.id]: 0, [caesar.id]: 1 }).nutrition.calories;
  assert.ok(Math.abs(swapped - (660 - 248 + 242.5)) < 1, `swapped ${swapped}`);
});

test("Make it a combo: small fries and a small Coca-Cola by default", () => {
  for (const [name, entree] of [["Dave's Single®", 560], ["Baconator®", 890], ["Sausage, Egg & Cheese Biscuit", 590]]) {
    const item = byName(name);
    const config = resolveComboMealConfig("wendys", item, menu.items);
    const sides = resolveComboSideOptions("wendys", item, menu.items);
    const drinks = resolveComboDrinkOptions("wendys", item, menu.items);
    const side = sides.find(s => s.id === config.defaultSideId), drink = drinks.find(d => d.id === config.defaultDrinkId);
    assert.ok(side && drink, `${name}: defaults resolve`);
    assert.ok(sides.length >= 4 && drinks.length >= 10, `${name}: choices offered`);
    const sideVariant = side.variants?.[0], drinkVariant = drink.variants?.[0];
    const total = calculateFullComboNutritionTotals({ isComboEligibleCategory: true, comboType: "combo-meal", selectedComboSide: side, selectedComboSideVariant: sideVariant, selectedComboDrink: drink, selectedComboDrinkVariant: drinkVariant });
    assert.equal(item.nutrition.calories, entree);
    assert.ok(total.calories > 0, `${name}: combo adds the side and drink`);
  }
});

test("bundles: card total = default picks in the picker", () => {
  const bundles = menu.items.filter(i => i.bundle);
  assert.equal(bundles.length, 14);
  for (const b of bundles) {
    const slots = resolveBundleSlots(b.bundle, menu.items);
    assert.equal(bundleTotal(slots, defaultBundleSelection(b.bundle.slots)).calories, b.nutrition.calories, b.name);
  }
});

test("add-ons Wendy's offers as Light/Regular/Extra keep all three (Extra = double)", async () => {
  const { portionOptions } = await import("../components/native/item/nativeItemModel.ts");
  const item = byName("Baconator®");
  const { ing, conf } = setup(item);
  const mustard = ing.find(i => i.label === "Mustard" && i.defaultCount === 0);
  assert.ok(mustard, "mustard is an add-on");
  assert.deepEqual(portionOptions(mustard).map(o => o.label), ["None", "Light", "Regular", "Extra"]);
  const base = conf({}).nutrition.calories, one = conf({ [mustard.id]: 1 }).nutrition.calories, two = conf({ [mustard.id]: 2 }).nutrition.calories;
  assert.ok(two - base >= one - base, `extra ${two - base} vs regular ${one - base}`);
  const labels = getCustomizationLabels(conf({ [mustard.id]: 2 }).customizations);
  assert.equal(getSelectedIngredientCountsFromCustomizations(ing, labels)[mustard.id], 2);
});

test("click-through: every Wendy's item, size and edit gives a real total and a cart label that reads back", async () => {
  const { portionOptions, hasEasyPortion } = await import("../components/native/item/nativeItemModel.ts");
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
      for (const g of editable) for (const c of hasEasyPortion(g) ? portionOptions(g).map(o => o.count) : [0, 1, ...(g.maxQuantity >= 2 ? [2] : [])]) {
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

test("Jr. Cheeseburger Deluxe uses Wendy's full-recipe 330, not the stale 270; no mayo is Wendy's 280", () => {
  const item = byName("Jr. Cheeseburger Deluxe");
  const { ing, conf } = setup(item);
  assert.equal(conf({}).nutrition.calories, 330);
  const mayo = ing.find(i => i.label === "Mayonnaise");
  assert.ok(Math.abs(conf({ [mayo.id]: 0 }).nutrition.calories - 280) <= 5);
});

test("a doubled Light/Regular/Extra pick reads Extra in the cart", () => {
  assert.deepEqual(menu.categoryOrder.slice(0, 3), ["Hamburgers", "Chicken & Nuggets", "Tenders"]);
  const item = byName("Baconator®");
  const { ing, conf } = setup(item);
  const mustard = ing.find(i => i.label === "Mustard");
  const labels = getCustomizationLabels(conf({ [mustard.id]: 2 }).customizations);
  assert.deepEqual(labels, ["Mustard: Extra"]);
  assert.equal(getSelectedIngredientCountsFromCustomizations(ing, labels)[mustard.id], 2);
});
