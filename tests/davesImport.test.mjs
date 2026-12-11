import test from "node:test";
import assert from "node:assert/strict";

// Dave's Hot Chicken is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal, optionKey } = await import("../lib/bundles.ts");
const { getAllRestaurants } = await import("../lib/restaurants.ts");

const dhc = getImportedRestaurant("daves-hot-chicken");
const menu = dhc.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
const bundles = menu.items.filter((i) => i.bundle);
const slotsOf = (n) => resolveBundleSlots(byName(n).bundle, menu.items);
const total = (n) => { const slots = slotsOf(n); return bundleTotal(slots, defaultBundleSelection(slots)); };
const level = (item, label) => item.variants.find((v) => v.label === label);

test("Dave's opens in the staged preview with its logo and cover color", () => {
  assert.ok(dhc, "daves-hot-chicken is in the staged catalog");
  assert.equal(dhc.entry.coverColor, "#BD152C");
  assert.equal(dhc.entry.logo, "/restaurants/daves-hot-chicken/brand/logo.svg");
  assert.equal(getAllRestaurants().filter((r) => r.id === "daves-hot-chicken").length, 1);
});

test("every bundle's default picks add up to its card", () => {
  assert.ok(bundles.length >= 16);
  for (const b of bundles) assert.equal(Math.round(total(b.name).calories * 100) / 100, b.nutrition.calories, b.name);
});

test("the 7 heat levels take the guide's two tiers", () => {
  const tender = byName("Single Tender");
  assert.equal(tender.variants.length, 7);
  assert.equal(level(tender, "No Spice / Not Hot").nutrition.calories, 490);
  assert.equal(level(tender, "Lite Mild").nutrition.calories, 490);
  assert.equal(level(tender, "Medium").nutrition.calories, 550);
  assert.equal(level(tender, "Reaper").nutrition.protein, 25);
  assert.equal(level(byName("Single Slider"), "Mild").nutrition.calories, 680);
});

test("combos match the guide's combo rows: #1 at Medium is 1350, #2 is 1620", () => {
  assert.equal(total("Dave's #1: 2 Tenders w/ Fries").calories, 1350);
  assert.equal(total("Dave's #2: 2 Sliders w/ Fries").calories, 1620);
  const slots = slotsOf("Dave's #1: 2 Tenders w/ Fries");
  assert.ok(slots.some((s) => s.label === "Side" && s.resolved.some((o) => o.item.name === "Mac & Cheese")));
  assert.ok(slots.some((s) => s.kind === "addon" && s.resolved.some((o) => o.item.name === "Ranch Dipper")));
});

test("hidden combo pieces stay off the menu and Hot Boxes are flagged Estimated", () => {
  for (const n of ["Combo Tender", "Combo Slider"]) assert.equal(byName(n).sourceOnly, true, n);
  assert.equal(byName("Hot Box - Sliders").nutritionEstimated, true);
});

test("drinks come from Dave's drinks sheet: fountain flavors, shakes, top-loaded shakes", () => {
  const small = byName("Small Soft Drink");
  assert.equal(small.variants.length, 13);
  assert.equal(small.variants.find((v) => v.id === small.defaultVariantId).label, "Coca-Cola");
  assert.equal(level(small, "Coca-Cola").nutrition.calories, 210);
  assert.equal(level(byName("Chocolate Shake"), "Regular").nutrition.calories, 760);
  assert.equal(level(byName("Small Oreo Top Loaded Shake"), "Chocolate").nutrition.calories, 880);
  assert.equal(total("2 for $22 Bundle").calories, 2660);
  assert.equal(byName("Strawberries and Creme Slusher").nutritionEstimated, true);
});
