import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { matchFoodIcon, ingredientIcon, FOOD_ICON_FALLBACK } from "../lib/foodIcons.ts";

const json = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const names = new Set();
for (const r of json("tests/fixtures/first-launch/staged-preview.json").restaurants) for (const i of r.menu.ingredients ?? []) names.add(i.name);
for (const f of ["chipotle", "chickfila"]) {
  const d = json(`data/restaurants/${f}.json`);
  for (const i of d.ingredients ?? d.menu?.ingredients ?? []) names.add(i.name);
  // Add-on groups (sauce packets, condiments, dressings) point at menu items.
  const items = new Map((d.items ?? []).map((i) => [i.id, i.name]));
  for (const g of Object.values(d.addonGroups ?? {})) for (const id of g.itemIds ?? []) names.add(items.get(id) ?? id);
}

test("every known ingredient name gets a shared icon whose file exists", () => {
  const missing = [...names].filter((n) => !matchFoodIcon(n));
  assert.deepEqual(missing, []);
  for (const n of names) assert.ok(existsSync(new URL(`../public${matchFoodIcon(n)}`, import.meta.url)), n);
});

test("specific names beat the general word in them", () => {
  const icon = (n) => matchFoodIcon(n)?.replace("/icons/food/", "").replace(".svg", "");
  assert.equal(icon("Crinkle Cut Pickles"), "pickles");
  assert.equal(icon("Salt-Brined Pickles"), "pickles");
  assert.equal(icon("Applewood Smoked Bacon"), "bacon");
  assert.equal(icon("Potato Bun"), "bun");
  assert.equal(icon("Crispy Chicken Patty"), "crispy-chicken");
  assert.equal(icon("Honey Mustard Dipping Sauce"), "sauce-honey-mustard");
  assert.equal(icon("Creamy Jalapeño Sauce"), "sauce-spicy-mayo");
  assert.equal(icon("Jalapeño Peppers"), "jalapeno");
  assert.equal(icon("Pickled Onions"), "red-onion");
});

test("unknown names fall back to the dot", () => {
  assert.equal(ingredientIcon("Mystery Thing"), FOOD_ICON_FALLBACK);
});
