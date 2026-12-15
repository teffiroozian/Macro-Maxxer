import test from "node:test";
import assert from "node:assert/strict";

// Subway is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { getSelectedIngredientCountsFromCustomizations } = await import("../lib/menuItemCard/ingredientCountCustomization.ts");
const { getCustomizationLabels } = await import("../lib/cart/customizationLabels.ts");
const { portionOptions, hasEasyPortion } = await import("../components/native/item/nativeItemModel.ts");
const { matchFoodIcon } = await import("../lib/foodIcons.ts");
const { getAllRestaurants } = await import("../lib/restaurants.ts");

const sw = getImportedRestaurant("subway");
const menu = sw.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
const orderable = menu.items.filter((i) => !i.sourceOnly && !i.hidden && !i.bundle && !i.orderingPlan);
const vidOf = (item, label) => item.variants?.find((v) => v.label === label)?.id;
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
const r2 = (x) => Math.round(x * 100) / 100;
const cal = (item, label, counts = {}) => r2(setup(item, label ? vidOf(item, label) : undefined).conf(counts).nutrition.calories);
const ingOf = (item, label, name, tab) => setup(item, label ? vidOf(item, label) : undefined).ing.filter((g) => g.label === name && (!tab || g.categories?.includes(tab) || true));
const idOf = (item, label, name) => ingOf(item, label, name)[0]?.id;

