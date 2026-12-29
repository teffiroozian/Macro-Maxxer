import test from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";
const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { evaluateOrdering, validateOrderingPlan } = await import("../lib/ordering/evaluate.ts");
const { getOrderingStartingSummary } = await import("../lib/ordering/presentation.ts");
const { getRestaurantData } = await import("../lib/restaurants.ts");

const menu = getImportedRestaurant("panda-express").menu;
const item = (id) => menu.items.find((entry) => entry.id === id);
const path = (...ids) => `/${ids.map(encodeURIComponent).join("/")}`;

test("Panda's Bowl, Plate and Bigger Plate are build-your-own; parts leave the menu", async () => {
  const data = await getRestaurantData("panda-express");
  assert.deepEqual([...data.experience.builderItemIds].sort(), ["panda-express-build-bigger-plate", "panda-express-build-bowl", "panda-express-build-plate"]);
  for (const id of data.experience.builderItemIds) {
    assert.deepEqual(validateOrderingPlan(item(id).orderingPlan), [], id);
    assert.ok(getOrderingStartingSummary(item(id)), id);
  }
  const shown = new Set(data.experience.standardItemIds);
  for (const id of ["panda-express-the-original-orange-chicken", "panda-express-chow-mein", "panda-express-plate", "panda-express-chow-mein-kids-size", "panda-express-water"]) {
    assert.equal(shown.has(id), false, id);
  }
  for (const id of ["panda-express-double-protein-plate", "panda-express-the-original-orange-chicken-cub-meal", "panda-express-chicken-egg-roll"]) {
    assert.equal(shown.has(id), true, id);
  }
});

test("a Plate with rice and two Orange Chicken matches Panda's own Plate bundle (1,690 cal)", () => {
  const plan = item("panda-express-build-plate").orderingPlan;
  const result = evaluateOrdering(plan, {
    [path("base", "one")]: 1,
    [path("base", "one", "base-one", "panda-express-white-steamed-rice")]: 1,
    [path("entrees", "panda-express-the-original-orange-chicken")]: 2,
  });
  assert.deepEqual(result.errors, []);
  assert.equal(Math.round(result.nutrition.calories), item("panda-express-plate").nutrition.calories);
});

test("half and half uses Panda's half portions", () => {
  const plan = item("panda-express-build-bowl").orderingPlan;
  const result = evaluateOrdering(plan, {
    [path("base", "half-and-half")]: 1,
    [path("base", "half-and-half", "base-halves", "panda-express-chow-mein")]: 1,
    [path("base", "half-and-half", "base-halves", "panda-express-super-greens")]: 1,
    [path("entrees", "panda-express-broccoli-beef")]: 1,
  });
  assert.deepEqual(result.errors, []);
  const expected = ["panda-express-chow-mein-half", "panda-express-super-greens-half", "panda-express-broccoli-beef"].reduce((sum, id) => sum + item(id).nutrition.calories, 0);
  assert.equal(Math.round(result.nutrition.calories), Math.round(expected));
});

test("Brisket and Salmon can be picked in every size, as on Panda's order page, and mark the build as an estimate", () => {
  for (const [size, count] of [["bowl", 1], ["plate", 2], ["bigger-plate", 3]]) {
    const plan = item(`panda-express-build-${size}`).orderingPlan;
    for (const [id, calories] of [["panda-express-cantonese-bbq-brisket", 410], ["panda-express-grilled-mandarin-salmon", 190], ["panda-express-broccoli-beef", 190]]) {
      const result = evaluateOrdering(plan, {
        [path("base", "one")]: 1,
        [path("base", "one", "base-one", "panda-express-super-greens")]: 1,
        [path("entrees", id)]: count,
      });
      assert.deepEqual(result.errors, [], `${size} ${id}`);
      assert.equal(result.nutrition.calories, 180 + calories * count, `${size} ${id}`);
      assert.equal(result.nutritionEvidence.some((e) => e.estimated), id !== "panda-express-broccoli-beef", `${size} ${id}`);
      // Salmon's sodium is not published: the total leaves it blank instead of counting it as 0.
      assert.equal(result.nutrition.sodium === undefined, id === "panda-express-grilled-mandarin-salmon", `${size} ${id} sodium`);
    }
  }
});
