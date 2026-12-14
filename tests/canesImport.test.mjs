import test from "node:test";
import assert from "node:assert/strict";

// Raising Cane's is only in the staged catalog, so this file runs as the staged preview.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { resolvePanelIngredients } = await import("../lib/itemDetails/ingredientResolution.ts");
const { resolveStandardItemConfiguration } = await import("../lib/cart/standardItemConfiguration.ts");
const { getSelectedIngredientCountsFromCustomizations } = await import("../lib/menuItemCard/ingredientCountCustomization.ts");
const { getCustomizationLabels } = await import("../lib/cart/customizationLabels.ts");
const { resolveBundleSlots, defaultBundleSelection, bundleTotal, stepCount, setChoice } = await import("../lib/bundles.ts");
const { portionOptions, hasEasyPortion } = await import("../components/native/item/nativeItemModel.ts");

const canes = getImportedRestaurant("canes");
const menu = canes.menu;
const byName = (n) => menu.items.find((i) => i.name === n);
const orderable = menu.items.filter((i) => !i.sourceOnly && !i.hidden && !i.bundle);
const bundles = menu.items.filter((i) => i.bundle);
const setup = (item, vid) => {
  const ing = resolvePanelIngredients(item, menu.ingredients, {}, menu.items, item.variants, vid, menu.customizationRules);
  const conf = (counts) => resolveStandardItemConfiguration({ item, variants: item.variants, selectedVariantId: vid, defaultVariantId: item.defaultVariantId, resolvedIngredients: ing, selectedIngredientCounts: counts, selectedAddons: {}, selectedSauceCounts: {}, comboSides: [], comboDrinks: [], isComboEligibleCategory: false, comboType: "none" });
  return { ing, conf };
};
const drinkSlot = (b) => b.bundle.slots.find((s) => s.label === "Drink");

test("Cane's opens in the staged preview with its own section order", async () => {
  assert.ok(canes, "canes is in the staged catalog");
  const { createRestaurantMenu, groupRows, menuRows, defaultView } = await import("../lib/native/restaurantMenu.ts");
  const restaurantMenu = createRestaurantMenu("canes", menu.items);
  const view = defaultView(restaurantMenu);
  const groups = groupRows(restaurantMenu, menuRows(restaurantMenu, view).rows, view.sort, true, new Date("2026-12-05T12:00:00"));
  // A thin main menu takes the meal sections too (Cane's combos, Panda's protein meals).
  assert.deepEqual(groups.map((g) => g.title).sort(), [...(await import("../lib/menuSections/sectionRoles.ts")).mainSections(menu.categoryOrder), "Combos"].sort());
});

test("24 orderable items in 55 sizes, plus 5 combos and 6 Tailgates", () => {
  assert.equal(orderable.length, 24);
  assert.equal(orderable.reduce((n, i) => n + (i.variants?.length || 1), 0), 55);
  assert.equal(bundles.filter((b) => b.category === "Combos").length, 5);
  assert.equal(bundles.filter((b) => b.category === "Tailgates").length, 6);
});

test("every combo and Tailgate resolves, and the card total = the picker's default total", () => {
  assert.equal(bundles.length, 11);
  for (const b of bundles) {
    const slots = resolveBundleSlots(b.bundle, menu.items);
    for (const slot of slots) assert.equal(slot.resolved.length, slot.options.reduce((n, o) => n + (o.variantIds?.length || 1), 0), `${b.name}: ${slot.label} resolves every option`);
    assert.equal(bundleTotal(slots, defaultBundleSelection(b.bundle.slots)).calories, b.nutrition.calories, b.name);
  }
});

test("combo food totals without the drink: Box 1280, 3 Finger 1050, Caniac 1830, Sandwich 1130, Kids 640", () => {
  const expected = { "The Box Combo": 1280, "The 3 Finger Combo": 1050, "The Caniac Combo": 1830, "The Sandwich Combo": 1130, "The Kids Combo": 640 };
  for (const [name, food] of Object.entries(expected)) {
    const b = byName(name);
    const slots = resolveBundleSlots(b.bundle, menu.items);
    const noDrink = { ...defaultBundleSelection(b.bundle.slots), [drinkSlot(b).id]: {} };
    assert.equal(bundleTotal(slots, noDrink).calories, food, name);
    const water = setChoice(noDrink, drinkSlot(b).id, "canes-bottled-water");
    assert.equal(bundleTotal(slots, water).calories, food, `${name} with water`);
  }
});

test("Extra Cane's Sauce adds 190 per cup in every combo that offers it, and on the Chicken Sandwich", () => {
  for (const b of bundles) {
    const extra = b.bundle.slots.find((s) => s.label === "Extra Cane's Sauce");
    if (!extra) continue;
    assert.equal(extra.kind, "addon", b.name);
    const slots = resolveBundleSlots(b.bundle, menu.items);
    const base = defaultBundleSelection(b.bundle.slots);
    assert.deepEqual(base[extra.id], {}, `${b.name}: no extra sauce by default`);
    const one = stepCount(base, extra, "canes-cane-s-sauce", 1);
    assert.equal(bundleTotal(slots, one).calories, b.nutrition.calories + 190, b.name);
  }
  const item = byName("Chicken Sandwich");
  const { ing, conf } = setup(item);
  const sauce = ing.find((i) => i.label === "Cane's Sauce");
  assert.equal(conf({}).nutrition.calories, 810);
  assert.equal(conf({ [sauce.id]: 2 }).nutrition.calories, 810 + 190);
  assert.equal(conf({ [sauce.id]: 0 }).nutrition.calories, 810 - 190);
});

