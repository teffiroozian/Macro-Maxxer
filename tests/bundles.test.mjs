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

test("group slot: one pick fills all units, never a mix", () => {
  const menu2 = [...menu, { id: "soft", name: "Soft Taco", nutrition: n(180, 9, 18, 8) }];
  const pack2 = { slots: [{ id: "tacos", label: "Tacos", kind: "group", quantity: 12, options: [{ itemId: "taco" }, { itemId: "soft" }], defaultItemIds: ["taco"] }] };
  const slots = resolveBundleSlots(pack2, menu2);
  let sel = defaultBundleSelection(pack2.slots);
  assert.deepEqual(sel.tacos, { taco: 12 });
  assert.equal(isBundleComplete(pack2.slots, sel), true);
  sel = setChoice(sel, "tacos", "soft", 12);
  assert.deepEqual(sel.tacos, { soft: 12 });
  assert.equal(bundleTotal(slots, sel).calories, 2160);
  assert.deepEqual(stepCount(sel, pack2.slots[0], "taco", 1), sel);
});

test("versions of one item resolve to separate entries keyed itemId::variantId", () => {
  const chalupa = { id: "chalupa", name: "Chalupa Supreme", nutrition: n(330, 16, 30, 16), variants: [
    { id: "chicken", label: "Chicken", nutrition: n(330, 16, 30, 16), categories: [] },
    { id: "steak", label: "Steak", nutrition: n(330, 15, 30, 17), categories: [] },
    { id: "beef", label: "Beef", nutrition: n(350, 14, 31, 19), categories: [] },
  ] };
  const box = { slots: [{ id: "c", label: "Chalupa", kind: "choice", options: [{ itemId: "chalupa", variantIds: ["chicken", "steak", "beef"] }], defaultItemIds: ["chalupa"] }] };
  const slots = resolveBundleSlots(box, [chalupa]);
  assert.deepEqual(slots[0].resolved.map((o) => o.id), ["chalupa::chicken", "chalupa::steak", "chalupa::beef"]);
  assert.deepEqual(defaultBundleSelection(box.slots).c, { "chalupa::chicken": 1 });
  const sel = setChoice(defaultBundleSelection(box.slots), "c", "chalupa::beef");
  assert.equal(bundleTotal(slots, sel).calories, 350);
});
