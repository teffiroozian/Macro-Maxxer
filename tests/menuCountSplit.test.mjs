import test from "node:test";
import assert from "node:assert/strict";
import { isStandaloneMenuItem } from "../lib/menuItemCalculations.ts";
import { getRestaurantData } from "../lib/restaurants.ts";
import { countSizeLabel, createRestaurantMenu, defaultView, featuredPicks, menuRows, rowSizeLabel, splitsCounts } from "../lib/native/restaurantMenu.ts";

const data = await getRestaurantData("chickfila");
const cfa = createRestaurantMenu("chickfila", data.items.filter(isStandaloneMenuItem));
const start = defaultView(cfa);
const labels = (rows, name) => rows.filter((r) => r.name === name).map(countSizeLabel);

test("Full menu ranked by an amount lists each piece count on its own, under 13 pieces", () => {
  const view = { ...start, sort: "highest-protein" };
  assert.equal(splitsCounts(view), true);
  const rows = menuRows(cfa, view, { splitCounts: true }).rows;
  const nuggets = labels(rows, "Grilled Nuggets");
  assert.ok(nuggets.length >= 3, `nugget counts: ${nuggets}`);
  assert.ok(nuggets.every((label) => Number.parseInt(label, 10) < 13));
  // Ranked: more pieces first.
  const order = rows.filter((r) => r.name === "Grilled Nuggets").map((r) => Number.parseInt(countSizeLabel(r), 10));
  assert.deepEqual(order, [...order].sort((a, b) => b - a));
  assert.equal(new Set(rows.map((r) => `${r.id}:${r.defaultVariantId}`)).size, rows.length);
});

test("Protein Score, menu order and Explore (no split option) keep one card per item", () => {
  assert.equal(splitsCounts({ ...start, sort: "highest-protein-score" }), false);
  assert.equal(splitsCounts({ ...start, sort: "default-order" }), false);
  for (const sort of ["highest-protein-score", "default-order"]) {
    assert.equal(labels(menuRows(cfa, { ...start, sort }, { splitCounts: true }).rows, "Grilled Nuggets").length, 1);
  }
  assert.equal(labels(menuRows(cfa, { ...start, sort: "highest-protein" }).rows, "Grilled Nuggets").length, 1);
});

test("size label only for items sold in more than one size", () => {
  const family = cfa.items.find((item) => item.name === "Grilled Nuggets");
  const row = cfa.official.find((r) => r.id === family.id);
  assert.match(rowSizeLabel(row, family), /\d+ ct/i);
  const single = cfa.items.find((item) => (item.variants?.length ?? 0) < 2);
  assert.equal(rowSizeLabel(cfa.official.find((r) => r.id === single.id) ?? single, single), undefined);
  for (const pick of featuredPicks(cfa)) if (pick.size) assert.ok(pick.size.length < 20);
});