test("Subway opens in the staged preview with the store's section order; the live placeholder is gone", async () => {
  assert.ok(sw, "subway is in the staged catalog");
  assert.equal(sw.entry.coverColor, "#068332");
  assert.equal(sw.entry.logo, "/restaurants/subway/brand/logo.svg");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("subway", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-07T12:00:00"));
  assert.deepEqual(groups.map((g) => g.title.toLowerCase()), (await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder).map((c) => c.toLowerCase()));
  const list = getAllRestaurants();
  const subway = list.filter((r) => r.id === "subway");
  assert.equal(subway.length, 1, "one Subway");
  assert.ok(!subway[0].isComingSoon && !/Staged Preview/.test(subway[0].name), "the staged Subway, not the coming-soon placeholder");
});

test("144 items in 192 versions; subs come as 6-inch and Footlong, Footlong first picked", () => {
  assert.equal(orderable.length, 144);
  assert.equal(orderable.reduce((n, i) => n + (i.variants?.length || 1), 0), 192);
  const subs = menu.items.filter((i) => i.category === "Sandwiches" && !i.orderingPlan);
  assert.equal(subs.length, 25);
  for (const s of subs) {
    assert.deepEqual(s.variants.map((v) => v.label), ["6-inch", "Footlong"], s.name);
    assert.equal(s.variants.find((v) => v.id === s.defaultVariantId).label, "Footlong", s.name);
  }
  for (const n of ["Steak Philly Wrap", "Steak Philly Salad", "Steak Philly Protein Bowl", "Baja Chicken Protein Pocket", "Personal Cheese Pizza", "Black Forest Ham for Kids", "Doritos Chicken Nachos", "Chocolate Chip Cookie", "Broccoli Cheddar"]) assert.ok(byName(n), n);
});

test("cards are Subway's printed totals; Subway's parts add up to them", () => {
  const sp = byName("Steak Philly");
  assert.equal(cal(sp, "Footlong"), 1010);
  assert.equal(cal(sp, "6-inch"), 510);
  assert.equal(byName("Steak Philly Salad").nutrition.calories, 450);
  assert.equal(byName("Steak Philly Wrap").nutrition.calories, 710);
  assert.equal(byName("Personal Cheese Pizza").nutrition.calories, 700);
  // Every part off leaves at most the label's rounding (a few calories either side of zero).
  for (const [item, label] of [[sp, "Footlong"], [sp, "6-inch"], [byName("Steak Philly Salad")], [byName("5 Meat Italian"), "Footlong"]]) {
    const { ing, conf } = setup(item, label ? vidOf(item, label) : undefined);
    const off = conf(Object.fromEntries(ing.filter((g) => g.defaultCount > 0).map((g) => [g.id, 0]))).nutrition.calories;
    assert.ok(Math.abs(off) <= 5, `${item.name} ${label ?? ""}: ${off}`);
  }
});

test("edits use Subway's own part numbers for the size picked", () => {
  const sp = byName("Steak Philly"), F = "Footlong", S = "6-inch";
  const bread = (label, name) => idOf(sp, label, name);
  assert.equal(cal(sp, F, { [bread(F, "Artisan Italian")]: 0, [bread(F, "Flatbread")]: 1 }), r2(1010 - 413.2 + 447.8));
  assert.equal(cal(sp, S, { [bread(S, "Artisan Italian")]: 0, [bread(S, "Flatbread")]: 1 }), r2(510 - 206.6 + 223.9));
  assert.equal(cal(sp, F, { [idOf(sp, F, "Mayonnaise")]: 0 }), 1010 - 204);
  assert.equal(cal(sp, F, { [idOf(sp, F, "Steak")]: 2 }), r2(1010 + 229.25), "Extra steak: 2x, Subway's Double adds 230");
  assert.equal(cal(sp, F, { [idOf(sp, F, "American Cheese")]: 2 }), r2(1010 + 80.13), "Extra Cheese: Subway's 240.39 for 160.26");
  assert.equal(cal(sp, F, { [idOf(sp, F, "Bacon")]: 1 }), r2(1010 + 159.24));
  assert.equal(cal(sp, S, { [idOf(sp, S, "Bacon")]: 1 }), r2(510 + 79.62));
  const lettuce = ingOf(sp, F, "Lettuce")[0];
  assert.ok(hasEasyPortion(lettuce), "Subway's Light lettuce is half");
  assert.deepEqual(portionOptions(lettuce).map((o) => o.label), ["None", "Light", "Regular", "Extra"]);
  assert.equal(cal(sp, F, { [lettuce.id]: 0.5 }), r2(1010 + 2.55));
  // Tef's decision 2026-12-08: Subway's own Light shows even when it is not half (Steak Philly footlong mayo 136.68 of 204).
  const mayo = ingOf(sp, F, "Mayonnaise")[0];
  assert.equal(mayo.label, "Mayonnaise", "shown as Mayonnaise (Subway's PDF name), not \"Regular Mayonnaise\" next to a Light portion");
  assert.ok(hasEasyPortion(mayo), "Subway's own Light shows when it is not half");
  assert.equal(cal(sp, F, { [mayo.id]: 0.5 }), r2(1010 + 136.68 - 204), "Subway's two-thirds Light mayo, not half");
  assert.equal(cal(sp, S, { [idOf(sp, S, "Mayonnaise")]: 0.5 }), r2(510 + 68.34 - 102), "6-inch: Subway's two-thirds Light");
  assert.equal(cal(sp, F, { [idOf(sp, F, "Mayonnaise")]: 2 }), r2(1010 + 271.32 - 204), "Subway's Extra mayo");
});

test("salads carry Subway's dressing portion: mayo 204 on every salad", () => {
  const s = byName("Steak Philly Salad");
  assert.equal(cal(s, undefined, { [idOf(s, undefined, "Mayonnaise")]: 0 }), 450 - 204);
  const c = byName("Chicken & Bacon Ranch Salad");
  assert.equal(cal(c, undefined, { [idOf(c, undefined, "Mayonnaise")]: 1 }), r2(c.nutrition.calories + 204));
});

test("breakfast Extra doubles the egg and the meat (Subway's Double Protein)", () => {
  const b = byName("Bacon, Egg & Cheese");
  assert.equal(cal(b, "Footlong"), 1100);
  assert.equal(cal(b, "Footlong", { [idOf(b, "Footlong", "Egg")]: 2 }), r2(1100 + 365.67));
});

test("drinks: fountain cups from Subway's panels, bottles from the makers' labels", () => {
  const pepsi = byName("Pepsi");
  assert.deepEqual(pepsi.variants.map((v) => [v.label, v.nutrition.calories]), [["Small", 250], ["Medium", 375], ["Large", 500], ["20 oz bottle", 250]]);
  assert.equal(pepsi.variants.find((v) => v.id === pepsi.defaultVariantId).label, "Medium");
  assert.equal(byName("Dole Lemonade").nutrition.calories, 280, "Dole's 8 fl oz label x 2.5 for the 20 oz bottle");
  assert.equal(byName("Pure Leaf Sweet Iced Tea").nutrition.calories, 150, "18.5 fl oz label scaled to the 16.9 oz bottle");
  assert.equal(byName("Honest Kids Super Fruit Punch").nutrition.calories, 35);
  assert.match(pepsi.variants.at(-1).source.generated.nutrition.url, /^https:\/\/www\.pepsicoproductfacts\.com\//);
  assert.equal(menu.items.filter((i) => i.category === "Drinks").length, 17);
});

test("no ice options", () => {
  for (const i of menu.items) for (const v of i.variants ?? []) assert.ok(!/\bice\b/i.test(v.label), `${i.name} ${v.label}`);
  assert.ok(!menu.ingredients.some((g) => /\bice\b/i.test(g.name)));
});

test("missing macros are never shown as 0", () => {
  const problems = [];
  const check = (where, n) => {
    if (!n) return;
    if (typeof n.calories !== "number" || !Number.isFinite(n.calories)) problems.push(`${where}: calories ${n.calories}`);
    if (n.calories >= 5 && ["protein", "carbs", "totalFat"].every((m) => n[m] === 0)) problems.push(`${where}: all macros 0 on ${n.calories} cal`);
  };
  for (const i of menu.items) { check(i.name, i.nutrition); for (const v of i.variants ?? []) check(`${i.name} ${v.label}`, v.nutrition); }
  assert.deepEqual(problems, []);
  assert.equal(byName("Lay's BBQ").nutrition.protein, undefined, "Subway prints no protein for it: blank, not 0");
  assert.equal(byName("Starry").nutrition.carbs, undefined, "Subway's fountain panel says 0 g carbs with 97.5 g sugars: blank, not 0");
});

test("every ingredient gets a food icon", () => {
  const missing = [...new Set(menu.ingredients.map((g) => g.name))].filter((n) => !matchFoodIcon(n)).sort();
  assert.deepEqual(missing, []);
});

test("click-through: every Subway item, version and edit gives a real total and a cart label that reads back", () => {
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

test("Build Your Own 6-inch and Footlong: bread first, every part at Subway's own number for that size", () => {
  for (const [id, size] of [["subway-build-your-own-6-inch", "6-inch"], ["subway-build-your-own-footlong", "Footlong"]]) {
    const item = menu.items.find((i) => i.id === id);
    assert.ok(item?.orderingPlan, id);
    const [bread, ...rest] = item.orderingPlan.groups;
    assert.equal(bread.label, "Bread");
    assert.deepEqual([bread.min, bread.max], [1, 1]);
    assert.ok(rest.some((g) => g.label === "Protein" && g.options.length >= 10));
    const italian = menu.ingredients.find((i) => i.name === "Artisan Italian" && Math.abs(i.nutrition.calories - bread.options[0].effect.nutrition.calories) < 0.01);
    assert.ok(italian, `${size} bread is Subway's own Artisan Italian`);
  }
});
