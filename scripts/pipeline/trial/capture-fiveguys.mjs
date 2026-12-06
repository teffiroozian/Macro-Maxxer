// Capture Five Guys evidence for the trial import. Usage: node scripts/pipeline/trial/capture-fiveguys.mjs [--only pdf|brand|check]
// Source map (see data/restaurants/staging/fiveguys/import.config.json):
//   pdf    "Nutrition & Allergen Information - USA", dated 9-1-2026, on fiveguys.com's own file host, linked from
//          fiveguys.com/nutritional-allergy-information/. Five Guys publishes nutrition per part only (bun, patty, cheese,
//          bacon, each topping, fries by size, shake base, each mix-in): every made-to-order item is a sum of parts.
//          Saved as is, plus one JSON row per table row, every column.
//   brand  fiveguys.com/menu/<section>/ pages: each item's name, description, printed calories and its order link.
//          A cross-check for the sums, and the list of what Five Guys sells.
//   site   order.fiveguys.com (Five Guys' own ordering site, an Olo store front) sits behind a Cloudflare human check,
//          so it is read in a real browser after a person passes the check, and saved as evidence/order-*.json.
//          `--only check` confirms those files are complete.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve("data/restaurants/staging/fiveguys/evidence");
mkdirSync(OUT, { recursive: true });
const cfg = JSON.parse(readFileSync(resolve("data/restaurants/staging/fiveguys/import.config.json"), "utf8"));
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const now = () => new Date().toISOString();
const save = (name, data) => writeFileSync(resolve(OUT, name), JSON.stringify(data, null, 1) + "\n");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36";

// ---- 1. PDF. Columns left to right; x = the column's centre in PDF points (numbers sit within ~4 pt of it).
const COLUMNS = [["servingGrams", 104], ["calories", 128], ["caloriesFromFat", 153], ["totalFat", 179], ["satFat", 206], ["transFat", 233],
  ["cholesterol", 260], ["sodium", 287], ["carbs", 313], ["fiber", 339], ["sugars", 364], ["protein", 389]];
const cell = (raw) => {
  const t = raw.replace(/\s+/g, "");
  if (/^<\d+(\.\d+)?$/.test(t)) return { raw: raw.trim(), value: null, lessThan: Number(t.slice(1)) };
  if (/^\d+-\d+$/.test(t)) return { raw: raw.trim(), value: null, range: t.split("-").map(Number) };
  const n = Number(t); return Number.isFinite(n) && t !== "" ? { raw: raw.trim(), value: n } : { raw: raw.trim(), value: null };
};

async function capturePdf() {
  const url = cfg.sources.pdf.url;
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const headers = { etag: r.headers.get("etag"), lastModified: r.headers.get("last-modified"), contentLength: r.headers.get("content-length") };
  writeFileSync(resolve(OUT, "nutrition.pdf"), bytes);
  const pdfjsDir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
  const { getDocument } = await import(resolve(pdfjsDir, "legacy/build/pdf.mjs"));
  const doc = await getDocument({ data: bytes.slice(), standardFontDataUrl: resolve(pdfjsDir, "standard_fonts") + "/", verbosity: 0 }).promise;
  const rows = [];
  let section = null, previous = null, footer = null, listing = false;
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    const items = tc.items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], s: i.str }));
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of items) { const l = lines.find(l => Math.abs(l.y - it.y) <= 2.5); if (l) l.items.push(it); else lines.push({ y: it.y, items: [it] }); }
    for (const l of lines) {
      const sorted = l.items.sort((a, b) => a.x - b.x);
      const first = sorted[0].s.trim();
      if (/^Nutrition & Allergen - USA/.test(first) || sorted.some(i => /Nutrition & Allergen - USA/.test(i.s))) footer = sorted.map(i => i.s.trim()).join(" ");
      if (/^INGREDIENT LISTING$/.test(first)) listing = true; // the rest is ingredient text, not numbers
      if (listing) continue;
      const nums = sorted.filter(i => i.x > 95 && i.x < 400);
      const name = sorted.filter(i => i.x < 95).map(i => i.s.trim()).join(" ").replace(/\s+/g, " ").trim();
      if (nums.length < 10) {
        // A heading: the left-most text of a line with no numbers. MIX-INS repeated after MINI MILKSHAKES is the mini mix-ins.
        if (/^[A-Z][A-Z0-9 &%\-]+$/.test(first) && sorted[0].x < 25) {
          section = first === "MIX-INS" && /MINI MILKSHAKES/.test(previous ?? "") ? "MINI MILKSHAKES MIX-INS" : first;
          previous = section;
        }
        continue;
      }
      const values = Object.fromEntries(COLUMNS.map(([k]) => [k, null]));
      for (const c of nums) {
        const [key] = COLUMNS.reduce((best, k) => Math.abs(k[1] - c.x) < Math.abs(best[1] - c.x) ? k : best);
        values[key] = cell(c.s);
      }
      rows.push({ page: p, y: Math.round(l.y), section, name, values });
    }
  }
  // Each row gets a stable id: section + name (+ a count when a section repeats a name, as FRIES does for "Mini Five Guys Style").
  const seen = new Map();
  for (const r of rows) { const k = `${r.section}|${r.name}`; const n = (seen.get(k) ?? 0) + 1; seen.set(k, n); r.id = n === 1 ? k : `${k}#${n}`; }
  save("pdf-rows.json", { url, linkedFrom: cfg.sources.pdf.linkedFrom, retrievedAt: now(), ...headers, title: "Five Guys Nutrition & Allergen Information - USA", footer,
    columns: COLUMNS.map(([k]) => k), note: "values: {raw, value} per column; '<1' is value null with lessThan 1; '1-2' is value null with range. servingGrams is the serving size in grams. Rows are in page order; id = 'SECTION|name' (#n when a section repeats a name).", rows });
  console.log(`pdf: ${rows.length} rows in ${new Set(rows.map(r => r.section)).size} sections (${footer})`);
}

