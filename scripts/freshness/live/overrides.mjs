// Numbers Tef approved by hand (docs/rules/nutrition-override.md) are applied again on every import, so a plain
// comparison cannot show what the restaurant itself prints now. This reads that from the fresh evidence. `known` is the
// restaurant's number when the override was approved: if it moves, the override needs another look.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
const load = (work, id, f) => { const p = join(work, `data/restaurants/staging/${id}/evidence/${f}`); return existsSync(p) ? readFileSync(p, "utf8") : null; };
const find = (o, test, out = []) => { if (Array.isArray(o)) for (const x of o) find(x, test, out); else if (o && typeof o === "object") { if (test(o)) out.push(o); for (const x of Object.values(o)) find(x, test, out); } return out; };
export default {
  mod(work) {
    const table = JSON.parse(load(work, "mod", "nutrition-table.json"));
    return [["Caesar", 428, 660], ["Italian Chop", 375, 470], ["Garden", 125, 170]].map(([name, known, ours]) =>
      ({ item: `${name}, Regular`, now: find(table, o => o.name === name && o.values?.calories)[0]?.values.calories.value ?? null, known, ours: `${ours} cal`, unit: "cal" }));
  },
  bk(work) {
    const e = JSON.parse(load(work, "bk", "nutrition-explorer.json"));
    return [[4, 4, 0], [6, 6, 1], [10, 11, 2], [20, 21, 5]].flatMap(([pc, known, ours]) => {
      const hit = find(e, o => o.nutrition && new RegExp(`^${pc} ?pc.*nuggets$`, "i").test(typeof o.name === "string" ? o.name : o.name?.locale ?? ""))[0];
      return hit ? [{ item: `${pc} pc nuggets, fiber`, now: Math.round(hit.nutrition.fiber), known, ours: `${ours} g`, unit: "g" }] : [];
    });
  },
  "chick-fil-a"(work) {
    const csv = load(work, "chick-fil-a", "nutrition.csv").split("\n");
    return [["Buttery Biscuit", 350, 290], ["English Muffin", 200, 140]].map(([name, known, ours]) =>
      ({ item: name, now: Number(csv.find(l => l.split(",")[2] === name)?.split(",")[4] ?? NaN) || null, known, ours: `${ours} cal`, unit: "cal" }));
  },
  tacobell(work) {
    const pages = JSON.parse(load(work, "tacobell", "item-pages.json"));
    return [["Flamin' Hot® Mini Taco Salad", 0, 430], ["Flamin' Hot® Grilled Cheese Burrito", 0, 720]].map(([name, known, ours]) =>
      { const p = find(pages, o => o.name === name && o.calories !== undefined)[0]; return { item: name, now: p ? Number(p.calories) : null, known, ours: `${ours} cal`, unit: "cal" }; });
  },
};