test("no ice options anywhere", () => {
  const text = JSON.stringify(menu).toLowerCase();
  assert.ok(!/\bice\b|no ice|light ice|extra ice/.test(text.replace(/"(source|sourceurl|nutritionsourceattribution)":"[^"]*"/g, "")));
  for (const i of menu.items) for (const v of i.variants ?? []) assert.ok(!/ice/i.test(v.label), `${i.name} ${v.label}`);
});

test("missing macros are never shown as 0", () => {
  const problems = [];
  const check = (where, n) => {
    if (!n) return;
    for (const [k, v] of Object.entries(n)) if (v === 0 && k !== "transFat" && n.calories > 0 && ["protein", "carbs", "totalFat"].every((m) => n[m] === 0)) problems.push(`${where}: ${k}=0 on a ${n.calories} cal item`);
    if (typeof n.calories !== "number" || !Number.isFinite(n.calories)) problems.push(`${where}: calories ${n.calories}`);
  };
  for (const i of menu.items) { check(i.name, i.nutrition); for (const v of i.variants ?? []) check(`${i.name} ${v.label}`, v.nutrition); }
  for (const g of menu.ingredients) check(g.name, g.nutrition);
  for (const b of bundles) {
    const slots = resolveBundleSlots(b.bundle, menu.items);
    for (const slot of slots) for (const o of slot.resolved) for (const k of ["calories", "protein", "carbs", "totalFat"]) {
      const v = o.nutrition[k];
      if (v === undefined || Number.isNaN(v)) problems.push(`${b.name} ${o.id}: ${k} missing`);
    }
  }
  assert.deepEqual(problems, []);
});

test("click-through: every Cane's item, size and edit gives a real total and a cart label that reads back", () => {
  const problems = [];
  for (const item of orderable) {
    for (const v of item.variants ?? [{ id: undefined, nutrition: item.nutrition }]) {
      const { ing, conf } = setup(item, v.id);
      const base = conf({}).nutrition.calories;
      if (Math.abs(base - v.nutrition.calories) > 10) problems.push(`${item.name} ${v.label ?? ""}: page ${base} vs card ${v.nutrition.calories}`);
      const tabs = ((v.id && item.customizationByVariantId?.[v.id]) || item.customization)?.ingredientCategories ?? [];
      const editable = ing.filter((g) => tabs.some((t) => t.ingredients.includes(g.id)));
      for (const g of editable) for (const c of hasEasyPortion(g) ? portionOptions(g).map((o) => o.count) : [0, 1, ...(g.maxQuantity >= 2 ? [2] : [])].filter((c) => c >= (g.minQuantity ?? 0))) {
        const picked = conf({ [g.id]: c });
        if (!Number.isFinite(picked.nutrition.calories) || picked.nutrition.calories < 0) problems.push(`${item.name} ${g.label}=${c}: ${picked.nutrition.calories}`);
        if (c === g.defaultCount) continue;
        const back = getSelectedIngredientCountsFromCustomizations(ing, getCustomizationLabels(picked.customizations))[g.id] ?? g.defaultCount;
        if (back !== c) problems.push(`${item.name} ${g.label}=${c}: cart reads back ${back}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("every combo offers Extra Cane's Sauce (starts at 0, +190 cal each), like Cane's ordering site", () => {
  const combos = bundles.filter((b) => b.bundle.slots.some((s) => s.kind === "fixed" && s.options.some((o) => o.itemId === "canes-cane-s-sauce")));
  assert.ok(combos.length >= 4);
  for (const b of combos) {
    const slots = resolveBundleSlots(b.bundle, menu.items);
    const extra = slots.find((s) => s.label === "Extra Cane's Sauce");
    assert.equal(extra?.kind, "addon", b.name);
    const start = defaultBundleSelection(slots);
    const more = stepCount(start, extra, "canes-cane-s-sauce", 1);
    assert.equal(Math.round(bundleTotal(slots, more).calories - bundleTotal(slots, start).calories), 190, b.name);
  }
});

test("fixed combo parts can be taken out (no fries), never added past what the combo includes", () => {
  const box = byName("The Box Combo");
  const slots = resolveBundleSlots(box.bundle, menu.items);
  const fries = slots.find((s) => s.label === "Fries");
  const start = defaultBundleSelection(slots);
  const none = stepCount(start, fries, fries.options[0].itemId, -1);
  assert.ok(bundleTotal(slots, none).calories < bundleTotal(slots, start).calories);
  assert.deepEqual(stepCount(start, fries, fries.options[0].itemId, 1), start);
});
