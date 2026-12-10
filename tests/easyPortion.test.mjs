import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateIngredientCountTotals } from "../lib/menuItemCard/totals.ts";
import { hasEasyPortion, ingredientAmountMacros, portionOptions } from "../components/native/item/nativeItemModel.ts";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/first-launch/staged-preview.json", import.meta.url), "utf8"));

function findCrunchyTacoBeef() {
  const stack = [fixture];
  while (stack.length) {
    const node = stack.pop();
    if (Array.isArray(node)) stack.push(...node);
    else if (node && typeof node === "object") {
      if (node.id === "tacobell-crunchy-taco--seasoned-beef" && node.nutritionDeltaByCount) return node;
      stack.push(...Object.values(node));
    }
  }
}

const asPanel = (raw) => ({ id: raw.id, label: raw.name, defaultCount: 1, maxQuantity: raw.maxQuantity, nutrition: raw.nutrition, nutritionDeltaByCount: raw.nutritionDeltaByCount });

test("Crunchy Taco with Easy Seasoned Beef totals 35 calories less than regular", (t) => {
  const raw = findCrunchyTacoBeef();
  assert.ok(raw, "Crunchy Taco Seasoned Beef is in the staged fixture");
  if (!raw.nutritionDeltaByCount?.["0.5"]) return t.skip("fixture has no Easy (0.5) data for Seasoned Beef yet");
  const beef = asPanel(raw);
  const regular = calculateIngredientCountTotals({ [beef.id]: 1 }, [beef]);
  const easy = calculateIngredientCountTotals({ [beef.id]: 0.5 }, [beef]);
  assert.equal(regular.calories - easy.calories, 35);
});

const listed = { id: "beef", label: "Beef", defaultCount: 1, maxQuantity: 2, nutrition: { calories: 70, protein: 5, carbs: 3, totalFat: 4 },
  nutritionDeltaByCount: { 0: { calories: -70, protein: -5, carbs: -3, totalFat: -4 }, 0.5: { calories: -35, protein: -2.4, carbs: -1.5, totalFat: -2 }, 2: { calories: 70, protein: 5, carbs: 3, totalFat: 4 } } };
const unlisted = { ...listed, id: "cheese", label: "Cheese", nutritionDeltaByCount: { 0: listed.nutritionDeltaByCount[0] } };

test("Easy uses the listed 0.5 delta and never scales nutrition by half", () => {
  assert.equal(calculateIngredientCountTotals({ beef: 0.5 }, [listed]).calories, -35);
  assert.equal(calculateIngredientCountTotals({ cheese: 0.5 }, [unlisted]).calories, 0);
  assert.equal(ingredientAmountMacros(listed, 0.5).calories, 35);
  assert.ok(Number.isNaN(ingredientAmountMacros(unlisted, 0.5).calories));
});

test("Easy chip shows only with a 0.5 key, in None, Easy, Regular, Extra order", () => {
  assert.equal(hasEasyPortion(listed), true);
  assert.equal(hasEasyPortion(unlisted), false);
  assert.deepEqual(portionOptions(listed).map((o) => o.label), ["None", "Easy", "Regular", "Extra"]);
  // An add-on keeps Extra when the restaurant allows a double (Tef, 2026-12-04); a single-max add-on stops at Regular.
  assert.deepEqual(portionOptions({ ...listed, defaultCount: 0 }).map((o) => o.label), ["None", "Easy", "Regular", "Extra"]);
  assert.deepEqual(portionOptions({ ...listed, defaultCount: 0, maxQuantity: 1 }).map((o) => o.label), ["None", "Easy", "Regular"]);
});
