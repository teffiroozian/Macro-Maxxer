// CAVA's Nutrition and Allergen Guide PDF (cava.com itself refuses automated visitors; the PDF's own host does not).
// Prints every curated bowl and pita, every build-your-own part (full and kids portions), sides and drinks by size.
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bytes } from "../lib.mjs";
// Winter 2026-27 guide (replaces KT6_26, which stays online at its old address). A new season = a new address: update it here.
export const URL = "https://assets.ctfassets.net/kugm9fp9ib18/6MogUPDXpVxP9BN37ZsK8C/0431e524827fed0e1b75dd9dba2969e2/WI_27_AN_MKTAN12018_NC.pdf";
const COLS = ["calories", "fatCalories", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "carbs", "fiber", "sugars", "protein"];
const SECTIONS = /^(CURATED BOWLS|CURATED PITAS|BASES|MAINS|KIDS MEAL|TOPPINGS|DIPS \+ SPREADS|DRESSINGS|SIDES|DRINKS)\*?$/;
export async function rows(url = URL) {
  const { buf } = await bytes(url), dir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
  const { getDocument } = await import(resolve(dir, "legacy/build/pdf.mjs"));
  const doc = await getDocument({ data: new Uint8Array(buf), standardFontDataUrl: resolve(dir, "standard_fonts") + "/", verbosity: 0 }).promise;
  const out = [];
  for (let p = 1, section = null; p <= doc.numPages; p++) {
    const lines = [];
    for (const i of (await (await doc.getPage(p)).getTextContent()).items) {
      if (!i.str.trim()) continue;
      const [x, y] = [i.transform[4], i.transform[5]], l = lines.find(l => Math.abs(l.y - y) <= 2.5);
      if (l) l.cells.push([x, i.str.trim()]); else lines.push({ y, cells: [[x, i.str.trim()]] });
    }
    lines.sort((a, b) => b.y - a.y);
    for (const l of lines) l.cells.sort((a, b) => a[0] - b[0]);
    const nameOf = l => l.cells.filter(c => c[0] < 170).map(c => c[1]).join(" ");
    for (const l of lines) {
      const nums = l.cells.filter(c => c[0] >= 170);
      if (!nums.length && SECTIONS.test(nameOf(l))) { section = nameOf(l).replace("*", ""); continue; }
      if (!section || nums.length !== COLS.length || nums.some(c => !/^<?[\d.,]+$/.test(c[1]))) continue;
      let name = nameOf(l);   // a two-line name sits just above and below its numbers
      if (!name) name = lines.filter(o => o !== l && Math.abs(o.y - l.y) <= 6 && !o.cells.some(c => c[0] >= 170)).map(nameOf).join(" ");
      out.push({ section, name, nutrition: Object.fromEntries(COLS.map((k, i) => [k, parseFloat(nums[i][1].replace(/[<,]/g, ""))])) });
    }
  }
  if (out.length < 90) throw new Error(`only ${out.length} rows read from CAVA's PDF: its layout changed`);
  return out;
}
const norm = s => s.toLowerCase().replace(/[®™*]/g, "").replace(/&/g, "+").replace(/\((\d+) ?oz\)/, "($1 oz)").replace(/\s+/g, " ").trim();
// App name → guide name, where they differ.
const ALIAS = { "unsweet tea": "black tea unsweetened", "fountain soda": "maine root soda (fountain)", "diet fountain soda": "maine root diet soda (fountain)", "bottled soda": "maine root soda (bottled)", "greyston blondie": "greyston chocolate chip blondie", "salted chocolate oat cookie": "whisked! salted dark chocolate oat cookie",
  "kids apple juice": "honest apple juice", "kids chocolate milk": "chocolate milk", "kids milk": "1% milk", "classic pita chips": "pita chips", "side pita": "whole pita", spinach: "baby spinach",
  "traditional hummus": "hummus", "roasted eggplant dip": "roasted eggplant" };
const PART = { Greens: "BASES", Grains: "BASES" };
export default async function (app, { compare, name }) {
  const guide = await rows(), used = new Set();
  const find = (n, sections) => { const t = ALIAS[norm(n)] ?? norm(n), hit = guide.find(g => (!sections || sections.includes(g.section)) && [t, `${t} bowl`, `${t} pita`].includes(norm(g.name))); if (hit) used.add(hit); return hit?.nutrition; };
  const composed = i => i.source?.generated?.nutrition?.method !== "published";
  const items = [], missing = [];
  for (const a of app.items) {
    if (composed(a)) continue;   // Build-your-own bowls, dip sides and water: built from the parts compared below
    const variants = (a.variants ?? []).map(v => { const oz = /\((\d+) oz/.exec(v.label)?.[1], size = /^\w+/.exec(v.label)[0]; return { ...v, nutrition: find(`${ALIAS[norm(a.name)] ?? a.name} - ${size} (${oz} oz)`) }; });
    const nutrition = variants.length ? variants.find(v => v.label === a.source.generated.menu.defaultVariant)?.nutrition ?? variants.at(-1).nutrition : find(a.name, a.category === "Drinks" ? null : ["CURATED BOWLS", "CURATED PITAS", "SIDES", "DRINKS"]);
    if (!nutrition || variants.some(v => !v.nutrition)) { missing.push(a.name); continue; }
    items.push({ ...a, nutrition, variants });
  }
  // Parts: the app keeps full, half and kids portions of one name; a printed portion is compared with its closest printed row.
  const printed = (app.ingredients ?? []).filter(i => i.source?.generated?.nutrition?.method === "published"), parts = [], noPart = [];
  for (const i of printed) {
    const n = ALIAS[norm(i.name)] ?? norm(i.name), hits = guide.filter(g => [n, `kids ${n}`, `kids ${n.replace("grilled chicken", "chicken")}`].includes(norm(g.name)) && g.section !== "DRINKS");
    hits.forEach(h => used.add(h));
    const best = hits.sort((a, b) => Math.abs(a.nutrition.calories - i.nutrition.calories) - Math.abs(b.nutrition.calories - i.nutrition.calories))[0];
    if (best) parts.push({ ...i, nutrition: best.nutrition }); else noPart.push(i.name);
  }
  const direct = app.items.filter(a => !composed(a)).length;
  return { ...compare(name, app, { items, ingredients: parts }), unmatched: missing.length,
    coverage: `the PDF prints ${guide.length} rows: ${items.length} of ${direct} directly published app items and ${parts.length} of ${printed.length} printed parts matched${missing.length || noPart.length ? ` (not found: ${[...missing, ...noPart].join(", ")})` : ""}; the other ${app.items.length - direct} app items (build-your-own, dip sides, water) are built from those parts; in the PDF but not matched to the app: ${guide.filter(g => !used.has(g)).map(g => g.name).join(", ")}` };
}
