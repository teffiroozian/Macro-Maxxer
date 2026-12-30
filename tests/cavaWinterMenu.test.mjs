import test from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";
const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { menu } = getImportedRestaurant("cava");
const item = (name) => menu.items.find((i) => i.name === name);

test("CAVA's winter items carry the numbers printed in its winter guide", () => {
  for (const [name, calories, protein, carbs, totalFat] of [
    ["Harissa Chicken Power Bowl", 620, 25, 43, 40], ["Spicy Lamb + Sweet Potato", 650, 27, 63, 34],
    ["Glazed Salmon + Rice", 770, 37, 55, 46], ["Garlic Ranch Pita Chips", 290, 10, 42, 9],
  ]) {
    const n = item(name).nutrition;
    assert.deepEqual([n.calories, n.protein, n.carbs, n.totalFat], [calories, protein, carbs, totalFat], name);
  }
});

test("sweet potatoes, Urfa Tahini Caesar and pita crisps are in every build-your-own; editing a winter bowl never goes below zero", () => {
  const labels = (group) => group.options.flatMap((o) => [o.label, ...(o.groups ?? []).filter((g) => /^mains-/.test(g.id)).flatMap(labels)]);
  for (const id of menu.experience.builderItemIds) {
    const all = menu.items.find((i) => i.id === id).orderingPlan.groups.flatMap(labels);
    assert.equal(all.filter((l) => l === "Roasted White Sweet Potatoes").length, id === "cava-kids-meal" ? 1 : 2, id);
    for (const label of ["Urfa Tahini Caesar", "Pita Crisps"]) assert.ok(all.includes(label), `${id} ${label}`);
  }
  for (const name of ["Harissa Chicken Power Bowl", "Spicy Lamb + Sweet Potato", "Glazed Salmon + Rice"]) {
    const [plan] = item(name).additionalOrderingPlans;
    for (const key of ["calories", "protein", "carbs", "totalFat", "sodium"]) {
      const left = plan.groups.reduce((n, g) => n - g.options[0].effect.nutrition[key], plan.baseNutrition[key]);
      assert.ok(left >= 0, `${name} ${key} ${left}`);
    }
  }
});

test("Braised Lamb and Harissa BBQ Pita Chips, ended with the winter menu, are gone from the menu and every builder", () => {
  const labels = (group) => group.options.flatMap((o) => [o.label, ...(o.groups ?? []).flatMap(labels)]);
  assert.equal(item("Harissa Bbq Pita Chips"), undefined);
  assert.ok(!menu.ingredients.some((i) => i.name === "Braised Lamb"));
  for (const id of menu.experience.builderItemIds) {
    const groups = menu.items.find((i) => i.id === id).orderingPlan.groups, all = groups.flatMap(labels);
    for (const label of ["Braised Lamb", "Harissa BBQ Pita Chips"]) assert.ok(!all.includes(label), `${id} ${label}`);
    assert.ok(all.includes("Spicy Lamb Meatballs"), id);
  }
});
