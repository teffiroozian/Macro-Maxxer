import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { getCategoryIcon } = await import("../data/menuCategoryIcons.ts");
const published = JSON.parse(readFileSync(new URL("../lib/restaurantImports/published.json", import.meta.url), "utf8"));
const fallback = getCategoryIcon("");

test("every section of every published restaurant has its own icon, never the plain fork and knife", () => {
  const missing = [];
  for (const { entry, menu } of published.restaurants) {
    const sections = new Set(menu.items.flatMap((item) => item.categories ?? [item.category]).filter(Boolean));
    for (const section of sections) if (getCategoryIcon(section) === fallback) missing.push(`${entry.id}: ${section}`);
  }
  assert.deepEqual(missing, []);
});

test("a new section name gets the icon its words suggest", () => {
  assert.equal(getCategoryIcon("Value Deals"), getCategoryIcon("deals"));
  assert.equal(getCategoryIcon("Kids Combos"), getCategoryIcon("kids"));
  assert.equal(getCategoryIcon("Iced Drinks"), getCategoryIcon("drinks"));
});
