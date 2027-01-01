import assert from "node:assert/strict";
import test from "node:test";
import { getImportedRestaurant } from "../lib/restaurantImports/catalog.ts";
import { getPrimaryMenuCategory } from "../lib/menuSections/memberships.ts";
import { isCateringCategory } from "../lib/menuSections/sectionRoles.ts";

const find = (id, name) => getImportedRestaurant(id).menu.items.find((item) => item.name === name);

test("food for two or more leaves the menu but stays in the data for saved meals", () => {
  for (const [id, name] of [
    ["wingstop", "100 Classic Wings"], ["wingstop", "Watch Party Bundle"], ["wingstop", "Boneless Meal Deal"],
    ["panera", "Entertaining Assortment"], ["panera", "Family Feast"], ["tacobell", "Taco Party Pack"], ["tacobell", "Meal for 2"],
    ["tacobell", "Taco & Burrito Cravings Pack"], ["canes", "25-Finger Tailgate"], ["habit", "Classic Family CharBox"],
    ["daves-hot-chicken", "Hot Box - Sliders"], ["daves-hot-chicken", "2 for $22 Bundle"], ["bk", "Single Mix n' Match"], ["wendys", "Nuggs Party Pack"],
  ]) assert.equal(find(id, name)?.sourceOnly, true, `${id}: ${name}`);
  for (const id of ["wingstop", "panera", "tacobell", "canes", "habit", "daves-hot-chicken", "bk", "wendys", "sweetgreen"]) {
    const left = getImportedRestaurant(id).menu.items.filter((item) => !item.sourceOnly && isCateringCategory(getPrimaryMenuCategory(item)));
    assert.deepEqual(left.map((item) => item.name), [], id);
  }
});

test("one-person meals stay, and ones filed with group food move to their own section", () => {
  for (const [id, name] of [
    ["wingstop", "10 pc Classic Combo"], ["canes", "The Caniac Combo"], ["wendys", "Biggie Bundle"], ["tacobell", "Classic Luxe Box™"],
    ["bk", "Duo"], ["bk", "Trio"], ["panera", "You Pick Two"],
  ]) assert.ok(find(id, name) && !find(id, name).sourceOnly, `${id}: ${name}`);
  for (const [id, name, section] of [
    ["panera", "Ham & Cheddar Sandwich", "sandwiches"], ["panera", "Asian Sesame Salad", "salads"], ["panera", "Fuji Apple Salad", "salads"],
    ["daves-hot-chicken", "10 pc. Cauli Tender Bites", "not chicken (cauli)"],
  ]) {
    assert.ok(!find(id, name).sourceOnly, name);
    assert.equal(getPrimaryMenuCategory(find(id, name)), section, name);
  }
});
