// Icon coverage per restaurant: `npm run icons:report` (add --all to list every name).
// exact = the name's key is drawn; fallback = shown with a parent icon (the to-draw list);
// none = colored dot. Run it after every restaurant import.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { foodIconKey, drawnIconKey } from "../../lib/foodIcons.ts";

const json = (p) => JSON.parse(readFileSync(p, "utf8"));
const byRestaurant = new Map();
const add = (r, name) => { if (name) (byRestaurant.get(r) ?? byRestaurant.set(r, new Set()).get(r)).add(name); };
const addMenu = (r, menu) => {
  for (const i of menu.ingredients ?? []) add(r, i.name);
  const items = new Map((menu.items ?? []).map((i) => [i.id, i.name]));
  for (const g of Object.values(menu.addonGroups ?? {})) for (const id of g.itemIds ?? []) add(r, items.get(id));
};
for (const r of json("tests/fixtures/first-launch/staged-preview.json").restaurants) addMenu(r.entry.id, r.menu);
for (const f of ["chipotle", "chickfila"]) { const d = json(`data/restaurants/${f}.json`); addMenu(f, d.menu ?? d); }
const mcd = "data/restaurants/mcdonalds/customization/generated/";
if (existsSync(mcd)) for (const f of readdirSync(mcd).filter((f) => !f.includes("report"))) {
  for (const m of readFileSync(mcd + f, "utf8").matchAll(/"name":\s*"([^"]+)"/g)) add("mcdonalds", m[1]);
}
const sbx = "data/restaurants/starbucks/generated/component-inventory.json";
if (existsSync(sbx)) for (const c of json(sbx).components) add("starbucks", c.name);

const all = process.argv.includes("--all");
let totals = { exact: 0, fallback: 0, none: 0 };
for (const [r, names] of byRestaurant) {
  const rows = { exact: [], fallback: [], none: [] };
  for (const n of names) {
    const key = foodIconKey(n);
    const drawn = key && drawnIconKey(key);
    if (!key) { if (!/^(extra|remove) (for|from) /i.test(n)) rows.none.push(n); }
    else if (drawn === key) rows.exact.push(`${n} -> ${key}`);
    else rows.fallback.push(`${n} -> ${key} (shows ${drawn ?? "dot"})`);
  }
  for (const k of Object.keys(totals)) totals[k] += rows[k].length;
  console.log(`\n${r}: ${rows.exact.length} exact, ${rows.fallback.length} fallback, ${rows.none.length} no icon`);
  for (const l of rows.fallback) console.log(`  fallback  ${l}`);
  for (const l of rows.none) console.log(`  no icon   ${l}`);
  if (all) for (const l of rows.exact) console.log(`  exact     ${l}`);
}
console.log(`\nAll: ${totals.exact} exact, ${totals.fallback} fallback, ${totals.none} no icon`);
