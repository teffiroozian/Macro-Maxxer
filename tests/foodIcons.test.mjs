import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { matchFoodIcon, ingredientIcon, FOOD_ICON_FALLBACK } from "../lib/foodIcons.ts";
import { sauceLidLabel, sauceLidSvg } from "../lib/sauceLid.ts";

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

test("Raising Cane's: every ingredient and item name gets a real icon", () => {
  const canes = json("tests/fixtures/first-launch/staged-preview.json").restaurants.find((r) => r.entry.id === "canes").menu;
  const all = [...canes.ingredients.map((i) => i.name), ...canes.items.filter((i) => !i.bundle).map((i) => i.name)];
  for (const n of all) {
    const icon = ingredientIcon(n);
    assert.notEqual(icon, FOOD_ICON_FALLBACK, n);
    assert.ok(icon.startsWith("data:image/svg+xml") || existsSync(new URL(`../public${icon}`, import.meta.url)), n);
  }
  const icon = (n) => matchFoodIcon(n)?.replace("/icons/food/", "").replace(".svg", "");
  const expected = {
    "Chicken Finger": "tenders", "Chicken Fingers (3)": "tenders", "Cane's Sauce": "sauce-canes", "Toasted Bun & Lettuce": "bun",
    "Crinkle-Cut Fries": "fries", "Combo Fries": "fries", "Kids Fries": "fries", "Texas Toast": "texas-toast", "Coleslaw": "cabbage",
    "Chicken Sandwich": "chicken-sandwich", "Ketchup": "sauce-ketchup", "Lemonade": "juice", "Sweet Tea": "iced-tea", "Unsweet Tea": "iced-tea",
    "Half Sweet Tea / Half Unsweet Tea": "iced-tea", "Half Sweet Tea / Half Lemonade": "iced-tea", "Half Unsweet Tea / Half Lemonade": "iced-tea",
    "Coca-Cola": "soda-cola", "Diet Coke": "soda-cola", "Coke Zero": "soda-cola", "Dr Pepper": "soda-cola", "Sprite": "soda-lemon-lime",
    "Barq's Root Beer": "soda-root-beer", "Fanta Orange": "soda-orange", "Hi-C Fruit Punch": "soda-fruit-punch",
    "Bottled Water": "water", "1% Milk": "milk-white", "Apple Juice": "juice",
  };
  for (const [n, id] of Object.entries(expected)) assert.equal(icon(n), id, n);
  // The new drink rules don't steal names they shouldn't.
  assert.equal(icon("French Toast Sticks"), "french-toast");
  assert.equal(icon("Coca-Cola Zero Sugar"), "soda-cola");
});

test("Five Guys: every ingredient and item name gets a real icon", () => {
  const fg = json("tests/fixtures/first-launch/staged-preview.json").restaurants.find((r) => r.entry.id === "fiveguys").menu;
  for (const n of [...fg.ingredients.map((i) => i.name), ...fg.items.map((i) => i.name)]) {
    const icon = ingredientIcon(n);
    assert.notEqual(icon, FOOD_ICON_FALLBACK, n);
    assert.ok(icon.startsWith("data:image/svg+xml") || existsSync(new URL(`../public${icon}`, import.meta.url)), n);
  }
  const icon = (n) => matchFoodIcon(n)?.replace("/icons/food/", "").replace(".svg", "");
  const expected = {
    Hamburger: "burger", "Little Bacon Cheeseburger": "burger", "Hot Dog": "hot-dog", "Bacon Cheese Dog": "hot-dog", "Egg & Bacon": "breakfast-sandwich",
    "Bacon, Egg & Cheese": "breakfast-sandwich", BLT: "bacon", "Beef Patties (2)": "patty", Milkshake: "shake-vanilla", "Grilled Mushrooms": "mushroom",
    Bananas: "banana", "Green Peppers": "roasted-veggies", Relish: "pickles", "Peanut Butter": "nuts", Coffee: "coffee", Chocolate: "syrup-chocolate",
    "Malt Vinegar": "sauce-vinaigrette", "Banana Peppers": "jalapeno", "Whopper": "patty", "Hamburger Patty": "patty",
  };
  for (const [n, id] of Object.entries(expected)) assert.equal(icon(n), id, n);
});

test("sauces get a sealed lid with their own name; Domino's dipping cups are round", () => {
  const svg = (n) => decodeURIComponent(ingredientIcon(n).replace("data:image/svg+xml;charset=utf-8,", ""));
  assert.match(svg("Honey BBQ Dipping Cup"), /<circle/);
  assert.doesNotMatch(svg("Cane's Sauce"), /<circle/);
  assert.match(svg("Cane's Sauce"), />CANE'S</);
  assert.equal(sauceLidLabel("Ranch Dipping Cup"), "RANCH");
  assert.equal(sauceLidLabel("Chick-fil-A® Sauce"), "CHICK-FIL-A");
  assert.equal(sauceLidLabel("Sauce"), "SAUCE");
  assert.match(sauceLidSvg("Sweet & Sour Sauce", "sweet-sour"), /SWEET &amp;/);
});
