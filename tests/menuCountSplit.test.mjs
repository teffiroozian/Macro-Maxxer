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

test("group size depends on the piece: 6 tenders, 10 bone-in wings, 12 nuggets", async () => {
  const { isGroupSizeItem, isGroupPieces } = await import("../lib/menuSections/sectionRoles.ts");
  assert.equal(isGroupPieces("Chick-fil-A Chick-n-Strips®", 10), true);
  assert.equal(isGroupPieces("Chick-fil-A Chick-n-Strips®", 4), false);
  assert.equal(isGroupPieces("Chick-fil-A Chick-n-Minis®", 10), true);
  assert.equal(isGroupPieces("Grilled Nuggets", 12), false);
  assert.equal(isGroupSizeItem("10 Classic Wings"), false);
  assert.equal(isGroupSizeItem("15 Classic Wings"), true);
  assert.equal(isGroupSizeItem("12 Boneless Wings"), false);
  assert.equal(isGroupSizeItem("6 Finger Caniac"), false);
  const rows = menuRows(cfa, { ...start, sort: "highest-protein" }, { splitCounts: true }).rows;
  assert.deepEqual(labels(rows, "Chick-fil-A Chick-n-Strips®").sort(), ["2 ct", "3 ct", "4 ct"].sort());
});

test("Size pickers leave out group counts, and Protein Score ranks each item by its standard size", async () => {
  const { cardChoices } = await import("../lib/native/linkedSizes.ts");
  const nuggets = cfa.items.find((item) => item.name === "Grilled Nuggets");
  const choices = cardChoices(nuggets, nuggets.defaultVariantId).map((v) => v.label.replace(/\bCt\b/g, "ct"));
  assert.ok(choices.length >= 3, `choices: ${choices}`);
  assert.ok(choices.every((label) => Number.parseInt(label, 10) < 13), `choices: ${choices}`);
  // One card per item, on the size the restaurant lists first: a size picked on the card never moves it.
  const row = menuRows(cfa, { ...start, sort: "highest-protein-score" }).rows.find((r) => r.name === "Grilled Nuggets");
  assert.equal(row.defaultVariantId, nuggets.defaultVariantId);
});
