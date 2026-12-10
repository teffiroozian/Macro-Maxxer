import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  cartItemPortion, countToppings, estimateFor, partialPortion, portionFactor, portionLabel, scaleNutrition, sliceCaption, sliceCountOf,
} from "../lib/pizzaPortions.ts";

const staged = JSON.parse(readFileSync(new URL("./fixtures/first-launch/staged-preview.json", import.meta.url), "utf8"));
const dominos = staged.restaurants.find((r) => r.entry.id === "dominos").menu;
const item = (name) => dominos.items.find((i) => i.name === name);
const variant = (it, label) => it.variants.find((v) => v.label === label);

test("slice counts come from Domino's data, only where the pizza is really cut", () => {
  const pizza = item("Pizza");
  assert.equal(variant(pizza, 'Hand Tossed · Large 14"').slices, 8);
  assert.equal(variant(pizza, 'New York Style · Large 14"').slices, 6);
  assert.equal(variant(pizza, 'Hand Tossed · Small 10"').slices, undefined);
  assert.equal(variant(pizza, 'Crunchy Thin Crust · Large 14"').slices, undefined);
  // Wings, sides and desserts never get slices.
  for (const it of dominos.items.filter((i) => !/Pizza/.test(i.category))) {
    for (const v of it.variants ?? []) assert.equal(v.slices, undefined, `${it.name} ${v.label}`);
  }
  assert.equal(sliceCountOf({ slices: 8 }), 8);
  assert.equal(sliceCountOf({}), undefined);
  assert.equal(sliceCountOf({ slices: 1 }), undefined);
});

test("a slice is 1/N of the pizza as built", () => {
  const whole = { calories: 3040, protein: 128, carbs: 288, totalFat: 152, sodium: 7200, fiber: undefined };
  assert.equal(partialPortion(8, 8), undefined, "8 of 8 is the whole pizza");
  assert.equal(partialPortion(undefined, 8), undefined);
  assert.equal(partialPortion(3, undefined), undefined, "no slice count, no portion");
  const three = partialPortion(3, 8);
  assert.deepEqual(three, { slices: 3, of: 8 });
  assert.equal(portionFactor(three), 3 / 8);
  const n = scaleNutrition(whole, portionFactor(three));
  assert.equal(n.calories, 1140);
  assert.equal(n.protein, 48);
  assert.equal(n.fiber, undefined);
  assert.equal(portionLabel(three), "3 of 8 slices");
  assert.deepEqual(cartItemPortion({ selection: { type: "standard", portion: three } }), three);
  assert.equal(cartItemPortion({ selection: { type: "build-your-own", buildConfiguration: { ingredients: [] } } }), undefined);
});

test("menu caption: size, whole pizza and cut", () => {
  const zz = item("ExtravaganZZa");
  const large = variant(zz, 'Hand Tossed · Large 14"');
  assert.equal(sliceCaption(large, large.nutrition.calories), 'Large 14" · 3,040 cal whole · 8 slices');
  assert.equal(sliceCaption(variant(zz, 'Hand Tossed · Small 10"'), 1600), undefined);
});

test("estimated: specialty once edited, custom from 3 toppings, specialty off Hand Tossed always", () => {
  const zz = item("ExtravaganZZa"), pizza = item("Pizza");
  const ht = variant(zz, 'Hand Tossed · Large 14"'), ny = variant(zz, 'New York Style · Large 14"');
  assert.equal(estimateFor(zz, ht, { edited: false, toppings: 9 }).estimated, false, "as Domino's built it, the printed total is exact");
  assert.equal(estimateFor(zz, ht, { edited: true, toppings: 8 }).estimated, true);
  const up = { estimate: { whenIncreasedIds: ["x"], note: "n" } };
  assert.equal(estimateFor(up, undefined, { edited: true, toppings: 0, increasedIds: ["x"] }).estimated, true, "raising a listed part makes it an estimate");
  assert.equal(estimateFor(up, undefined, { edited: true, toppings: 0, reducedIds: ["x"] }).estimated, false);
  assert.match(estimateFor(zz, ht, { edited: true, toppings: 8 }).note, /our estimate/);
  assert.equal(estimateFor(zz, ny, { edited: false, toppings: 9 }).estimated, true, "other crusts are calculated");

  const byo = variant(pizza, 'Hand Tossed · Large 14"');
  assert.equal(estimateFor(pizza, byo, { edited: true, toppings: 2 }).estimated, false);
  const three = estimateFor(pizza, byo, { edited: true, toppings: 3 });
  assert.equal(three.estimated, true);
  assert.match(three.note, /1-topping pizza/);
  assert.equal(estimateFor(item("Cheese Pizza"), byo, { edited: true, toppings: 0 }).estimated, false);
});

test("topping count reads the Toppings tab", () => {
  const tabs = [
    { label: "Cheese", ingredients: [{ id: "c", defaultCount: 1 }] },
    { label: "Toppings", ingredients: [{ id: "pep", defaultCount: 1 }, { id: "ham", defaultCount: 0 }, { id: "olive", defaultCount: 0 }] },
  ];
  assert.equal(countToppings(tabs, {}), 1);
  assert.equal(countToppings(tabs, { ham: 1, olive: 2 }), 3);
  assert.equal(countToppings(tabs, { pep: 0 }), 0);
  assert.equal(countToppings([], {}), 0);
});

test("search and featured picks: a pizza shows a slice with the whole pizza in the caption", async () => {
  const { defaultSliceView } = await import("../lib/pizzaPortions.ts");
  const zz = item("ExtravaganZZa");
  const view = defaultSliceView(zz, { calories: 3040, protein: 128, carbs: 288, totalFat: 152 });
  assert.equal(view.of, 8);
  assert.equal(view.slice.calories, 380);
  assert.equal(view.slice.protein, 16);
  assert.equal(view.caption, 'Large 14" · 3,040 cal whole · 8 slices');
  const wings = dominos.items.find((i) => /Wings/.test(i.name));
  assert.equal(defaultSliceView(wings, { calories: 100 }), undefined, "non-pizzas show as before");
});
