import assert from "node:assert/strict";
import test from "node:test";
import { drinkVersions, packagedDrink, packagedDrinks } from "../scripts/pipeline/trial/packaged-drinks.mjs";

test("every packaged drink has the maker's label, a source and a date", () => {
  const db = packagedDrinks();
  for (const [id, p] of Object.entries(db.products)) {
    assert.match(p.source.url, /^https:\/\//, id);
    assert.match(p.source.retrievedAt, /^\d{4}-\d{2}-\d{2}$/, id);
    assert.ok(p.serving.flOz > 0, id);
    assert.equal(typeof p.nutrition.calories, "number", id);
  }
});

test("a label for that container is published; any other container is scaled by volume", () => {
  const coke20 = packagedDrink("coca-cola-original", "20oz-bottle");
  assert.equal(coke20.method, "published");
  assert.equal(coke20.n.calories, 240);
  const coke2l = packagedDrink("coca-cola-original", "2l-bottle");
  assert.equal(coke2l.method, "calculated");
  assert.equal(coke2l.n.calories, 810, "scaled, then label-rounded once");
  assert.equal(packagedDrink("minute-maid-fruit-punch", "20oz-bottle").n.calories, 280);
  // Nutrients the label doesn't give stay unknown, never 0.
  assert.equal(packagedDrink("sprite", "20oz-bottle").n.satFat, null);
  assert.throws(() => packagedDrink("no-such-drink", "20oz-bottle"), /no product/);
});

test("a restaurant lists drinks by reference and its own size codes", () => {
  const versions = drinkVersions({ code: "X", ref: "fanta-orange", sizes: { A: "20oz-bottle", B: "2l-bottle" } }, ["x20", "x2l"], (c) => (c === "x20" ? "A" : "B"));
  assert.deepEqual(versions.map((v) => v.label), ["20 oz bottle", "2-liter bottle"]);
  assert.throws(() => drinkVersions({ code: "X", ref: "fanta-orange", sizes: {} }, ["x"], () => "Z"), /no container/);
});
