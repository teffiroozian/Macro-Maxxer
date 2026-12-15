// In-N-Out's nutrition page: one panel per item, with a <dl> per size or version. The app stores which list (1st, 2nd …)
// each number came from, but lists move when an item is added, so versions match on the item's name and serving instead.
import { decode, text } from "../lib.mjs";
const num = s => { const n = parseFloat(String(s).replace(/[<,]/g, "")); return Number.isFinite(n) ? n : null; };
const FIELD = { "Total Calories": "calories", Protein: "protein", "Total Carbohydrates": "carbs", "Total Fat": "totalFat" };
const norm = s => decode(s).toLowerCase().replace(/[®™*.']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export async function panels() {
  const html = await text("https://www.in-n-out.com/menu/nutrition-info"), out = new Map();
  for (const part of html.split(/<header>/).slice(1)) {
    const name = /<h2>([^<]+)<\/h2>/.exec(part)?.[1]; if (!name) continue;
    const lists = [...part.matchAll(/<dl>([\s\S]*?)<\/dl>/g)].map(m => {
      const n = {};
      for (const [, k, v] of m[1].matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([^<]*)<\/dd>/g)) { if (FIELD[k.trim()]) n[FIELD[k.trim()]] = num(v); else if (/Serving/.test(k)) n.serving = decode(v).trim(); }
      return n;
    });
    if (lists.length) out.set(norm(name), lists);
  }
  return out;
}
export default async function (app, { compare, name }) {
  const live = await panels(), items = [];
  for (const a of app.items) {
    const lists = live.get(norm(a.name)); if (!lists) continue;
    const oz = l => /^(\d+(?:\.\d+)?) fl oz/.exec(l)?.[1];
    const pick = (v, i) => { const o = oz(v.label); return (o && lists.find(l => parseFloat(l.serving) === +o && /oz/i.test(l.serving))) || lists[i]; };
    items.push({ ...a, nutrition: lists[0], variants: (a.variants ?? []).map((v, i) => ({ ...v, nutrition: pick(v, i) })) });
  }
  return { ...compare(name, app, { items }), coverage: `${items.length} of ${app.items.length} app items found on the nutrition page` };
}
