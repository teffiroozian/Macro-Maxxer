import test from "node:test";
import assert from "node:assert/strict";

// Wingstop is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal, stepCount, optionKey } = await import("../lib/bundles.ts");
const { getAllRestaurants } = await import("../lib/restaurants.ts");

const ws = getImportedRestaurant("wingstop");
const menu = ws.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
const bundles = menu.items.filter((i) => i.bundle);
const slotsOf = (n) => resolveBundleSlots(byName(n).bundle, menu.items);
const total = (n) => { const slots = slotsOf(n); return bundleTotal(slots, defaultBundleSelection(slots)); };

test("Wingstop opens in the staged preview with its logo and cover color", () => {
  assert.ok(ws, "wingstop is in the staged catalog");
  assert.equal(ws.entry.coverColor, "#006938");
  assert.equal(ws.entry.logo, "/restaurants/wingstop/brand/logo.svg");
  assert.equal(getAllRestaurants().filter((r) => r.id === "wingstop").length, 1, "one Wingstop");
});

test("every bundle's default picks add up to its card", () => {
  assert.ok(bundles.length >= 60);
  for (const b of bundles) assert.equal(Math.round(total(b.name).calories * 100) / 100, b.nutrition.calories, b.name);
});

test("wings are per piece from the guide: 10 Lemon Pepper Classic = 10 x 120, 10 Plain = 10 x 90", () => {
  assert.equal(total("10 Classic Wings").calories, 1200);
  assert.equal(byName("Plain Classic Wing").nutrition.calories, 90);
  assert.equal(byName("Lemon Pepper Classic Wing").nutrition.protein, 10);
  assert.equal(byName("Plain Boneless Wing").nutrition.calories, 80);
  assert.equal(byName("Plain Crispy Tender").nutrition.calories, 140);
  // Swap one Lemon Pepper wing for Plain: 30 less.
  const slots = slotsOf("10 Classic Wings"), wings = slots[0];
  let sel = defaultBundleSelection(slots);
  sel = stepCount(sel, wings, optionKey(wings, byName("Lemon Pepper Classic Wing").id), -1);
  sel = stepCount(sel, wings, optionKey(wings, byName("Plain Classic Wing").id), 1);
  assert.equal(bundleTotal(slots, sel).calories, 1170);
});

test("Mix & Match offers both bone-in and boneless pieces and defaults to half of each", () => {
  const [wings] = slotsOf("10 Mix & Match Wings");
  assert.equal(wings.kind, "mix");
  assert.equal(wings.quantity, 10);
  assert.ok(wings.resolved.some((o) => /Classic Wing$/.test(o.item.name)) && wings.resolved.some((o) => /Boneless Wing$/.test(o.item.name)));
  assert.equal(total("10 Mix & Match Wings").calories, 5 * 120 + 5 * 110);
});

test("a combo is wings + fries + Ranch, with the drink as an add-on", () => {
  // 6 Lemon Pepper Classic (720) + Regular Seasoned Fries (500) + Ranch (320).
  assert.equal(total("6 pc Classic Combo").calories, 1540);
  const slots = slotsOf("6 pc Classic Combo");
  assert.ok(slots.some((s) => s.kind === "addon" && /Drink/.test(s.label) && s.resolved.some((o) => o.item.name === "Coke" && o.variantLabel === "20 oz")));
  assert.ok(slots.some((s) => /Dip/.test(s.label) && s.resolved.some((o) => o.item.name === "No Dip")));
});

test("Estimated large dips are flagged and the hidden pieces stay off the menu", () => {
  const ranch = byName("Ranch");
  assert.equal(ranch.variants.find((v) => v.label === "Large").nutritionEstimated, true);
  assert.ok(!ranch.variants.find((v) => v.label === "Regular").nutritionEstimated);
  for (const n of ["Lemon Pepper Classic Wing", "No Dip", "Plain Chicken Sandwich"]) assert.equal(byName(n).sourceOnly, true, n);
});

test("Side of Flavor has full Estimated panels and fountain Dr Pepper / Lemonade have protein 0", () => {
  const side = byName("Side of Flavor"), lp = side.variants.find((v) => v.label === "Lemon Pepper");
  assert.equal(lp.nutrition.calories, 240);
  assert.equal(typeof lp.nutrition.protein, "number");
  assert.equal(lp.nutritionEstimated, true);
  for (const n of ["Dr Pepper", "Minute Maid Lemonade"]) for (const v of byName(n).variants) assert.equal(v.nutrition.protein, 0, `${n} ${v.label}`);
});
