import assert from "node:assert/strict";
import { test } from "node:test";

import { CHIPOTLE_GENERATED_RUNTIME_MENU } from "../lib/restaurantBuilders/chipotle/generatedRuntimeAdapter.ts";
import { buildChipotleIngredientMenuItems } from "../lib/restaurantBuilders/chipotle/ingredientMenuItems.ts";
import {
  getProteinMultiplier,
  normalizeIngredientCategory,
  resolveIncludedIngredientIds,
} from "../lib/restaurantBuilders/chipotle/index.ts";
import { resolvePrimaryCategory } from "../lib/ingredientTabs.ts";
import { evaluateOrdering, validateOrderingPlan } from "../lib/ordering/evaluate.ts";
import {
  builderSelectionChanges,
  presentOrderingGroups,
  softLimits,
  splitDoubleChanges,
  withDoublePortions,
} from "../lib/ordering/builderInteractions.ts";
import {
  BUILD_ENTREES,
  buildChipotlePlan,
  chipotleCartItem,
  chipotleConfiguration,
  chipotlePlanContexts,
  chipotleQuantities,
} from "../lib/restaurantBuilders/chipotle/orderingPlans.ts";

const { ingredients, builderConfig: config } = CHIPOTLE_GENERATED_RUNTIME_MENU;
const KEYS = ["calories", "protein", "carbs", "totalFat"];
const categoryOf = (item) => normalizeIngredientCategory(resolvePrimaryCategory(item.categories));
const nutritionOf = (item) => (item.defaultVariantId ? item.variants?.find((v) => v.id === item.defaultVariantId)?.nutrition : undefined) ?? item.nutrition;

// The totals the retired Chipotle-only builder (useChipotleBuild) gave for a
// saved build, line for line, before any rounding.
function previousTotals(configuration) {
  const entree = configuration.selectedEntree;
  const kidsMeal = configuration.selectedKidsMeal;
  const count = configuration.selectedTacoCount;
  const shell = configuration.selectedTacoShell;
  const shellIds = config.chipotle?.tacoShellIngredientIds ?? [];
  const portionMultiplier = config.entreeOptions?.[entree]?.portionMultiplier ?? 1;
  const included = resolveIncludedIngredientIds({ selectedEntree: entree, selectedKidsMeal: kidsMeal, selectedTacoShell: shell, selectedTacoCount: count, builderConfig: config });
  const chosen = Object.keys(configuration.selectedIngredientItems);
  const menuOptions = { restaurantId: "chipotle", ingredients, selectedEntree: entree, selectedTacoCount: count, selectedKidsMeal: kidsMeal, selectedIncludedIngredientIds: included, tacoShellIngredientIds: shellIds, builderConfig: config };
  const categories = new Map(buildChipotleIngredientMenuItems({ ...menuOptions, getIngredientPortionMultiplier: () => 1, getSelectedIngredientPortionMultiplier: () => 1 }).map((item) => [item.id, categoryOf(item)]));
  const removed = included.filter((id) => !chosen.includes(id));
  const picks = chosen.filter((id) => !included.includes(id));
  const selectedIds = included.filter((id) => categories.has(id) && !removed.includes(id));
  for (const id of picks) if (categories.has(id) && !selectedIds.includes(id)) selectedIds.push(id);
  const selected = new Set(selectedIds);
  const idsIn = (category) => selectedIds.filter((id) => categories.get(id) === category);
  const split = (mode) => (mode === "light" ? 0.5 : mode === "extra" ? 2 : 1);
  const items = buildChipotleIngredientMenuItems({
    ...menuOptions,
    getIngredientPortionMultiplier: (id) => (!id || entree !== "tacos" ? portionMultiplier : portionMultiplier * (shellIds.includes(id) ? 1 : count / 3)),
    getSelectedIngredientPortionMultiplier: (id, category) => {
      if (!selected.has(id)) return 1;
      if (category === "proteins") return getProteinMultiplier(configuration.proteinPortionMode, idsIn("proteins").length);
      if ((category === "rice" || category === "beans") && idsIn(category).length >= 2) return 0.5;
      if (category === "rice" || category === "beans" || category === "toppings") return split(configuration.splitPortionModeById[id]);
      return 1;
    },
  });
  const byId = new Map(items.map((item) => [item.id, item]));
  const sum = Object.fromEntries(KEYS.map((key) => [key, 0]));
  for (const id of selectedIds) for (const key of KEYS) sum[key] += (nutritionOf(byId.get(id))[key] ?? 0) * portionMultiplier;
  return sum;
}

function random(seed) {
  let value = seed;
  return () => ((value = (value * 1103515245 + 12345) % 2147483648) / 2147483648);
}

