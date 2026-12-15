// Items on a live menu that the app leaves out because the restaurant published no numbers for them ("waiting" in
// data/freshness/app-known-diffs.json). Looks each one up in the evidence the monthly check just read, and returns
// the ones that now have calories. Numbers are only pointed at: adding the item is still a refresh of that restaurant.
import { readFileSync } from "node:fs";
import { join } from "node:path";
const read = (work, id, f) => JSON.parse(readFileSync(join(work, `data/restaurants/staging/${id}/evidence/${f}`), "utf8"));
// Every live row as { name, calories }, where each restaurant publishes its numbers.
const ROWS = {
  starbucks: work => read(work, "starbucks", "menu.json").responses.flatMap(r => (r.response.products ?? []).flatMap(p =>
    (p.sizes ?? []).map(s => ({ name: p.name, label: `${p.name}, ${s.name}`, calories: s.nutrition?.calories?.displayValue })))),
  "daves-hot-chicken": work => ["pdf-rows.json", "pdf-drinks-rows.json"].flatMap(f => read(work, "daves-hot-chicken", f).rows.map(r => ({ name: r.name, label: r.name, calories: r.values?.calories?.value }))),
  // Its guide lists jalapenos only as a pizza or hoagie topping today. A row of their own among the sides and cups is the side cup.
  dominos: work => read(work, "dominos", "pdf-rows.json").rows.filter(r => /Sides|DIPPING CUPS/i.test(`${r.table}|${r.section}`)).map(r => ({
    name: /^(side (of )?|sliced )*jalape[nñ]os?( peppers?)?( \(?cup\)?)?$/i.test(r.name) ? "Side Jalapenos" : r.name, label: r.name, calories: r.values?.calories?.value })),
};
const words = s => s.toLowerCase().replace(/[®™©]/g, "").replace(/['’]/g, "").replace(/\([^)]*\)/g, " ").split(/[^a-z0-9]+/)
  .map(w => w.replace(/xes$/, "x").replace(/s$/, "")).filter(w => w && !["dave", "spicy", "the", "with", "w"].includes(w));
// A row is the item when it has every word of the item's name. "Not Chicken" versions only match each other.
const same = (item, row) => { const a = words(item), b = new Set(words(row)); return a.length > 0 && a.every(w => b.has(w)) && a.includes("not") === b.has("not"); };
export const canLookUp = id => id in ROWS;
export function nowPublished(id, items, work) {
  const rows = ROWS[id](work).filter(r => Number.isFinite(r.calories));
  if (!rows.length) throw new Error("no live rows to look in");
  return items.map(item => ({ item, rows: rows.filter(r => same(item, r.name)) })).filter(x => x.rows.length)
    .map(x => ({ item: x.item, found: x.rows.slice(0, 4).map(r => `${r.label}: ${r.calories} cal`) }));
}