// ---- 2. fiveguys.com menu pages.
const text = (h) => h.replace(/<[^>]+>/g, "\n").replace(/&#8217;|&rsquo;/g, "’").replace(/&#038;|&amp;/g, "&").replace(/&#8211;/g, "–").replace(/&nbsp;/g, " ")
  .replace(/&#174;|&reg;/g, "®").replace(/&#[0-9]+;/g, "").split("\n").map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
async function captureBrand() {
  const sections = [];
  for (const s of cfg.sources.brandMenu.sections) {
    const url = `${cfg.sources.brandMenu.url}${s}/`;
    const r = await fetch(url, { headers: { "User-Agent": UA } });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    let h = await r.text();
    h = h.replace(/<(script|style|svg|header|footer|nav)[\s\S]*?<\/\1>/g, "");
    const main = /<main[\s\S]*?<\/main>/.exec(h)?.[0] ?? h;
    // Each product card: name, description, order link, printed calories.
    const orderLinks = [...main.matchAll(/href="(https:\/\/order\.fiveguys\.com\/DL\/menu\/[^"]+\/\d+)"/g)].map(m => m[1]);
    const lines = text(main), items = [];
    for (let i = 0; i < lines.length; i++) {
      if (!/^cal$/i.test(lines[i])) continue;
      const calories = lines[i - 1];
      let k = i - 2; while (k > 0 && /^order now$/i.test(lines[k])) k--;
      const description = lines[k], name = lines[k - 1];
      items.push({ name, description, calories: `${calories} Cal` });
    }
    sections.push({ name: s, url, items, orderLinks: [...new Set(orderLinks)] });
  }
  save("brand-menu.json", { url: cfg.sources.brandMenu.url, retrievedAt: now(), how: "fiveguys.com/menu/<section>/ fetched as HTML; each product card's name, description and printed calories, and the page's order.fiveguys.com links, in page order.", sections });
  console.log(`brand: ${sections.map(s => `${s.name} ${s.items.length}`).join(", ")}`);
}

// ---- 3. Ordering site: recorded in a real browser; this only checks the files are there and complete.
function checkSite() {
  for (const f of ["order-menu.json", "order-products.json"]) if (!existsSync(resolve(OUT, f))) throw new Error(`missing evidence/${f}: read it in a browser (see the header)`);
  const menu = JSON.parse(readFileSync(resolve(OUT, "order-menu.json"), "utf8"));
  const pages = JSON.parse(readFileSync(resolve(OUT, "order-products.json"), "utf8"));
  const seen = new Set(pages.products.map(p => p.productId));
  const food = menu.categories.flatMap(c => c.products).filter(p => !cfg.nonFood.some(n => new RegExp(n, "i").test(p.name)));
  const missing = food.filter(p => !seen.has(p.id));
  if (missing.length) throw new Error(`product pages not read: ${missing.map(p => `${p.id} ${p.name}`).join(", ")}`);
  console.log(`site: ${food.length} products, all product pages recorded`);
}

if (!only || only === "pdf") await capturePdf();
if (!only || only === "brand") await captureBrand();
if (only === "check") checkSite();
