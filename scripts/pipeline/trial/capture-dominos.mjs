// Capture Domino's evidence for the trial import. Usage: node scripts/pipeline/trial/capture-dominos.mjs [--only pdf|store]
// Source map (see data/restaurants/staging/dominos/import.config.json):
//   pdf    "Domino's Nutrition Guide", October 2026 (NutritionGuide_October 2026_9-9-26.pdf), the "Nutrition details (PDF)"
//          link on dominos.com/content/nutrition (the old Cal-O-Meter address now redirects there). Pizza nutrition is
//          printed per part (crust, sauce, cheese, each topping) per serving, one table per size and crust, each with its
//          own serving size ("1/8 of Pizza"). Specialty pizzas: per serving, Hand Tossed only. Sides: per serving
//          ("4 pieces", "1 cup", "1/2 Sandwich"). Saved as is, plus one JSON row per table row, every column.
//   store  order.dominos.com, Domino's own ordering backend: the store locator record and the full menu of one sampled
//          store (config.sources.store.id): products, sizes and crusts per store, each version's default toppings
//          (the specialty pizza recipes) and the toppings, sauces and dipping cups offered.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve("data/restaurants/staging/dominos/evidence");
mkdirSync(OUT, { recursive: true });
const cfg = JSON.parse(readFileSync(resolve("data/restaurants/staging/dominos/import.config.json"), "utf8"));
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const now = () => new Date().toISOString();
const save = (name, data) => writeFileSync(resolve(OUT, name), JSON.stringify(data, null, 1) + "\n");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36";

// ---- 1. PDF. Every table has the same 12 number columns, left to right.
const COLUMNS = ["weightGrams", "calories", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "carbs", "fiber", "sugars", "addedSugars", "protein"];
const NUM = /^(<\s*)?\d+(\.\d+)?$/;
const cell = (raw) => {
  const t = raw.replace(/\s+/g, "");
  if (/^<\d+(\.\d+)?$/.test(t)) return { raw: raw.trim(), value: null, lessThan: Number(t.slice(1)) };
  const n = Number(t); return Number.isFinite(n) && t !== "" ? { raw: raw.trim(), value: n } : { raw: raw.trim(), value: null };
};
// A serving-size cell on the side tables and the specialty table ("4 pieces", "1 cup", "(1/4 pizza)", "S").
const SERVING = /^(\d+ (pieces?|cups?|cake|brownie|Dish|container)|1\/2 Sandwich|1\.5 (cup|oz packet)|\(\d\/\d pizza\)|S|M|L|XL|XL \(\d\/\d pizza\))$/;

