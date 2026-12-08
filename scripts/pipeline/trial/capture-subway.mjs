// Capture Subway evidence for the trial import. Usage: node scripts/pipeline/trial/capture-subway.mjs [--only pdf|check]
// Source map (see data/restaurants/staging/subway/import.config.json):
//   pdf    "U.S. Nutrition Information", October 2026 (us-nutrition-en.pdf on media.subway.com, linked from
//          subway.com/en-us/menunutrition/nutrition as "Nutrition Data Tables (USA)"). Printed per 6" sub (footlong =
//          two 6" servings), per wrap, salad, protein bowl, breakfast, pizza, slider, bread, condiment, vegetable,
//          cheese, protein, cookie, side and soup. Saved as is, plus one JSON row per table row (pdf-rows.json).
//   store  subway.com's own ordering site for store 1135-0 (1315 S University Ave, Ann Arbor, MI): /api/store-menu
//          (every product the store sells, each size's printed panel), /api/product-modifiers/<id> (each item's
//          groups: bread, protein, cheese, add-ons, veggies, sauces, seasonings, with Subway's unrounded per-part
//          numbers per size and its default build). www.subway.com and media.subway.com refuse plain HTTP clients
//          (HTTP/2 stream reset), so the store files are read inside the Claude app's browser pane and saved as
//          evidence/store-1135-0.json (see the file's urls and retrievedAt). `--only check` confirms they are complete.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve("data/restaurants/staging/subway/evidence");
mkdirSync(OUT, { recursive: true });
const cfg = JSON.parse(readFileSync(resolve("data/restaurants/staging/subway/import.config.json"), "utf8"));
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const save = (name, data) => writeFileSync(resolve(OUT, name), JSON.stringify(data, null, 2) + "\n");

// PDF columns, in the order Subway prints them.
const COLS = ["servingG", "calories", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "carbs", "fiber", "sugars", "addedSugars", "protein", "vitA", "vitC", "calcium", "iron"];
const cell = (s) => {
  const t = String(s).trim();
  if (/^<\s*1$/.test(t)) return { raw: t, lessThan: 1 };
  const n = Number(t.replace(/,/g, ""));
  return Number.isFinite(n) && t !== "" ? { raw: t, value: n } : { raw: t };
};

async function capturePdf() {
  const file = resolve(OUT, "nutrition.pdf");
  if (!existsSync(file)) throw new Error("evidence/nutrition.pdf is missing: save it from the browser pane (subway.com refuses plain HTTP clients)");
  const bytes = new Uint8Array(readFileSync(file));
  const pdfjsDir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
  const { getDocument } = await import(resolve(pdfjsDir, "legacy/build/pdf.mjs"));
  const doc = await getDocument({ data: bytes.slice(), standardFontDataUrl: resolve(pdfjsDir, "standard_fonts") + "/", verbosity: 0 }).promise;
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    const byY = new Map();
    for (const it of tc.items) {
      if (!it.str.trim()) continue;
      const y = Math.round(it.transform[5]);
      const k = [...byY.keys()].find(k => Math.abs(k - y) <= 2) ?? y;
      if (!byY.has(k)) byY.set(k, []);
      byY.get(k).push([it.transform[4], it.str.trim()]);
    }
    for (const y of [...byY.keys()].sort((a, b) => b - a)) lines.push({ page: p, cells: byY.get(y).sort((a, b) => a[0] - b[0]).map(c => c[1]) });
  }
  // A row is a name followed by the 16 printed columns. Headings set the section (upper case) and group (others).
  const SECTIONS = cfg.pdf.sections;
  let section = null, group = null;
  const rows = [];
  for (const l of lines) {
    const [first, ...rest] = l.cells;
    if (SECTIONS.includes(first)) { section = first; group = null; continue; }
    if (rest.length === 16 && rest.every(c => /^(<\s*1|[\d,.]+)$/.test(c))) {
      const name = first.replace(/\s+/g, " ").trim();
      rows.push({ id: `${section}|${group ?? ""}|${name}`, section, group, name, page: l.page,
        values: Object.fromEntries(COLS.map((k, i) => [k, cell(rest[i])])) });
    } else if (rest.length <= 1 && !/^\d+$/.test(first) && !/^(\(|Values\b|Amount on|[a-z])/.test(first) && first.length < 60) group = first.replace(/\s*\*+$/, "").trim();
  }
  const dupes = rows.map(r => r.id).filter((id, i, a) => a.indexOf(id) !== i);
  if (dupes.length) throw new Error(`PDF row ids repeat: ${dupes.join(", ")}`);
  save("pdf-rows.json", { url: cfg.sources.pdf.url, linkedFrom: cfg.sources.pdf.linkedFrom, title: cfg.sources.pdf.title,
    retrievedAt: cfg.sources.pdf.retrievedAt, lastModified: cfg.sources.pdf.lastModified, sha256: createHash("sha256").update(bytes).digest("hex"),
    columns: COLS, notes: cfg.pdf.notes, rows });
  console.log(`pdf: ${rows.length} rows in ${new Set(rows.map(r => r.section)).size} sections`);
}

function checkStore() {
  const file = resolve(OUT, "store-1135-0.json");
  if (!existsSync(file)) throw new Error("evidence/store-1135-0.json is missing: save it from the browser pane");
  const s = JSON.parse(readFileSync(file, "utf8"));
  const want = [...new Set(s.storeMenu.categories.flatMap(c => c.masterProducts.filter(m => m.hasModifiers).map(m => m.id)))];
  const missing = want.filter(id => !s.modifiers[id]?.modifiers);
  if (missing.length) throw new Error(`store file lacks modifiers for ${missing.join(", ")}`);
  console.log(`store ${s.store}: ${want.length} products with modifiers, all present (read ${s.retrievedAt})`);
}

if (!only || only === "pdf") await capturePdf();
if (!only || only === "check") checkStore();
