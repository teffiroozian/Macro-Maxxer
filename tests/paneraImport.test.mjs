import test from "node:test";
import assert from "node:assert/strict";

// Panera is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { getSelectedIngredientCountsFromCustomizations } = await import("../lib/menuItemCard/ingredientCountCustomization.ts");
const { getCustomizationLabels } = await import("../lib/cart/customizationLabels.ts");
const { matchFoodIcon } = await import("../lib/foodIcons.ts");
const { portionOptions, hasEasyPortion } = await import("../components/native/item/nativeItemModel.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal } = await import("../lib/bundles.ts");
const { getAllRestaurants } = await import("../lib/restaurants.ts");

const panera = getImportedRestaurant("panera");
const menu = panera.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
// Multi-packs and boxed copies are hidden at load (lib/restaurantImports/menuTrim.ts) but are still imported items.
const { readFileSync } = await import("node:fs");
const raw = JSON.parse(readFileSync(new URL("../lib/restaurantImports/published.json", import.meta.url))).restaurants.find((r) => r.entry.id === "panera").menu.items;
const trimmed = new Set(raw.filter((i) => !i.sourceOnly).map((i) => i.id));
const orderable = menu.items.filter((i) => (!i.sourceOnly || trimmed.has(i.id)) && !i.hidden && !i.bundle);
const bundles = menu.items.filter((i) => i.bundle);
const vidOf = (item, label) => item.variants?.find((v) => v.label === label)?.id;
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
const total = (n) => { const slots = resolveBundleSlots(byName(n).bundle, menu.items); return bundleTotal(slots, defaultBundleSelection(slots)).calories; };

test("Panera opens in the staged preview with its own section order; the live placeholder is gone", async () => {
  assert.ok(panera, "panera is in the staged catalog");
  assert.equal(panera.entry.coverColor, "#657000");
  assert.equal(panera.entry.logo, "/restaurants/panera/brand/logo.svg");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("panera", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-09T12:00:00"));
  assert.deepEqual(groups.map((g) => g.title.toLowerCase()), (await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder).map((c) => c.toLowerCase()));
  const list = getAllRestaurants().filter((r) => r.id === "panera");
  assert.equal(list.length, 1, "one Panera");
  assert.ok(!list[0].isComingSoon && !/Staged Preview/.test(list[0].name), "the staged Panera, not the coming-soon placeholder");
});

test("251 items in 382 versions, all full panels, plus 140 bundles", () => {
  assert.equal(orderable.length, 251);
  assert.equal(orderable.reduce((n, i) => n + (i.variants?.length || 1), 0), 382);
  assert.equal(bundles.length, 140);
  for (const i of orderable) for (const v of i.variants ?? [i]) for (const k of ["calories", "protein", "carbs", "totalFat"]) assert.equal(typeof v.nutrition[k], "number", `${i.name} ${v.label ?? ""} ${k}`);
});

test("soups come in cup, bowl, bread bowl and group sizes, each Panera's own panel", () => {
  const s = byName("Broccoli Cheddar Soup");
  assert.deepEqual(s.variants.map((v) => [v.label, v.nutrition.calories]), [["Cup", 280], ["Bowl", 420], ["Bread Bowl", 930], ["Group", 990]]);
  assert.deepEqual(byName("Fuji Apple Chicken Salad").variants.map((v) => [v.label, v.nutrition.calories]), [["Half", 350], ["Whole", 700]]);
});

test("removals: Panera's with/without rows are exact; sauces and dressings are Estimated", () => {
  const f = byName("Fuji Apple Chicken Salad"), vid = vidOf(f, "Whole"), { ing, conf } = setup(f, vid);
  const pecans = ing.find((g) => g.label === "Pecans");
  assert.equal(conf({ [pecans.id]: 0 }).nutrition.calories, 700 - 110, "Panera prints 710 and 600 without pecans");
  assert.ok(!(f.estimate?.whenReducedIds ?? []).includes(pecans.id), "pecans are exact");
  const dressing = ing.find((g) => g.label === "White Balsamic Apple Vinaigrette" && g.defaultCount > 0);
  assert.ok(f.estimate?.whenReducedIds?.includes(dressing.id), "the dressing removal is Estimated");
});

test("proteins and eggs: archived 2021 protein portions and today's egg rows, all Estimated", () => {
  const s = byName("Steak & Wake"), { ing, conf } = setup(s);
  const card = conf({}).nutrition.calories, steak = ing.find((g) => g.label === "Steak"), egg = ing.find((g) => g.label === "Folded Scrambled Egg");
  assert.equal(conf({ [steak.id]: 0 }).nutrition.calories, card - 70, "half of Panera's June 2021 Double Protein - Steak (140)");
  assert.equal(conf({ [egg.id]: 0 }).nutrition.calories, card - 90, "Panera's current Scrambled Egg row, 1 egg");
  for (const g of [steak, egg]) assert.ok(s.estimate?.whenReducedIds?.includes(g.id), `${g.label} removal is Estimated`);
});

test("Extra = 2 x Regular on paid parts (Panera prices Extra as one more Regular portion); none on free sauces or dressings", () => {
  const f = byName("Fuji Apple Chicken Salad"), vid = vidOf(f, "Whole"), { ing, conf } = setup(f, vid);
  const card = conf({}).nutrition.calories, pecans = ing.find((g) => g.label === "Pecans");
  assert.equal(conf({ [pecans.id]: 2 }).nutrition.calories, card + 110, "Extra pecans add one more 110-cal portion");
  const dressing = ing.find((g) => g.label === "White Balsamic Apple Vinaigrette" && g.defaultCount > 0);
  assert.notEqual(dressing.maxQuantity, 2, "dressings are free at Panera: no Extra");
  const s = byName("Steak & Wake"), st = setup(s), steak = st.ing.find((g) => g.label === "Steak");
  assert.equal(st.conf({ [steak.id]: 2 }).nutrition.calories, st.conf({}).nutrition.calories + 70);
  assert.ok(s.estimate?.whenIncreasedIds?.includes(steak.id), "Extra on a 2021 protein is Estimated");
  assert.ok(!(f.estimate?.whenIncreasedIds ?? []).includes(pecans.id), "Extra pecans are calculated from an exact part");
  for (const g of menu.ingredients.filter((x) => x.nutritionDeltaByCount?.[2])) {
    const d = g.nutritionDeltaByCount, want = d[0] ? g.nutrition.calories : 2 * g.nutrition.calories;
    assert.ok(Math.abs(d[2].calories - want) < 0.02, `${g.id}: Extra is 2 x Regular`);
  }
});

test("2-liters: PepsiCo's own 2-liter label (shared drinks reference), 12 fl oz serving plus the whole bottle", () => {
  const p = byName("Pepsi 2-Liter");
  assert.deepEqual(p.variants.map((v) => v.label), ["12 fl oz serving", "Whole bottle (2 L)"]);
  assert.deepEqual([p.variants[0].nutrition.calories, p.variants[0].nutrition.sugars, p.variants[0].nutrition.sodium], [150, 41, 30]);
  assert.equal(p.variants[1].nutrition.calories, 850, "150 x 67.6/12, label-rounded once");
  for (const n of ["Pepsi 2-Liter", "Diet Pepsi 2-Liter", "Starry 2-Liter"])
    for (const v of byName(n).variants) assert.match(v.source.generated.nutrition.url, /pepsicoproductfacts\.com/);
});

test("bundles: You Pick Two, Mix & Match, Family Feasts, boxed lunches, You Pick Two Boxed Lunch and catering assortments", () => {
  assert.equal(total("You Pick Two"), 900, "Broccoli Cheddar cup 280 + half Bacon Turkey Bravo 430 + French Baguette 190");
  assert.equal(total("Mix & Match"), 860);
  assert.equal(total("Family Feast"), 4540);
  assert.equal(total("You Pick Two Boxed Lunch"), 1290);
  assert.equal(total("Cookies"), 4560, "4 Chocolate Chipper + 4 Candy + 4 Oatmeal Raisin");
  // Catering complete meals, per person: one diner's share of each section, from Panera's meal planner.
  const meals = bundles.filter((b) => / \(per person\)$/.test(b.name));
  assert.equal(meals.length, 38);
  assert.equal(total("Soups & Salads Bundle (per person)"), 812.5, "1/4 of a group Broccoli Cheddar 247.5 + 0.14 of a Small Caesar platter 175 + a Chocolate Chipper Cookie 390");
  assert.ok(menu.items.filter((i) => i.sourceOnly && !trimmed.has(i.id)).every((i) => i.category === "Catering" && !orderable.includes(i)), "meal portions stay hidden");
  for (const b of bundles) {
    const slots = resolveBundleSlots(b.bundle, menu.items);
    assert.ok(slots.every((s) => s.resolved.length === s.options.length), `${b.name}: every option resolves`);
    assert.ok(Math.abs(bundleTotal(slots, defaultBundleSelection(slots)).calories - b.nutrition.calories) < 0.5, `${b.name}: card = picker`);
  }
});

test("no ice options", () => {
  for (const i of menu.items) for (const v of i.variants ?? []) assert.ok(!/\bice\b/i.test(v.label), `${i.name} ${v.label}`);
  assert.ok(!menu.ingredients.some((g) => /\bice\b/i.test(g.name)));
});

test("every ingredient gets a food icon", () => {
  const missing = [...new Set(menu.ingredients.map((g) => g.name))].filter((n) => !matchFoodIcon(n)).sort();
  assert.deepEqual(missing, []);
});

test("click-through: every Panera item, version and edit gives a real total and a cart label that reads back", () => {
  const problems = [];
  for (const item of orderable) {
    for (const v of item.variants ?? [{ id: undefined, nutrition: item.nutrition }]) {
      const { ing, conf } = setup(item, v.id);
      const base = conf({}).nutrition.calories;
      if (Math.abs(base - v.nutrition.calories) > 0.5) problems.push(`${item.name} ${v.label ?? ""}: page ${base} vs card ${v.nutrition.calories}`);
      const tabs = ((v.id && item.customizationByVariantId?.[v.id]) || item.customization)?.ingredientCategories ?? [];
      const editable = ing.filter((g) => tabs.some((t) => t.ingredients.includes(g.id)));
      for (const g of editable) for (const c of hasEasyPortion(g) ? portionOptions(g).map((o) => o.count) : [0, 1, ...(g.maxQuantity >= 2 ? [2] : [])].filter((c) => c >= (g.minQuantity ?? 0))) {
        const picked = conf({ [g.id]: c });
        if (!Number.isFinite(picked.nutrition.calories) || picked.nutrition.calories < 0) problems.push(`${item.name} ${v.label ?? ""} ${g.label}=${c}: ${picked.nutrition.calories}`);
        if (c === g.defaultCount) continue;
        const back = getSelectedIngredientCountsFromCustomizations(ing, getCustomizationLabels(picked.customizations))[g.id] ?? g.defaultCount;
        if (back !== c) problems.push(`${item.name} ${v.label ?? ""} ${g.label}=${c}: cart reads back ${back}`);
      }
    }
  }
  assert.deepEqual(problems.slice(0, 30), []);
});
