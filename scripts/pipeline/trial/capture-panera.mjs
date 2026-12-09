// Capture Panera evidence for the trial import. Usage: node scripts/pipeline/trial/capture-panera.mjs [--only pdf|check]
// Source map (see data/restaurants/staging/panera/import.config.json):
//   pdf       "Panera Bread® Nutrition Guide", Effective 11/4/2026, Edition 1 (c10-26-nutrition-guide.pdf, linked from
//             panerabread.com/en-us/menu/nutritious-eating/allergen-and-nutrition-information.html as "View Our Nutrition
//             (Including Sugar) + Caffeine Guide Here"). Full panels for every item, size, dressing portion and sandwich sauce
//             portion. Saved as is (evidence/nutrition.pdf) plus one JSON row per printed row (evidence/pdf-rows.json).
//   ordering  panerabread.com's own ordering data for the national menu (cafe 500000), from www-api.panerabread.com/www-api/
//             public/menu/...: categories, placards (calories), each product's detail page JSON (placard/hash/<hash>: every
//             size's full panel, default ingredients, sides) and each customizable size's modifier groups (customizations/
//             500000/...). evidence/ordering-500000.json.
//   catering  catering.panerabread.com's own menu data (foundation-api/public/cafe/500000/...): catering placards with full
//             panels (catering salads, boxed lunches, fruit bowls, totes), categories, combos, complete-meal schedule and the
//             phrases they use. evidence/catering-500000.json.
// panerabread.com and its APIs refuse plain HTTP clients (Akamai 403), so the PDF and both JSON files are read inside the
// Claude app's browser pane (fetch from a panerabread.com page; see BROWSER_CAPTURE below) and saved here. `--only check`
// confirms they are complete.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve("data/restaurants/staging/panera/evidence");
mkdirSync(OUT, { recursive: true });
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const save = (name, data) => writeFileSync(resolve(OUT, name), JSON.stringify(data, null, 2) + "\n");

// The browser-pane steps, for the record (run on https://www.panerabread.com/en-us/home.html, then on catering.panerabread.com):
export const BROWSER_CAPTURE = `
  versions = GET https://mobile-adapter.cloud.panerabread.com/www-api/public/menu/v2/versions/500000
  B = https://www-api.panerabread.com/www-api/public/menu/   (V = versions.versions)
  categories/500000/version/{V.mnavCategory}/{V.mnavCategorySchedule}/{V.productCombo}/en-US
  placards/500000/version/{V.mnavPlacard}/{V.mnavPlacardSchedule}/en-US
  placard/hashes/v2/500000/version/{V.menuPDP}/en-US  ->  placard/hash/{hash} for every placard (detail pages)
  combocomponents/500000/version/{V.comboComponents}/en-US, quantityrules/..., url-slugs
  customizations/500000/version/{V.productCustomization}/{itemId}/{V.i18nPhraseCatalog} for every customizable size
  catering: https://catering.panerabread.com/foundation-api/public/cafe/500000/menu/version/{v}/{categories|placards|products/combos}
  (allergen lists, ingredient statements and image keys are dropped before saving; nothing else is changed)
  complete meals (evidence/complete-meals-500000.json, 2026-12-10, diners 5/10/20/30; handed from the page to a local receiver via the URL fragment): public/completemeals/500000/{diners}/{date}/{aggregateVersionId}
  (aggregateVersionId from public/menu/aggregate-version/500000/{date}?busUnit=cater, e.g. 124473 on 2026-12-09; 44 meals at 10 diners,
  each a list of categories with servings allocated per headcount and the products to choose from, each with its own full panel)`;

// PDF columns, in the order Panera prints them, with the x position of each column's numbers on the page.
const COLS = [["calories", 337], ["caloriesFromFat", 371], ["totalFat", 405], ["satFat", 437], ["transFat", 470], ["cholesterol", 501],
  ["sodium", 532], ["carbs", 565], ["fiber", 599], ["sugars", 631], ["protein", 662], ["caffeine", 708]];
const NAME_MAX_X = 240, SERVING_MAX_X = 330;
const SECTIONS = ["BAGELS & SPREADS", "BREADS", "BREAKFAST", "DRESSINGS/SAUCES/SPREADS", "DRINKS", "KIDS", "PASTRIES & SWEETS",
  "SALADS & STUFFERS", "MARKET BOWLS", "SANDWICHES", "SIDES", "SOUPS & MAC", "CATERING", "GRAB N GO"];
const cell = (s) => {
  const t = String(s).trim();
  if (/^<\s*1$/.test(t)) return { raw: t, lessThan: 1 };
  if (/^N\/A$/i.test(t)) return { raw: t };
  const n = Number(t.replace(/,/g, ""));
  return Number.isFinite(n) && t !== "" ? { raw: t, value: n } : { raw: t };
};

