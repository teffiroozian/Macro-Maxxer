// Capture Wingstop evidence for the trial import. Usage: node scripts/pipeline/trial/capture-wingstop.mjs [--download]
// Source map (see data/restaurants/staging/wingstop/import.config.json):
//   pdf    "Nutritional Guide" PDF on Wingstop's own S3 bucket, linked from wingstop.com/nutrition ("Nutritional Facts").
//          Per piece for every wing, boneless and tender flavor, per sandwich flavor, sides and dips per serving, and
//          fountain drinks per 20/32 oz cup. Saved as is (evidence/nutrition-guide.pdf), plus one JSON row per table row.
//          --download fetches it again first.
//   site   wingstop.com ordering site (ecomm.wingstop.com menu-worker). Read in a real browser (the app's built-in browser,
//          carryout at store #947, 800 N Harwood St, Dallas TX 75201): the store menu and every product's detail (flavor
//          counts, sides, dips, drinks, combo contents, calories the site prints). Saved as evidence/ordering-menu.json.
//          This script only checks that file is there and complete.
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve("data/restaurants/staging/wingstop/evidence");
const cfg = JSON.parse(readFileSync(resolve("data/restaurants/staging/wingstop/import.config.json"), "utf8"));
const save = (name, data) => writeFileSync(resolve(OUT, name), JSON.stringify(data, null, 1) + "\n");

// The guide's tables, in page order. Food tables share one column set; drinks have their own.
const TABLES = ["Classic Wings", "Boneless Wings", "Chicken Tenders", "Chicken Sandwich", "Sides", "Beverages"];
const FOOD = ["calories", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "carbs", "fiber", "sugars", "addedSugars", "protein", "vitaminD", "calcium", "iron", "potassium"];
const DRINK = ["ml", "calories", "fatCalories", "totalFat", "satFat", "sugars", "sodium", "carbs"];
const cell = (raw) => { const t = raw.replace(/\s+/g, ""); if (/^<\d+(\.\d+)?$/.test(t)) return { raw, value: null, lessThan: Number(t.slice(1)) };
  const n = Number(t); return Number.isFinite(n) && t !== "" ? { raw, value: n } : { raw, value: null }; };

let headers = {};
if (process.argv.includes("--download")) {
  const r = await fetch(cfg.sources.pdf.url);
  if (!r.ok) throw new Error(`${cfg.sources.pdf.url}: HTTP ${r.status}`);
  writeFileSync(resolve(OUT, "nutrition-guide.pdf"), new Uint8Array(await r.arrayBuffer()));
  headers = { lastModified: r.headers.get("last-modified"), contentLength: r.headers.get("content-length") };
}
const bytes = new Uint8Array(readFileSync(resolve(OUT, "nutrition-guide.pdf")));
const pdfjsDir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
const { getDocument } = await import(resolve(pdfjsDir, "legacy/build/pdf.mjs"));
const doc = await getDocument({ data: bytes, standardFontDataUrl: resolve(pdfjsDir, "standard_fonts") + "/", verbosity: 0 }).promise;

const rows = [];
let table = -1, cols = null;
for (let p = 1; p <= doc.numPages; p++) {
  const tc = await (await doc.getPage(p)).getTextContent();
  const items = tc.items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], s: i.str.trim() }));
  items.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const it of items) { const l = lines.find(l => Math.abs(l.y - it.y) <= 2.5); if (l) l.items.push(it); else lines.push({ y: it.y, items: [it] }); }
  for (const l of lines) {
    const s = l.items.sort((a, b) => a.x - b.x);
    // The units line under each table's header ("Size Calories g g ..." or "Portion (ml) (kcal) ...") starts a table.
    if (s[0].s === "Size" || s[0].s === "Portion") {
      table++;
      const keys = s[0].s === "Size" ? FOOD : DRINK, units = s.slice(s[0].s === "Size" ? 1 : 1);
      if (units.length !== keys.length) throw new Error(`${TABLES[table]}: ${units.length} unit cells for ${keys.length} columns`);
      cols = keys.map((key, i) => ({ key, x: units[i].x }));
      continue;
    }
    if (table < 0 || !/^\d/.test(s[s.length - 1].s)) continue; // titles, header words
    const numbers = s.filter(i => i.x >= cols[0].x - 15);
    const text = s.filter(i => i.x < cols[0].x - 15).map(i => i.s);
    const drink = TABLES[table] === "Beverages";
    const name = drink ? text[0] : text[0], serving = drink ? text.slice(1).join(" ") : text.slice(1).join(" ");
    const values = Object.fromEntries(cols.map(c => [c.key, null]));
    for (const n of numbers) { const { key } = cols.reduce((b, c) => Math.abs(c.x - n.x) < Math.abs(b.x - n.x) ? c : b); values[key] = cell(n.s); }
    rows.push({ page: p, y: Math.round(l.y), table: TABLES[table], name, serving, values });
  }
}
if (table !== TABLES.length - 1) throw new Error(`found ${table + 1} tables, expected ${TABLES.length}`);
save("pdf-rows.json", { url: cfg.sources.pdf.url, linkedFrom: cfg.sources.pdf.linkedFrom, retrievedAt: cfg.sources.pdf.retrievedAt, lastModified: headers.lastModified ?? cfg.sources.pdf.lastModified,
  title: "Wingstop Nutritional Guide (WSR18-0009 Corporate Nutritional Guide)", tables: TABLES, foodColumns: FOOD, drinkColumns: DRINK,
  note: "Food rows are per piece (wings, tenders), per sandwich, or per listed serving. Drink rows are per cup as served; the guide prints no protein, fiber, cholesterol or trans fat for drinks. values: {raw, value}.", rows });
const per = Object.fromEntries(TABLES.map(t => [t, rows.filter(r => r.table === t).length]));
console.log(`pdf: ${rows.length} rows ${JSON.stringify(per)}`);

// ---- Ordering site: recorded in a real browser; only checked here.
const sitePath = resolve(OUT, "ordering-menu.json");
if (!existsSync(sitePath)) throw new Error("missing evidence/ordering-menu.json: read it in a browser (see the header)");
const site = JSON.parse(readFileSync(sitePath, "utf8"));
const wanted = site.categories.flatMap(c => c.products.flatMap(p => p.item ? [p.item.id] : p.itemGroup.items.map(i => i.id)));
const missing = wanted.filter(id => !site.items[id]);
if (missing.length) throw new Error(`product details not read: ${missing.join(", ")}`);
console.log(`site: ${new Set(wanted).size} products, all details recorded (${site.store.name}, ${site.retrievedAt})`);
