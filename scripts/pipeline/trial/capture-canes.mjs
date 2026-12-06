// Capture Raising Cane's evidence for the trial import. Usage: node scripts/pipeline/trial/capture-canes.mjs [--only pdf|check]
// Source map (see data/restaurants/staging/canes/import.config.json):
//   pdf    "Allergen & Nutritional Information" PDF (August 2026) on Cane's own file host (raisingcanes.cdn.prismic.io),
//          linked from raisingcanes.com/allergens (and from raisingcanes.com/menu, "PDF of Allergen And Nutritional
//          Information"). Saved as is, plus one JSON row per table row, every column.
//   site   order.raisingcanes.com (Cane's own ordering site, an Olo store front). It answers scripted clients with
//          403, so it was read in a real browser (the app's built-in browser, pickup at store #1, 3313 Highland Road,
//          Baton Rouge): the store menu the site loads (evidence/order-menu.json: products, base/max calories) and
//          every product page's options as the site renders them (evidence/order-products.json: combo customize
//          lists, drink choices, sizes and their calories). raisingcanes.com/menu (the brand menu page) is saved the
//          same way (evidence/brand-menu.json). `--only check` re-reads those files and confirms they are complete.
// Everything is captured up front in one pass: every page, size and version.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve("data/restaurants/staging/canes/evidence");
mkdirSync(OUT, { recursive: true });
const cfg = JSON.parse(readFileSync(resolve("data/restaurants/staging/canes/import.config.json"), "utf8"));
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const now = () => new Date().toISOString();
const save = (name, data) => writeFileSync(resolve(OUT, name), JSON.stringify(data, null, 1) + "\n");

// ---- 1. PDF
const COLUMNS = ["calories", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "carbs", "fiber", "sugars", "protein"];
const HEADERS = { "Total Calories": "calories", "Total Fat (g)": "totalFat", "Sat Fat (g)": "satFat", "Trans Fat (g)": "transFat", "Cholesterol (mg)": "cholesterol",
  "Sodium (mg)": "sodium", "Carbs (g)": "carbs", "Dietary Fiber (g)": "fiber", "Sugar (g)": "sugars", "Protein (g)": "protein", "Allergen": "allergens" };
const cell = (raw) => { const t = raw.replace(/\s+/g, "").replace(/(g|mg)$/, ""); if (/^<\d+(\.\d+)?$/.test(t)) return { raw: raw.trim(), value: null, lessThan: Number(t.slice(1)) };
  const n = Number(t); return Number.isFinite(n) && t !== "" ? { raw: raw.trim(), value: n } : { raw: raw.trim(), value: null }; };

async function capturePdf() {
  const url = cfg.sources.pdf.url;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const headers = { etag: r.headers.get("etag"), lastModified: r.headers.get("last-modified"), contentLength: r.headers.get("content-length") };
  writeFileSync(resolve(OUT, "nutrition.pdf"), bytes);
  const pdfjsDir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
  const { getDocument } = await import(resolve(pdfjsDir, "legacy/build/pdf.mjs"));
  const doc = await getDocument({ data: bytes.slice(), standardFontDataUrl: resolve(pdfjsDir, "standard_fonts") + "/", verbosity: 0 }).promise;
  const rows = [];
  let section = null;
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    const items = tc.items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], s: i.str }));
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of items) { const l = lines.find(l => Math.abs(l.y - it.y) <= 2.5); if (l) l.items.push(it); else lines.push({ y: it.y, items: [it] }); }
    // Column centres from this page's header row (the table sits a few points apart on page 1 and pages 2-3).
    const head = lines.find(l => l.items.some(i => i.s.trim() === "Total Calories"));
    const cols = head.items.filter(i => HEADERS[i.s.trim()]).map(i => ({ key: HEADERS[i.s.trim()], x: i.x }));
    const servingX = head.items.find(i => i.s.trim() === "Serving Size").x;
    for (const l of lines) {
      if (l === head) continue;
      const sorted = l.items.sort((a, b) => a.x - b.x);
      const name = sorted.filter(i => i.x < servingX - 30).map(i => i.s.trim()).join(" ").replace(/\s+/g, " ").trim();
      // Numbers are right-aligned: a 4-digit calorie cell starts ~5 pt left of the column's header.
      const edge = cols[0].x - 8;
      const serving = sorted.filter(i => i.x >= servingX - 30 && i.x < edge).map(i => i.s.trim()).join(" ").replace(/\s+/g, " ").trim();
      const cells = sorted.filter(i => i.x >= edge);
      const first = sorted[0]?.s.trim() ?? "";
      if (!cells.length) { if (/^[A-Z][A-Z &]+$/.test(first) && !/^AUGUST|ALLERGEN & NUTRITIONAL/.test(first)) section = first; continue; }
      if (!serving) continue; // footer lines
      const values = Object.fromEntries(COLUMNS.map(k => [k, null]));
      let allergens = null;
      for (const c of cells) {
        const { key } = cols.reduce((best, k) => Math.abs(k.x - c.x) < Math.abs(best.x - c.x) ? k : best);
        if (key === "allergens") allergens = c.s.trim(); else values[key] = cell(c.s);
      }
      rows.push({ page: p, y: Math.round(l.y), section, name, serving, values, allergens: allergens === "-" ? [] : allergens });
    }
  }
  save("pdf-rows.json", { url, linkedFrom: cfg.sources.pdf.linkedFrom, retrievedAt: now(), ...headers, title: "Raising Cane's Allergen & Nutritional Information (WEB), August 2026",
    columns: COLUMNS, note: "values: {raw, value} per column; '< 1 g' is value null with lessThan 1. Drinks are listed excluding ice. Rows are in page order.", rows });
  console.log(`pdf: ${rows.length} rows in ${new Set(rows.map(r => r.section)).size} sections`);
}

// ---- 2. Ordering site and brand menu: recorded in a real browser; this only checks the files are complete.
function checkSite() {
  for (const f of ["order-menu.json", "order-products.json", "brand-menu.json"]) if (!existsSync(resolve(OUT, f))) throw new Error(`missing evidence/${f}: read it in a browser (see the header)`);
  const menu = JSON.parse(readFileSync(resolve(OUT, "order-menu.json"), "utf8"));
  const pages = JSON.parse(readFileSync(resolve(OUT, "order-products.json"), "utf8"));
  const seen = new Set(pages.products.map(p => p.productId));
  const food = menu.categories.flatMap(c => c.products).filter(p => !cfg.nonFood.some(n => new RegExp(n, "i").test(p.name)));
  const missing = food.filter(p => !seen.has(p.id) && !pages.sameAs?.[p.id]);
  if (missing.length) throw new Error(`product pages not read: ${missing.map(p => `${p.id} ${p.name}`).join(", ")}`);
  console.log(`site: ${food.length} food and drink products, all ${seen.size + Object.keys(pages.sameAs ?? {}).length} product pages recorded`);
}

if (!only || only === "pdf") await capturePdf();
if (!only || only === "check") checkSite();