async function capturePdf() {
  const file = resolve(OUT, "nutrition.pdf");
  if (!existsSync(file)) throw new Error("evidence/nutrition.pdf is missing: save it from the browser pane (panerabread.com refuses plain HTTP clients)");
  const pdfjsDir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
  const { getDocument } = await import(resolve(pdfjsDir, "legacy/build/pdf.mjs"));
  const doc = await getDocument({ data: new Uint8Array(readFileSync(file)), standardFontDataUrl: resolve(pdfjsDir, "standard_fonts") + "/", verbosity: 0 }).promise;
  const rows = [];
  let section = null, header = null;
  for (let p = 1; p <= doc.numPages; p++) {
    const items = (await (await doc.getPage(p)).getTextContent()).items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], s: i.str.trim() }));
    if (!header) header = items.filter(i => /Effective|Edition/.test(i.s)).map(i => i.s).join(" ");
    const body = items.filter(i => i.y < 440 && i.y > 30 && !/^Page \d+$/.test(i.s));
    // A data row: the numbers in the column area at one y. Each name fragment (left column) belongs to the nearest data row.
    const nums = body.filter(i => i.x > SERVING_MAX_X);
    const ys = [];
    for (const n of nums) { const k = ys.find(y => Math.abs(y - n.y) <= 2); if (k === undefined) ys.push(n.y); }
    ys.sort((a, b) => b - a);
    const heads = body.filter(i => i.x < NAME_MAX_X && SECTIONS.includes(i.s));
    const pageRows = ys.map(y => ({ y, names: [], serving: [], values: {} }));
    for (const n of nums.filter(i => i.x > SERVING_MAX_X)) {
      const r = pageRows.find(r => Math.abs(r.y - n.y) <= 2);
      const [col] = COLS.reduce((best, c) => Math.abs(c[1] - n.x) < Math.abs(best[1] - n.x) ? c : best);
      r.values[col] = cell(n.s);
    }
    for (const t of body.filter(i => i.x <= SERVING_MAX_X && !heads.includes(i))) {
      // A heading between two rows starts a new section; fragments go to the nearest row below the last heading above them.
      const r = pageRows.reduce((best, x) => Math.abs(x.y - t.y) < Math.abs(best.y - t.y) ? x : best, pageRows[0]);
      (t.x < NAME_MAX_X ? r.names : r.serving).push(t);
    }
    for (const r of pageRows) {
      const head = heads.filter(h => h.y > r.y).sort((a, b) => a.y - b.y)[0];
      if (head) section = head.s;
      r.section = section;
      const join = (xs) => xs.sort((a, b) => b.y - a.y || a.x - b.x).map(t => t.s).join(" ").replace(/\s+/g, " ").replace(/ \| /g, " ").trim();
      rows.push({ section: r.section, name: join(r.names), serving: join(r.serving), page: p, values: r.values });
    }
    // Headings below the last row on the page carry over to the next page.
    const last = heads.sort((a, b) => a.y - b.y)[0];
    if (last && (!pageRows.length || last.y < pageRows[pageRows.length - 1].y)) section = last.s;
  }
  const bad = rows.filter(r => !r.name || !r.values.calories);
  if (bad.length) throw new Error(`PDF rows without a name or calories: ${bad.slice(0, 5).map(r => `p${r.page} "${r.name}"`).join(", ")}`);
  save("pdf-rows.json", { source: "Panera Bread Nutrition Guide (c10-26-nutrition-guide.pdf)", header,
    url: "https://www.panerabread.com/content/dam/panerabread/documents/c10-26-nutrition-guide.pdf",
    linkedFrom: "https://www.panerabread.com/en-us/menu/nutritious-eating/allergen-and-nutrition-information.html",
    retrievedAt: "2026-12-08", columns: COLS.map(c => c[0]), rows });
  console.log(`pdf: ${rows.length} rows (${header}); sections ${[...new Set(rows.map(r => r.section))].join(", ")}`);
}

function check() {
  const o = JSON.parse(readFileSync(resolve(OUT, "ordering-500000.json"), "utf8"));
  const c = JSON.parse(readFileSync(resolve(OUT, "catering-500000.json"), "utf8"));
  const pdps = Object.values(o.pdp), failed = pdps.filter(p => p.__failed).length + Object.values(o.customizations).filter(x => x.__failed).length;
  const customizable = new Set(pdps.filter(p => p.isCustomizable).flatMap(p => (p.optSets ?? []).map(s => String(s.itemId))));
  const missing = [...customizable].filter(id => !o.customizations[id]);
  console.log(`ordering ${o.retrievedAt}: ${Object.keys(o.placards.placards).length} placards, ${pdps.length} detail pages, ${Object.keys(o.customizations).length} customizations; failed ${failed}, missing customizations ${missing.length}`);
  console.log(`catering ${c.retrievedAt}: ${c.pl.placards.length} placards, ${c.cats.categories.length} categories`);
  if (failed || missing.length) process.exit(1);
}

if (!only || only === "pdf") await capturePdf();
if (!only || only === "check") check();
