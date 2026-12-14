import test from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";
const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { evaluateOrdering, validateOrderingPlan } = await import("../lib/ordering/evaluate.ts");
const { getOrderingStartingSummary } = await import("../lib/ordering/presentation.ts");
const { getRestaurantData } = await import("../lib/restaurants.ts");

const menu = getImportedRestaurant("mod").menu;
const builder = (id) => menu.items.find((item) => item.id === id);

test("MOD gets Build Your Own Pizza, Mini Pizza and Salad, opened in the shared builder", async () => {
  const data = await getRestaurantData("mod");
  assert.equal(data.hasBuildYourOwn, true);
  assert.deepEqual(data.experience.builderItemIds.sort(), ["mod-build-your-own-mini-pizza", "mod-build-your-own-pizza", "mod-build-your-own-salad"]);
  for (const id of data.experience.builderItemIds) {
    assert.deepEqual(validateOrderingPlan(builder(id).orderingPlan), [], id);
    assert.ok(getOrderingStartingSummary(builder(id)), id);
  }
});

test("the default pizza is MOD's own One Topping Regular 11\" minus the pepperoni: 602 - 50 = 552", () => {
  const result = evaluateOrdering(builder("mod-build-your-own-pizza").orderingPlan, {});
  assert.deepEqual(result.errors, []);
  assert.equal(Math.round(result.nutrition.calories), 552);
  const crusts = builder("mod-build-your-own-pizza").orderingPlan.groups[0];
  assert.deepEqual(crusts.options.map((o) => o.label), ['Classic Thin 11"', 'Extra Thick 11"', 'Cauliflower 11"', 'Gluten-Friendly 11"']);
});

test("adding a part adds MOD's own number for it", () => {
  const plan = builder("mod-build-your-own-pizza").orderingPlan;
  const meats = plan.groups.find((g) => g.label === "Meats");
  const pepperoni = meats.options.find((o) => o.label === "Pepperoni");
  const base = evaluateOrdering(plan, {}).nutrition.calories;
  const path = `/${encodeURIComponent(meats.id)}/${encodeURIComponent(pepperoni.id)}`;
  const withPepperoni = evaluateOrdering(plan, { [path]: 1 });
  assert.equal(Math.round(withPepperoni.nutrition.calories - base), 50);
});

test("Sweetgreen's Create Your Own is a builder; the 0-calorie placeholder is hidden", async () => {
  const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
  const items = getImportedRestaurant("sweetgreen").menu.items;
  const builder = items.find((i) => i.id === "sweetgreen-build-your-own");
  assert.ok(builder?.orderingPlan);
  assert.deepEqual(builder.orderingPlan.groups.map((g) => g.label), ["Bases", "Toppings", "Premiums", "Dressings", "Bread"]);
  assert.equal(items.find((i) => i.id === "sweetgreen-create-your-own").sourceOnly, true);
});
