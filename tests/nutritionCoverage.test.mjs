import test from "node:test";
import assert from "node:assert/strict";
import { describeNutritionCoverage, formatCoveredMacro, sumNutritionWithCoverage } from "../lib/nutrition.ts";

test("partial totals keep the known minimum and never fill missing macros with 0", () => {
  const result = sumNutritionWithCoverage([
    { key: "a", label: "Sandwich", nutrition: { calories: 440, protein: 28, carbs: 40, totalFat: 18 } },
    { key: "b", label: "Lemonade", nutrition: { calories: 220, carbs: 58 }, quantity: 1 },
  ]);
  assert.equal(formatCoveredMacro("calories", result.totals.calories, result.coverage.calories), "660");
  assert.equal(formatCoveredMacro("protein", result.totals.protein, result.coverage.protein), "28g+");
  assert.equal(formatCoveredMacro("carbs", result.totals.carbs, result.coverage.carbs), "98g");
  assert.equal(result.isComplete, false);
  assert.equal(describeNutritionCoverage(result), "Lemonade only lists calories & carbs");
});

test("a macro no item lists shows a dash", () => {
  const result = sumNutritionWithCoverage([
    { key: "a", label: "A", nutrition: { calories: 100 } },
    { key: "b", label: "B", nutrition: { calories: 50, protein: NaN } },
  ]);
  assert.equal(formatCoveredMacro("protein", result.totals.protein, result.coverage.protein), "—");
  assert.equal(result.caloriesComplete, true);
});
