import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bundleTotal, defaultBundleSelection, resolveBundleSlots, roundCalories } from "../lib/bundles.ts";
import { getDefaultMenuItemNutrition } from "../lib/nutrition.ts";
import { getMetricValue } from "../lib/native/fullMenu.ts";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/first-launch/staged-preview.json", import.meta.url), "utf8"));
const tacoBell = fixture.restaurants.find((r) => r.entry?.id === "tacobell");
const items = tacoBell.menu.items;
const plain = (name) => name.replace(/[™®]/g, "");
const byName = (name) => items.find((item) => plain(item.name) === name && item.bundle);
const defaultTotal = (name) => {
  const item = byName(name);
  assert.ok(item, `${name} is a bundle in the staged fixture`);
  return bundleTotal(resolveBundleSlots(item.bundle, items), defaultBundleSelection(item.bundle.slots));
};

test("bundle defaults round once from exact calories", () => {
  assert.equal(defaultTotal("3 Crunchy Tacos Combo").calories, 500);
  assert.equal(defaultTotal("Supreme Luxe Box").calories, 1150);
  assert.equal(defaultTotal("Taco Party Pack").calories, 1990);
});

test("calorie rounding: under 5 is 0, to 50 nearest 5, above 50 nearest 10", () => {
  assert.deepEqual([4.9, 5, 12.4, 47.6, 50, 50.4, 54.9, 55, 507.3].map(roundCalories), [0, 5, 10, 50, 50, 50, 50, 60, 510]);
});

test("any pick without an exact value keeps the sum of shown values", () => {
  const menu = [{ id: "a", name: "A", nutrition: { calories: 170, protein: 1, carbs: 1, totalFat: 1 } }, { id: "b", name: "B", nutrition: { calories: 160, protein: 1, carbs: 1, totalFat: 1 } }];
  const bundle = { slots: [
    { id: "s1", label: "A", kind: "fixed", options: [{ itemId: "a", exactCalories: 166.4 }] },
    { id: "s2", label: "B", kind: "fixed", options: [{ itemId: "b" }] },
  ] };
  const total = bundleTotal(resolveBundleSlots(bundle, menu), defaultBundleSelection(bundle.slots));
  assert.equal(total.calories, 330);
  assert.equal(total.protein, 2);
});

test("a slot of item versions is titled by the item name", () => {
  const item = items.find((i) => JSON.stringify(i.bundle ?? "").includes("Chalupa Supreme - Chicken"));
  const labels = resolveBundleSlots(item.bundle, items).map((slot) => slot.label);
  assert.ok(labels.includes("Chalupa Supreme"));
  assert.ok(!labels.includes("Chalupa Supreme - Chicken"));
});

test("a bundle with nothing picked shows a dash and has no value for rankings", () => {
  const drinks = byName("Drinks Party Pack");
  assert.ok(Number.isNaN(getDefaultMenuItemNutrition(drinks).calories));
  assert.equal(getMetricValue(drinks, "calories"), undefined);
});
