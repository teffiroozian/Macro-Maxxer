import test from "node:test";
import assert from "node:assert/strict";
import { findSameCartItemIndex, withoutAdded } from "../lib/cart/sameItem.ts";

const item = (id, extra = {}) => ({
  id, restaurantId: "r", itemId: "wrap", name: "Cool Wrap", image: "", quantity: 1,
  macrosPerItem: { calories: 660, protein: 43, carbs: 32, totalFat: 45 },
  nutritionPerItem: { calories: 660, protein: 43, carbs: 32, totalFat: 45 },
  selection: { type: "standard" }, ...extra,
});

test("the same item added another way matches the row already in the order", () => {
  const order = [item("a")];
  assert.equal(findSameCartItemIndex(order, item("b", { variantId: "v1", selection: { type: "standard", variantId: "v1", optionSelections: [] } })), 0);
  const other = item("c", { nutritionPerItem: { calories: 330, protein: 21, carbs: 16, totalFat: 22 }, macrosPerItem: { calories: 330, protein: 21, carbs: 16, totalFat: 22 } });
  assert.equal(findSameCartItemIndex(order, other), -1);
});

test("undo takes a merged add back out by quantity", () => {
  assert.deepEqual(withoutAdded([item("a", { quantity: 3 })], [item("b")]).map((entry) => entry.quantity), [2]);
  assert.deepEqual(withoutAdded([item("a")], [item("b")]), []);
});