async function capturePdf() {
  const url = cfg.sources.pdf.url;
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const headers = { lastModified: r.headers.get("last-modified"), contentLength: r.headers.get("content-length"), contentDisposition: r.headers.get("content-disposition") };
  writeFileSync(resolve(OUT, "nutrition.pdf"), bytes);
  const pdfjsDir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
  const { getDocument } = await import(resolve(pdfjsDir, "legacy/build/pdf.mjs"));
  const doc = await getDocument({ data: bytes.slice(), standardFontDataUrl: resolve(pdfjsDir, "standard_fonts") + "/", verbosity: 0 }).promise;
  const rows = [], tables = [];
  for (let p = 1; p <= doc.numPages; p++) {
    if (cfg.pdf.skipPages.includes(p)) continue;
    const tc = await (await doc.getPage(p)).getTextContent();
    const items = tc.items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], s: i.str.trim() }));
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of items) { const l = lines.find(l => Math.abs(l.y - it.y) <= 2.5); if (l) l.items.push(it); else lines.push({ y: it.y, items: [it] }); }
    let title = [], serving = null, section = null, subsection = null, names = [];
    const pageRows = [];
    for (const l of lines) {
      const sorted = l.items.sort((a, b) => a.x - b.x), texts = sorted.map(i => i.s);
      const joined = texts.join(" ");
      if (l.y > 750 || l.y < 60 || /^Domino's Nutrition Guide|^\*VARIANCE$|^Ingredient Nutrition Per Serving Size$/.test(joined) || texts.includes("Weight (g)")) continue;
      let nums = 0; for (let i = texts.length - 1; i >= 0 && NUM.test(texts[i]); i--) nums++;
      if (nums < 12) {
        if (/^of \d\/\d of (Pizza|Hoagie)$/.test(joined)) serving = joined.slice(3);
        else if (l.y > 725) title.push(joined);
        else if (p === cfg.pdf.specialtyPage && sorted[0].x < 40) names.push({ y: l.y, name: joined });
        else if (/^[^a-z]+$/.test(joined.replace(/\(.*?\)/g, "")) || /^\*/.test(joined)) { section = joined.replace(/^\*/, ""); subsection = null; }
        else subsection = joined; // "One (1) Sauce", "1 - 3 Toppings" on the hoagie page
        continue;
      }
      const values = Object.fromEntries(COLUMNS.map((k, i) => [k, cell(texts[texts.length - 12 + i])]));
      const text = texts.slice(0, texts.length - 12);
      const servingSize = text.filter(t => SERVING.test(t)).join(" ") || null;
      const name = text.filter(t => !SERVING.test(t)).join(" ").replace(/\s+/g, " ").trim();
      pageRows.push({ page: p, y: Math.round(l.y), table: title.join(" "), serving, section, subsection, name, servingSize, values });
    }
    // The specialty table prints each pizza's name once, beside its four size rows: each row takes the nearest name.
    if (p === cfg.pdf.specialtyPage) for (const r of pageRows) r.name = names.reduce((b, n) => Math.abs(n.y - r.y) < Math.abs(b.y - r.y) ? n : b).name;
    tables.push({ page: p, title: title.join(" "), serving, rows: pageRows.length });
    rows.push(...pageRows);
  }
  // Stable id: table | section [| subsection] | name [| serving size].
  const seen = new Map();
  for (const r of rows) {
    const k = [r.table, r.section, r.subsection, r.name, r.page === cfg.pdf.specialtyPage ? r.servingSize.split(" ")[0] : null].filter(Boolean).join("|");
    const n = (seen.get(k) ?? 0) + 1; seen.set(k, n); r.id = n === 1 ? k : `${k}#${n}`;
  }
  save("pdf-rows.json", { url, linkedFrom: cfg.sources.pdf.linkedFrom, retrievedAt: now(), ...headers, title: "Domino's Nutrition Guide, October 2026",
    columns: COLUMNS, skippedPages: cfg.pdf.skipPages, skippedWhy: cfg.pdf.skipWhy,
    note: "values: {raw, value} per column, in the PDF's order (weightGrams is the serving's weight). Each row keeps its table (the page title: size and crust), the table's serving size ('1/8 of Pizza'), its section ('CRUST', 'SAUCE', 'CHEESE ONLY PIZZA', ...) and, on the specialty and side tables, the row's own serving size. id = table|section|[subsection|]name[|size].",
    tables, rows });
  console.log(`pdf: ${rows.length} rows in ${tables.length} tables`);
}

// ---- 2. Ordering site: the store locator record and that store's full menu, as Domino's serves them.
async function captureStore() {
  const s = cfg.sources.store;
  const get = async (url) => { const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } }); if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.json(); };
  const locator = await get(s.locatorUrl);
  const store = locator.Stores.find(x => String(x.StoreID) === String(s.id));
  if (!store) throw new Error(`store ${s.id} is not in the locator answer for ${s.locatorUrl}`);
  const menu = await get(s.menuUrl);
  delete menu.Coupons; delete menu.CouponTiers; delete menu.ShortCouponDescriptions; delete menu.VirtualCoupons; // prices and deals, not food
  save("store-menu.json", { url: s.menuUrl, locatorUrl: s.locatorUrl, retrievedAt: now(), store: { id: store.StoreID, address: store.AddressDescription, isOnlineNow: store.IsOnlineNow },
    how: "order.dominos.com/power/store/<id>/menu?lang=en&structured=true, saved whole except coupons. Variants[code].Tags.DefaultToppings is each version's default build (X=1 sauce, C=1 cheese, GOB=1 garlic seasoning ...).", menu });
  const others = {};
  for (const [id, codes] of Object.entries(cfg.sources.otherStores.stores)) {
    await new Promise(r => setTimeout(r, 1200));
    const m = await get(cfg.sources.otherStores.menuUrl.replace("<id>", id));
    const products = Object.fromEntries(codes.filter(c => m.Products[c]).map(c => [c, m.Products[c]]));
    for (const c of codes) if (!products[c]) console.warn(`store ${id} no longer sells ${c}: check another store`);
    others[id] = { products, variants: Object.fromEntries(Object.values(products).flatMap(p => p.Variants).map(v => [v, m.Variants[v]])) };
  }
  save("other-stores.json", { url: cfg.sources.otherStores.menuUrl, retrievedAt: now(), why: cfg.sources.otherStores.why, stores: others });
  console.log(`store ${store.StoreID}: ${Object.keys(menu.Products).length} products, ${Object.keys(menu.Variants).length} versions`);
}

if (!only || only === "pdf") await capturePdf();
if (!only || only === "store") await captureStore();
