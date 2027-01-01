import assert from "node:assert/strict";
import test from "node:test";
import { cardPortion, openedPortion, portionFactor, scaleNutrition } from "../lib/pizzaPortions.ts";
import { dropFlavor, fillFlavor, fillsWithOneTap, isBundleComplete } from "../lib/bundles.ts";
import { evaluateOrdering } from "../lib/ordering/evaluate.ts";
import { softLimits, withDoublePortions } from "../lib/ordering/builderInteractions.ts";
import { buildOrderingCartPayload } from "../lib/ordering/cart.ts";
import { buildChipotlePlan, chipotlePlanContexts, chipotleQuantities } from "../lib/restaurantBuilders/chipotle/orderingPlans.ts";
import { buildHighProteinBuildConfiguration, isChipotleEditablePresetBuildItem } from "../lib/restaurantBuilders/chipotle/highProtein.ts";
import { CHIPOTLE_GENERATED_RUNTIME_MENU as chipotle } from "../lib/restaurantBuilders/chipotle/generatedRuntimeAdapter.ts";
import { readyMadeRecipe, resolveReadyMadeBuild } from "../lib/restaurantImports/readyMadeBuilds.ts";
import { getImportedRestaurant } from "../lib/restaurantImports/catalog.ts";

const CORE = ["calories", "protein", "carbs", "totalFat"];

test("a pizza card's + adds the slice it shows, and slices reopen as slices", () => {
  const portion = cardPortion({ slices: 8 });
  assert.deepEqual(portion, { slices: 1, of: 8 });
  assert.equal(scaleNutrition({ calories: 3040, protein: 128, carbs: 288, totalFat: 152 }, portionFactor(portion)).calories, 380);
  assert.equal(cardPortion({}), undefined, "a pizza that isn't cut adds whole");
  const line = (quantity) => ({ quantity, selection: { type: "standard", portion } });
  assert.deepEqual(openedPortion(line(3)), { slices: 3, times: 1 });
  assert.deepEqual(openedPortion(line(9)), { slices: 1, times: 9 }, "more than a pizza keeps its count");
});

test("one tap fills a wing order, a second flavor splits it, and taking one out gives its wings back", () => {
  const slot = { id: "w", label: "Wings", kind: "mix", quantity: 10, options: ["a", "b", "c"].map((itemId) => ({ itemId })) };
  assert.ok(fillsWithOneTap(slot));
  assert.ok(!fillsWithOneTap({ ...slot, quantity: 2 }), "You Pick Two still picks two");
  let picks = fillFlavor({}, slot, "a");
  assert.deepEqual(picks.w, { a: 10 });
  assert.ok(isBundleComplete([slot], picks));
  picks = fillFlavor(picks, slot, "b");
  assert.deepEqual(picks.w, { a: 5, b: 5 });
  assert.deepEqual(fillFlavor(picks, slot, "c").w, { a: 4, b: 3, c: 3 });
  assert.deepEqual(dropFlavor(picks, slot, "a").w, { b: 10 });
  assert.deepEqual(dropFlavor({ w: { a: 10 } }, slot, "a").w, {});
  assert.deepEqual(fillFlavor({ w: { a: 7 } }, slot, "b").w, { a: 7, b: 3 }, "open wings go to the new flavor");
  assert.deepEqual(fillFlavor(picks, { ...slot, maxKinds: 2 }, "c"), picks, "up to 2 flavors holds");
  assert.deepEqual(fillFlavor({ w: { a: 10 } }, { ...slot, maxKinds: 1 }, "b").w, { b: 10 });
});

test("every Chipotle ready-made meal opens with all its food", () => {
  const meals = chipotle.items.filter((item) => isChipotleEditablePresetBuildItem(item, "chipotle"));
  assert.ok(meals.length >= 11);
  for (const meal of meals) {
    const configuration = buildHighProteinBuildConfiguration(meal, chipotle.ingredients);
    const contexts = chipotlePlanContexts(configuration.selectedEntree);
    const built = buildChipotlePlan(contexts.find((c) => c.count === configuration.selectedTacoCount) ?? contexts[0], chipotle.ingredients, chipotle.builderConfig);
    const quantities = chipotleQuantities(built, configuration);
    const { nutrition } = evaluateOrdering(built.plan, quantities);
    // Salads open on romaine instead of the supergreens mix: 10 calories.
    for (const key of CORE) assert.ok(Math.abs(nutrition[key] - meal.nutrition[key]) <= (key === "calories" ? 10 : 2), `${meal.name} ${key}: ${nutrition[key]} vs ${meal.nutrition[key]}`);
  }
});

test("every CAVA ready-made bowl and pita opens in the builder on its published numbers", () => {
  const { items } = getImportedRestaurant("cava").menu;
  const ready = items.filter((item) => !item.orderingPlan && ["Bowls", "Pitas"].includes(item.category));
  assert.ok(ready.length >= 16);
  for (const item of ready) {
    const build = resolveReadyMadeBuild("cava", item, items);
    assert.ok(build, `${item.name} has no place in the builder: ${readyMadeRecipe(item)}`);
    // The same plan the builder screen runs.
    const plan = softLimits(withDoublePortions(build.item.orderingPlan));
    const { nutrition, errors } = evaluateOrdering(plan, build.quantities);
    assert.deepEqual(errors, [], item.name);
    for (const key of CORE) assert.ok(Math.abs(nutrition[key] - item.nutrition[key]) < 1e-6, `${item.name} ${key}`);
    const payload = buildOrderingCartPayload(build.item, plan, build.quantities, 1);
    assert.equal(payload.itemId, item.id);
    assert.equal(Math.round(payload.macrosPerItem.calories), item.nutrition.calories);
    const feta = Object.keys(build.quantities).find((key) => /crumbled-feta-\d+$/.test(key));
    if (feta) assert.ok(Math.abs(nutrition.calories - evaluateOrdering(plan, { ...build.quantities, [feta]: 0 }).nutrition.calories - 35) < 1e-6, `${item.name} without feta`);
    assert.ok(evaluateOrdering(plan, {}).previewNutrition, `${item.name} cleared`);
  }
  assert.equal(resolveReadyMadeBuild("cava", items.find((item) => item.category === "Drinks"), items), undefined);
});
