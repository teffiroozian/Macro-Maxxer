import test from "node:test";
import assert from "node:assert/strict";
import { applyNutritionFilters, getProteinScore, rankMenuItems } from "../lib/native/fullMenu.ts";
import { getDefaultMenuItemNutrition } from "../lib/nutrition.ts";

const caloriesOnly = { id: "sauce", name: "Nacho Cheese Sauce", nutrition: { calories: 90 } };
const full = { id: "taco", name: "Taco", nutrition: { calories: 200, protein: 10, carbs: 20, totalFat: 8 } };

test("calories-only items have no protein score and show missing macros as NaN", () => {
  assert.equal(getProteinScore(caloriesOnly), undefined);
  assert.equal(getProteinScore(full), 5);
  const shown = getDefaultMenuItemNutrition(caloriesOnly, NaN);
  assert.equal(shown.calories, 90);
  assert.ok(Number.isNaN(shown.protein));
});

test("calories-only items sort last by score and fail a minimum-score filter", () => {
  assert.deepEqual(rankMenuItems([caloriesOnly, full], "score", "high").map((i) => i.id), ["taco", "sauce"]);
  assert.deepEqual(applyNutritionFilters([caloriesOnly, full], { scoreMin: 1 }).map((i) => i.id), ["taco"]);
});
