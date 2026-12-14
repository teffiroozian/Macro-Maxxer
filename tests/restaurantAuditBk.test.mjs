import test from "node:test";
import assert from "node:assert/strict";

// Burger King audit (2026-12-12): rules that apply to every restaurant.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { createRestaurantMenu, featuredPicks } = await import("../lib/native/restaurantMenu.ts");
const { resolveComboSideOptions, resolveComboDrinkOptions } = await import("../lib/comboMeals.ts");
const { isMainCategory } = await import("../lib/menuSections/sectionRoles.ts");

const menu = getImportedRestaurant("bk").menu;

test("BK main menu is found from section names: burgers, chicken & fish and breakfast only", () => {
  const restaurantMenu = createRestaurantMenu("bk", menu.items);
  assert.deepEqual([...restaurantMenu.main.ids].sort(), ["breakfast", "burgers", "chicken & fish"]);
  assert.ok(restaurantMenu.presets.find((p) => p.id === "drinks")?.ids.includes("drinks & coffee"), "Drinks chip filled by name");
  assert.ok(restaurantMenu.presets.find((p) => p.id === "sides")?.ids.includes("sides"), "Sides chip filled by name");
});

test("BK lowest calorie entrée is a real entrée, never the Soft Serve Cup", () => {
  const pick = featuredPicks(createRestaurantMenu("bk", menu.items)).find((p) => p.reason === "calories");
  assert.ok(pick, "a lowest-calorie pick exists");
  assert.doesNotMatch(pick.item.name, /soft serve|sundae|shake|pie|cookie/i);
});

test("section roles: sweets, meals, kids and group orders are not main menu", () => {
  for (const id of ["sweets", "kids' meals", "bundles", "combos", "family charboxes", "feed a crowd", "frosty", "shakes & desserts"]) assert.equal(isMainCategory(id), false, id);
  for (const id of ["burgers", "chicken & fish", "breakfast", "tacos", "salads", "protein bowls", "specialty pizzas"]) assert.equal(isMainCategory(id), true, id);
});

test("Whopper versions that are only the default plus offered add-ons are dropped", () => {
  for (const name of ["Whopper", "Double Whopper", "Triple Whopper", "Whopper Jr.", "Double Whopper Jr."]) {
    const item = menu.items.find((i) => i.name === name);
    assert.deepEqual(item.variants.map((v) => v.label), ["Regular"], name);
    assert.deepEqual(Object.keys(item.ingredientsByVariantId), [item.defaultVariantId], name);
    const addOns = item.customizationByVariantId[item.defaultVariantId].ingredientCategories.find((c) => c.name === "Add-ons");
    assert.ok(addOns.ingredients.some((id) => /american-cheese/.test(id)) && addOns.ingredients.some((id) => /bacon/.test(id)), `${name}: cheese and bacon still addable`);
  }
});

test("combo sides and drinks start at Medium", () => {
  const whopper = menu.items.find((i) => i.name === "Triple Whopper");
  const sides = resolveComboSideOptions("bk", whopper, menu.items);
  const drinks = resolveComboDrinkOptions("bk", whopper, menu.items);
  const label = (option) => option.variants?.find((v) => v.id === option.defaultVariantId)?.label;
  assert.equal(label(sides.find((s) => s.name === "French Fries")), "Medium");
  assert.equal(label(drinks.find((d) => d.name === "Coca-Cola")), "Medium");
});

test("nugget fiber is BK's 2022 guide, marked Estimated (BK's site says 1 g per nugget)", () => {
  const nuggets = menu.items.find((i) => i.id === "bk-chicken-nuggets");
  assert.deepEqual(nuggets.variants.map((v) => [v.label, v.nutrition.fiber, v.nutritionEstimated]), [["4 Pc.", 0, true], ["10 Pc.", 2, true], ["20 Pc.", 5, true]]);
  assert.equal(menu.items.find((i) => i.id === "bk-6-pc-chicken-nuggets-em-99394").nutrition.fiber, 1);
  const pick = featuredPicks(createRestaurantMenu("bk", menu.items)).find((p) => p.reason === "fiber");
  assert.doesNotMatch(pick?.item.name ?? "", /nugget/i);
});
