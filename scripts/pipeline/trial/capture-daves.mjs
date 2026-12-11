// Capture Dave's Hot Chicken evidence for the trial import. Usage: node scripts/pipeline/trial/capture-daves.mjs [--download]
// Source map (see data/restaurants/staging/daves-hot-chicken/import.config.json):
//   L1 guide  DHC-Nutrition-Chart_FOODS.pdf ("Dave's Hot Chicken - Nutrition Information", Revised 3/16/26), linked from
//             daveshotchicken.com "Allergen Info" (store.daveshotchicken.com/nutrition-information/ redirects to it).
//             Parsed here into evidence/pdf-rows.json: one row per printed line, values by column.
//   L1 drinks DHC26_Nutrition-Information-Sheet_Drinks.pdf (Revised 3/12/26), found in the same site's media library
//             (store.daveshotchicken.com/wp-json/wp/v2/media); saved as evidence/drinks-guide.pdf, parsed to evidence/pdf-drinks-rows.json.
//   L2 site   daveshotchicken.com ordering site (Olo menu 129981, store #1001 Hollywood, CA). The site refuses scripts, so
//             it is read in a real browser: /api/v2/menus/129981 plus /api/v2/menus/129981/products/<id> for every product,
//             saved as evidence/ordering-menu.json. This script only checks that file.
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dir = resolve("data/restaurants/staging/daves-hot-chicken");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const pdfPath = resolve(dir, "evidence/nutrition-guide.pdf");
if (process.argv.includes("--download") || !existsSync(pdfPath)) {
  const res = await fetch(cfg.sources.pdf.url, { headers: { "user-agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`guide download failed: ${res.status}`);
  writeFileSync(pdfPath, Buffer.from(await res.arrayBuffer()));
}

const pdfjsDir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
const { getDocument } = await import(resolve(pdfjsDir, "legacy/build/pdf.mjs"));

// Columns by x position of the printed value (the header sits a little left of its numbers). The two sheets are laid out apart.
const FOOD_COLS = [["serving", 270], ["calories", 310], ["fatCalories", 360], ["totalFat", 410], ["satFat", 455], ["transFat", 505],
  ["cholesterol", 560], ["sodium", 612], ["carbs", 650], ["fiber", 688], ["sugars", 728], ["protein", 9999]];
const DRINK_COLS = [["serving", 240], ["calories", 285], ["fatCalories", 335], ["totalFat", 385], ["satFat", 435], ["transFat", 490],
  ["cholesterol", 540], ["sodium", 590], ["carbs", 635], ["fiber", 676], ["sugars", 720], ["protein", 9999]];
async function parse(path, COLS, stopAt) {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(path)), standardFontDataUrl: resolve(pdfjsDir, "standard_fonts") + "/", verbosity: 0 }).promise;
  const colOf = (x) => COLS.find(([, max]) => x < max)[0];
  const rows = [];
  let title = "", revised = "";
  pages: for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    const lines = new Map();
    for (const it of tc.items) {
      if (!it.str.trim()) continue;
      const y = Math.round(it.transform[5]), k = [...lines.keys()].find(z => Math.abs(z - y) <= 2) ?? y;
      if (!lines.has(k)) lines.set(k, []);
      lines.get(k).push({ x: it.transform[4], s: it.str.trim() });
    }
    let pendingName = null, pendingY = null;
    for (const [y, parts] of [...lines].sort((a, b) => b[0] - a[0])) {
      parts.sort((a, b) => a.x - b.x);
      const text = parts.map(q => q.s).join(" ");
      if (stopAt && stopAt.test(text)) break pages;
      if (/NUTRITION INFORMATION/.test(text)) { title = text; continue; }
      if (/^Revised /.test(text)) { revised = text.replace(/^Revised /, ""); continue; }
      if (/^Menu Item|abbreviations|Daily Value|Recommended Daily|calorie needs|based on standard|Customer requests|^\*Fountain/.test(text)) continue;
      const name = parts.filter(q => q.x < 200).map(q => q.s).join(" ");
      const cells = parts.filter(q => q.x >= 200);
      if (/:$/.test(name) && !cells.length) continue; // section labels ("Combos:", "Shakes:", "Soft Drinks*:")
      if (!cells.length) { // a name wrapped onto two lines around its numbers ("Single Not Chicken Slider ... / Mild Spice")
        if (pendingName && pendingY - y < 12 && rows.length && rows.at(-1).wrapped) { rows.at(-1).name += " " + name; delete rows.at(-1).wrapped; pendingName = null; continue; }
        pendingName = name; pendingY = y; continue;
      }
      const row = { page: p, y, name: (pendingName && !name ? pendingName : name).replace(/[’]/g, "'"), values: {} };
      if (pendingName && !name) row.wrapped = true;
      pendingName = name ? null : pendingName;
      for (const c of cells) {
        const col = colOf(c.x);
        if (col === "serving") { row.serving = c.s; continue; }
        const raw = c.s.replace(/\s+/g, "");
        // "< 1" counts as 0 (project rule); "n/a" stays blank.
        row.values[col] = { raw: c.s, value: /^<1$/.test(raw) ? 0 : /^n\/a$/i.test(raw) ? null : Number(raw) };
        if (Number.isNaN(row.values[col].value)) throw new Error(`${path} page ${p} "${row.name}": can't read ${col} "${c.s}"`);
      }
      rows.push(row);
    }
  }
  for (const r of rows) delete r.wrapped;
  const names = rows.map(r => r.name);
  const dupes = names.filter((n, i) => names.indexOf(n) !== i);
  if (dupes.length) throw new Error(`duplicate guide rows: ${dupes.join(", ")}`);
  return { title, revised, rows };
}
const food = await parse(pdfPath, FOOD_COLS);
const rows = food.rows, title = food.title;
writeFileSync(resolve(dir, "evidence/pdf-rows.json"), JSON.stringify({ title, url: cfg.sources.pdf.url, revised: cfg.sources.pdf.revised, lastModified: cfg.sources.pdf.lastModified, rows }, null, 1) + "\n");
// Drinks sheet (Revised 3/12/26): shakes, shake inclusions, fountain drinks and frozen drinks. Its alcohol rows are not sold online.
const drinks = await parse(resolve(dir, "evidence/drinks-guide.pdf"), DRINK_COLS, /^Alcoholic Beverages/);
if (drinks.revised !== cfg.sources.drinks.revised) throw new Error(`drinks sheet revised ${drinks.revised}, config says ${cfg.sources.drinks.revised}`);
writeFileSync(resolve(dir, "evidence/pdf-drinks-rows.json"), JSON.stringify({ title: drinks.title, url: cfg.sources.drinks.url, revised: drinks.revised, lastModified: cfg.sources.drinks.lastModified, rows: drinks.rows }, null, 1) + "\n");

const site = JSON.parse(readFileSync(resolve(dir, "evidence/ordering-menu.json"), "utf8"));
const products = site.menu.categories.flatMap(c => c.products);
const missing = products.filter(p => !site.details[p.id]);
console.log(`drinks ${drinks.rows.length} rows; pdf ${rows.length} rows (${title}); site ${products.length} listed products, ${Object.keys(site.details).length} with details${missing.length ? `, MISSING ${missing.map(p => p.name).join(", ")}` : ""}; store ${site.location.store_no} ${site.location.name}`);