// Random builds made the way the screen makes them: taps on rows, portion
// choices and the Regular/Double switch.
function randomBuild(plan, next) {
  let quantities = {};
  const present = () => presentOrderingGroups(evaluateOrdering(plan, quantities).groups);
  for (let step = 0; step < 14; step += 1) {
    const groups = present();
    const group = groups[Math.floor(next() * groups.length)];
    const entry = group.options[Math.floor(next() * group.options.length)];
    if ((entry.option.min ?? 0) > 0) continue;
    // A required one-pick group is a radio: tapping the pick keeps it.
    if (entry.quantity > 0 && group.group.min > 0 && group.group.max === 1 && !group.splitSelection) continue;
    quantities = { ...quantities, ...builderSelectionChanges(groups, entry.path, !(entry.quantity > 0)) };
    quantities = evaluateOrdering(plan, quantities).quantities;
  }
  for (const group of present()) {
    const picked = group.options.filter((entry) => entry.quantity > 0);
    if (group.splitSelection && picked.length === 1 && group.splitSelection.fullGroup.max === 2 && next() < 0.4) {
      quantities = { ...quantities, ...splitDoubleChanges(group, picked[0].path, true) };
    }
    for (const entry of picked) {
      const serving = entry.instances[0]?.children.find((child) => child.group.id === "serving");
      if (!serving) continue;
      const choice = serving.options[Math.floor(next() * serving.options.length)];
      quantities = { ...quantities, ...Object.fromEntries(serving.options.map((option) => [option.path, Number(option === choice)])) };
    }
  }
  return evaluateOrdering(plan, quantities).quantities;
}

const contexts = BUILD_ENTREES.flatMap(chipotlePlanContexts);

test("every Chipotle build plan is a valid shared ordering plan", () => {
  for (const context of contexts) {
    const { plan } = buildChipotlePlan(context, ingredients, config);
    assert.deepEqual(validateOrderingPlan(plan), [], plan.id);
    assert.deepEqual(validateOrderingPlan(withDoublePortions(plan)), [], plan.id);
  }
});

test("shared engine totals equal the previous Chipotle builder for 2,000 random builds", () => {
  const next = random(20261212);
  let checked = 0;
  for (const context of contexts) {
    const chipotlePlan = buildChipotlePlan(context, ingredients, config);
    const plan = withDoublePortions(chipotlePlan.plan);
    const doubled = { ...chipotlePlan, plan };
    for (let run = 0; run < 250; run += 1) {
      const quantities = randomBuild(plan, next);
      const result = evaluateOrdering(plan, quantities);
      assert.ok(result.nutrition, `${plan.id}: ${result.errors.join(" ")}`);
      const configuration = chipotleConfiguration(doubled, quantities);
      const before = previousTotals(configuration);
      for (const key of KEYS) assert.ok(Math.abs(result.nutrition[key] - before[key]) < 0.01, `${plan.id} ${key}: ${result.nutrition[key]} vs ${before[key]} ${JSON.stringify(configuration)}`);
      // Editing it again opens the same picks and portions.
      assert.deepEqual(
        Object.entries(chipotleQuantities(doubled, configuration)).filter(([, value]) => value > 0).sort(),
        Object.entries(quantities).filter(([, value]) => value > 0).sort(),
        plan.id,
      );
      checked += 1;
    }
  }
  assert.ok(checked >= 2000);
});

test("cart items keep Chipotle's saved build format, name and rounding", () => {
  const context = chipotlePlanContexts("bowl")[0];
  const chipotlePlan = buildChipotlePlan(context, ingredients, config);
  const plan = withDoublePortions(chipotlePlan.plan);
  const doubled = { ...chipotlePlan, plan };
  const groups = presentOrderingGroups(evaluateOrdering(plan, {}).groups);
  const protein = groups.find((group) => group.group.id === "proteins");
  const chicken = protein.options.find((entry) => entry.option.label === "Chicken");
  let quantities = builderSelectionChanges(groups, chicken.path, true);
  quantities = { ...quantities, ...splitDoubleChanges(presentOrderingGroups(evaluateOrdering(plan, quantities).groups).find((group) => group.group.id === "proteins"), chicken.path, true) };
  const item = chipotleCartItem({ chipotlePlan: doubled, quantities, quantity: 1, config });
  assert.equal(item.name, "Chicken Bowl");
  assert.equal(item.selection.type, "build-your-own");
  assert.equal(item.selection.buildConfiguration.options.proteinPortionMode, "double");
  assert.equal(item.macrosPerItem.calories, Math.round(previousTotals(chipotleConfiguration(doubled, quantities)).calories));
});

test("soft limits keep the protein as one flat list (no full vs two halves picker)", () => {
  for (const entree of ["bowl", "burrito"]) {
    const chipotlePlan = buildChipotlePlan(chipotlePlanContexts(entree)[0], ingredients, config);
    const plan = softLimits(withDoublePortions(chipotlePlan.plan));
    const protein = presentOrderingGroups(evaluateOrdering(plan, {}).groups).find((group) => group.group.id === "proteins");
    assert.ok(protein.splitSelection, entree);
    assert.ok(protein.options.some((entry) => entry.option.label === "Chicken"), entree);
  }
});
