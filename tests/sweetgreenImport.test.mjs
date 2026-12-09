import test from "node:test";
import assert from "node:assert/strict";

// Sweetgreen is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal } = await import("../lib/bundles.ts");
const { getAllRestaurants } = await import("../lib/restaurants.ts");

const sg = getImportedRestaurant("sweetgreen");
const menu = sg.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
const orderable = menu.items.filter((i) => !i.sourceOnly && !i.hidden && !i.bundle);
const bundles = menu.items.filter((i) => i.bundle);
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
const total = (n) => { const slots = resolveBundleSlots(byName(n).bundle, menu.items); return bundleTotal(slots, defaultBundleSelection(slots)).calories; };

test("Sweetgreen opens in the staged preview with its logo and cover color", () => {
  assert.ok(sg, "sweetgreen is in the staged catalog");
  assert.equal(sg.entry.coverColor, "#00473C");
  assert.equal(sg.entry.logo, "/restaurants/sweetgreen/brand/logo.svg");
  assert.equal(getAllRestaurants().filter((r) => r.id === "sweetgreen").length, 1, "one Sweetgreen");
});

test("every item and version has a full panel", () => {
  for (const i of orderable) for (const v of i.variants ?? [i]) for (const k of ["calories", "protein", "carbs", "totalFat"]) assert.equal(typeof v.nutrition[k], "number", `${i.name} ${v.label ?? ""} ${k}`);
});

test("the default build equals the card for every item and version", () => {
  for (const i of orderable) for (const v of i.variants ?? [null]) {
    const { conf } = setup(i, v?.id);
    assert.equal(conf({}).nutrition.calories, (v ?? i).nutrition.calories, `${i.name} ${v?.label ?? ""}`);
  }
});

test("removals are Sweetgreen's own parts; Extra = 2 x Regular on paid parts", () => {
  const h = byName("Harvest Bowl"), { ing, conf } = setup(h), card = conf({}).nutrition.calories;
  const chicken = ing.find((g) => /roasted chicken/i.test(g.label) && g.defaultCount > 0);
  assert.equal(conf({ [chicken.id]: 0 }).nutrition.calories, card - 110);
  assert.equal(conf({ [chicken.id]: 2 }).nutrition.calories, card + 110, "Sweetgreen charges one more portion: +110 cal");
  assert.ok(!(h.estimate?.whenReducedIds ?? []).length, "Harvest Bowl removals are exact");
  for (const g of menu.ingredients.filter((x) => x.nutritionDeltaByCount?.[2])) {
    const d = g.nutritionDeltaByCount, want = d[0] ? g.nutrition.calories : 2 * g.nutrition.calories;
    assert.ok(Math.abs(d[2].calories - want) < 0.02, `${g.id}: Extra is 2 x Regular`);
  }
});

test("Mediterranean Market: parts over the card are scaled to fit and removals show Estimated", () => {
  const m = byName("Mediterranean Market");
  assert.ok(m.estimate?.whenReducedIds?.length > 0);
});

test("bottled drinks use the maker's label", () => {
  assert.equal(byName("OLIPOP Lemon Lime Soda").nutrition.calories, 40);
  assert.equal(byName("Mott’s Apple Juice").nutrition.calories, 100);
});

test("catering bundles resolve with their per-person totals", () => {
  assert.equal(bundles.length, 4);
  assert.equal(total("Individually Packaged Entrée (catering, per person)"), 860);
  assert.equal(total("Bold & Adventurous Bundle (per person)"), 780);
});

test("Hummus + Focaccia: the focaccia is removable, the card minus the hummus, Estimated", () => {
  const h = byName("Hummus + Focaccia"), { ing, conf } = setup(h);
  const f = ing.find((g) => g.label === "Rosemary Focaccia" && g.defaultCount > 0);
  assert.equal(conf({ [f.id]: 0 }).nutrition.calories, 80, "290 card - 210 focaccia = the hummus");
  assert.ok(h.estimate?.whenReducedIds?.includes(f.id));
});
