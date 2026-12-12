import test from "node:test";
import assert from "node:assert/strict";
import { formatCalorieNumber, roundCalories } from "../lib/calorieRounding.ts";
import { formatCoveredMacro } from "../lib/nutrition.ts";
import { bundleCalorieRange, bundleCalorieRangeText, bundlePickPrompt } from "../lib/bundles.ts";
import { formatDelta, formatMacro } from "../components/native/item/nativeItemModel.ts";
import catalog from "../lib/restaurantImports/published.json" with { type: "json" };

test("calories show as a label prints them; grams stay whole numbers", () => {
  assert.deepEqual([844, 1245, 133.33, 242, 47.6, 4.9, -6.5, -844].map(roundCalories), [840, 1250, 130, 240, 50, 0, -5, -840]);
  assert.equal(formatCalorieNumber(1245), "1,250");
  assert.equal(formatCalorieNumber(NaN), "—");
  assert.equal(formatCoveredMacro("calories", 844), "840");
  assert.equal(formatCoveredMacro("protein", 38.6), "39g");
  assert.equal(formatMacro("calories", 206.38), "210");
  assert.equal(formatDelta("calories", 6.5), "+5");
  assert.equal(formatDelta("calories", 2), "");
});

test("a bundle with no default picks shows the restaurant's range instead of 0", () => {
  const tacobell = catalog.restaurants.find((r) => r.entry.id === "tacobell");
  const pack = tacobell.menu.items.find((item) => item.name === "Drinks Party Pack");
  assert.equal(bundlePickPrompt(pack), "Pick 4 drinks");
  assert.deepEqual(bundleCalorieRange(pack), { min: 0, max: 1120 });
  assert.equal(bundleCalorieRangeText(pack), "0–1,120 cal");
});

test("MOD Regular salads use MOD's own consistent panels, and Small is never bigger than Regular", () => {
  const mod = catalog.restaurants.find((r) => r.entry.id === "mod");
  for (const [name, regular] of [["Caesar", 660], ["Garden", 170], ["Italian Chop", 470]]) {
    const salad = mod.menu.items.find((item) => item.name === name);
    const byLabel = Object.fromEntries(salad.variants.map((v) => [v.label, v.nutrition.calories]));
    assert.equal(byLabel.Regular, regular, name);
    assert.ok(byLabel.Small < byLabel.Regular && byLabel.Regular < byLabel["Large (Feeds 2)"], name);
  }
});
