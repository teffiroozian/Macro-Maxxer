import test from "node:test";
import assert from "node:assert/strict";
import { bundleRemaining, bundleTotal, defaultBundleSelection, hasBundleDefaults, isBundleComplete, isDefaultSelection, resolveBundleSlots, setChoice, stepCount } from "../lib/bundles.ts";

const n = (calories, protein, carbs, totalFat) => ({ calories, protein, carbs, totalFat });
const menu = [
  { id: "taco", name: "Taco", nutrition: n(170, 8, 13, 9) },
  { id: "pepsi", name: "Pepsi", nutrition: n(250, 0, 69, 0) },
  { id: "diet", name: "Diet Pepsi", nutrition: n(0, 0, 0, 0) },
  { id: "hot", name: "Hot Sauce", nutrition: n(0, 0, 0, 0) },
];
const pack = { slots: [
  { id: "tacos", label: "Tacos", kind: "fixed", quantity: 12, options: [{ itemId: "taco" }] },
  { id: "drinks", label: "Drinks", kind: "mix", quantity: 2, options: [{ itemId: "pepsi" }, { itemId: "diet" }] },
  { id: "sauce", label: "Add-ons", kind: "addon", options: [{ itemId: "hot" }] },
] };

test("fixed slot is always in the total; no-default mix starts empty", () => {
  const slots = resolveBundleSlots(pack, menu);
  const sel = defaultBundleSelection(pack.slots);
  assert.equal(hasBundleDefaults(pack.slots), false);
  assert.equal(isBundleComplete(pack.slots, sel), false);
  assert.equal(bundleRemaining(pack.slots, sel), 2);
  assert.deepEqual(sel.sauce, {});
  assert.equal(bundleTotal(slots, sel).calories, 2040);
});

test("mix stepper stops at the slot quantity", () => {
  let sel = defaultBundleSelection(pack.slots);
  const mix = pack.slots[1];
  sel = stepCount(sel, mix, "pepsi", 1); sel = stepCount(sel, mix, "pepsi", 1); sel = stepCount(sel, mix, "diet", 1);
  assert.deepEqual(sel.drinks, { pepsi: 2 });
  assert.equal(isBundleComplete(pack.slots, sel), true);
  assert.equal(bundleTotal(resolveBundleSlots(pack, menu), sel).calories, 2540);
});

test("choice defaults pre-select and reset detection", () => {
  const kit = { slots: [{ id: "d", label: "Drink", kind: "choice", options: [{ itemId: "pepsi" }, { itemId: "diet" }], defaultItemIds: ["pepsi"] }] };
  const sel = defaultBundleSelection(kit.slots);
  assert.equal(hasBundleDefaults(kit.slots), true);
  assert.equal(isDefaultSelection(kit.slots, sel), true);
  assert.equal(isDefaultSelection(kit.slots, setChoice(sel, "d", "diet")), false);
});
