// Capture Burger King evidence for the trial import. Usage: node scripts/pipeline/trial/capture-bk.mjs [--only pdf|site]
//   Extra store (gap pass): --store "<locator search>" --out <file in evidence/> captures only that store's app menu,
//   to see which items the sampled store doesn't sell but other stores do (config.evidence.otherStores).
// Source map (see data/restaurants/staging/bk/import.config.json):
//   pdf   BK's US nutrition PDF on BK's own file host (bk-use1-prod.sites.rbictg.com/nutrition/nutrition.pdf). bk.com
//         links only the allergen PDF on that host (bk.com/allergens redirects to .../nutrition/allergens.pdf); the
//         nutrition PDF sits beside it, dated November 2022. Saved as is, plus one JSON row per table row, every column.
//   site  bk.com ordering site in a real browser (Playwright's headless browser). With a store picked, the site loads that
//         store's whole app menu (use1-prod-bk-menu.rbictg.com/store/<id>-app-menu.json): every section, picker, size,
//         item, combo, combo slot, modifier group and modifier, each with BK's nutrition. Also bk.com/nutrition
//         (Nutrition Explorer), which publishes the same items' nutrition including explicit zeros.
// Everything is captured up front in one pass: every page, size and version.
import { headlessShell } from "../../freshness/lib.mjs"; // not the installed Chrome app: macOS warns when a job opens it
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve("data/restaurants/staging/bk/evidence");
mkdirSync(OUT, { recursive: true });
const cfg = JSON.parse(readFileSync(resolve("data/restaurants/staging/bk/import.config.json"), "utf8"));
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const arg = (k) => process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null;
const storeSearch = arg("--store") ?? cfg.sampledStore.search, storeOut = arg("--out");
if (arg("--store") && !storeOut) throw new Error("--store needs --out <file>");
const now = () => new Date().toISOString();
const save = (name, data) => writeFileSync(resolve(OUT, name), JSON.stringify(data, null, 1) + "\n");

// ---- 1. PDF
// Column centres (x, PDF points) of the 11 numeric columns, left to right.
const COLUMNS = [["calories", 280], ["caloriesFromFat", 305], ["totalFat", 329], ["satFat", 352], ["transFat", 377], ["cholesterol", 398],
  ["sodium", 420], ["carbs", 448], ["fiber", 472], ["sugars", 492], ["protein", 513]];
const cell = (raw) => { const t = raw.replace(/\s+/g, ""); if (/^<\d+(\.\d+)?$/.test(t)) return { raw: t, value: null, lessThan: Number(t.slice(1)) };
  const n = Number(t); return Number.isFinite(n) ? { raw: t, value: n } : { raw: t, value: null }; };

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
  // Names the text layer lacks (set in a font pdf.js cannot map to text: most names with ® or ™, and the drink
  // headings). Read from the rendered page and listed in the config by page and row; checked against the file's etag.
  const fix = cfg.sources.pdf.namesFromRenderedPage;
  if (fix.etag !== String(headers.etag).replace(/^W\//, "").replace(/"/g, "")) console.warn(`! PDF etag ${headers.etag} differs from the one the name list was read from (${fix.etag}): re-read the names`);
  const rows = [], unnamed = [];
  let section = null;
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    // Lines: text items whose baselines are within 2.5 pt (wrapped names sit 1 pt off their numbers).
    const items = tc.items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], s: i.str }));
    items.sort((a, b) => b.y - a.y);
    const lines = [];
    for (const it of items) { const l = lines.find(l => Math.abs(l.y - it.y) <= 2.5); if (l) l.items.push(it); else lines.push({ y: it.y, items: [it] }); }
    let heading = null; // a section carries over to the next page
    for (const l of lines) {
      const left = l.items.filter(i => i.x < 270 && !(i.x > 200 && /fl oz$/.test(i.s.trim()))).sort((a, b) => a.x - b.x).map(i => i.s.trim()).join(" ").replace(/\s+/g, " ").trim();
      const size = l.items.find(i => i.x > 200 && i.x < 270 && /fl oz$/.test(i.s.trim()))?.s.trim();
      const nums = l.items.filter(i => i.x >= 270);
      const y = Math.round(l.y);
      if (!nums.length) {
        if (/^\d+$/.test(left) || /^Nutrition Facts$|^Burger King Nutrition Information|^BURGER KING|^NOVEMBER/.test(left) || !left) continue;
        if (l.items.some(i => i.x > 150)) { section = left; heading = null; } else heading = left; // centred = table section; left = sub-heading
        continue;
      }
      if (nums.length < 6) continue; // stray cells already merged into their row
      if (!nums.some(n => /^\d/.test(n.s.trim()))) continue; // column headers
      const values = Object.fromEntries(COLUMNS.map(([k]) => [k, null]));
      for (const n of nums) { const [k] = COLUMNS.reduce((best, c) => Math.abs(c[1] - n.x) < Math.abs(best[1] - n.x) ? c : best); values[k] = cell(n.s); }
      const key = `p${p}:${y}`;
      let name = left || null, nameFrom = "text layer";
      if (!name && fix.rows[key]) { name = fix.rows[key]; nameFrom = "rendered page (text layer has no name)"; }
      const inGroup = (g) => g.page === p && y <= g.yFrom && y >= g.yTo;
      const group = fix.groups.find(g => g.heading && inGroup(g));
      if (group) heading = group.heading;
      const sectionFix = fix.groups.find(g => g.section && inGroup(g));
      if (size) { name = `${heading ?? "?"} ${size}`; if (group) nameFrom = "rendered page for the drink heading; size from text layer"; }
      if (!name) unnamed.push(key);
      rows.push({ page: p, y, section: sectionFix?.section ?? section, ...(sectionFix ? { sectionFrom: "rendered page" } : {}), subheading: size ? undefined : heading ?? undefined, name, nameFrom, values });
    }
  }
  if (unnamed.length) console.warn(`! ${unnamed.length} PDF rows without a name: ${unnamed.join(", ")}`);
  save("pdf-rows.json", { url, linkedFrom: cfg.sources.pdf.linkedFrom, retrievedAt: now(), ...headers, title: "BURGER KING® USA Nutrition Information, November 2022",
    columns: COLUMNS.map(([k]) => k), note: "values: {raw, value} per column; '<1' is value null with lessThan 1. Rows are in page order.", rows });
  console.log(`pdf: ${rows.length} rows (${rows.filter(r => r.nameFrom !== "text layer").length} named from the rendered page)`);
}

// ---- 2. Ordering site
async function captureSite() {
  const browser = await chromium.launch({ headless: true, executablePath: headlessShell() });
  const context = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const page = await context.newPage();
  const responses = [];
  page.on("response", async r => {
    const u = r.url();
    if (!/app-menu\.json|operationName=staticNutritionPage|getRestaurantsByStoreNumber/.test(u)) return;
    try { responses.push({ url: u, status: r.status(), body: await r.text(), at: now() }); } catch { /* body gone */ }
  });
  const waitFor = async (re, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { const hit = responses.find(x => re.test(x.url) && x.status === 200); if (hit) return hit; await page.waitForTimeout(500); } throw new Error(`no response matching ${re}`); };

  // a. Pick the sampled store the way a person does: search the store locator, take the first result.
  await page.goto("https://www.bk.com/store-locator", { waitUntil: "networkidle", timeout: 90000 }).catch(() => {});
  await page.getByRole("button", { name: "Reject All" }).click({ timeout: 10000 }).catch(() => {}); // decline non-essential cookies
  const box = page.getByPlaceholder(/address/i).first();
  await box.click(); await box.fill(storeSearch); await page.waitForTimeout(2500);
  await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await page.waitForTimeout(5000);
  const storeText = (await page.getByText("Order Here").first().locator("xpath=ancestor::*[contains(., 'miles')][1]").innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  await page.getByText("Order Here").first().click();
  await page.waitForTimeout(4000);
  await page.goto("https://www.bk.com/menu", { waitUntil: "networkidle", timeout: 90000 }).catch(() => {});
  const menu = await waitFor(/app-menu\.json/);
  const storeId = /store\/([^/]+)-app-menu\.json/.exec(menu.url)[1];
  const storeDoc = responses.find(x => /getRestaurantsByStoreNumber/.test(x.url));
  let address = null;
  try { const s = JSON.parse(storeDoc.body).result?.[0]; address = s ? { number: s.number, name: s.name, physicalAddress: s.physicalAddress } : null; } catch { /* keep the locator text */ }
  save(storeOut ?? "store-menu.json", { url: menu.url, retrievedAt: menu.at, storeId, store: address ?? { locatorText: storeText }, search: storeSearch, serviceMode: "pickup",
    note: "The store's whole app menu as bk.com loads it after the store is picked. Entries: MENU > SECTION > PICKER / ITEM / COMBO; PICKER > PICKER_ASPECT > ASPECT_OPTION; COMBO > COMBO_SLOT > ITEM; ITEM > MODIFIER_GROUP > MODIFIER. availability {pickup:false} = not sold for pickup at this store.",
    menu: JSON.parse(menu.body) });
  console.log(`store menu: store ${storeId}, ${JSON.parse(menu.body).entries.length} entries`);
  if (storeOut) { await browser.close(); return; } // another store: its menu only

  // b. Nutrition Explorer (bk.com/nutrition redirects here).
  await page.goto("https://www.bk.com/nutrition", { waitUntil: "networkidle", timeout: 90000 }).catch(() => {});
  const explorer = await waitFor(/staticNutritionPage/);
  const widget = JSON.parse(explorer.body).data.StaticPage.widgets.find(w => w._type === "nutritionExplorerWidget");
  const strip = (v) => Array.isArray(v) ? v.map(strip) : v && typeof v === "object"
    ? Object.fromEntries(Object.entries(v).filter(([k]) => !["image", "carouselImage", "__typename", "ingredientsFrLocale", "ingredientImage"].includes(k)).map(([k, x]) => [k, strip(x)])) : v;
  save("nutrition-explorer.json", { url: "https://www.bk.com/nutrition-explorer", dataUrl: explorer.url.split("?")[0], retrievedAt: explorer.at,
    note: "bk.com/nutrition. Per item: nutrition (without its default modifiers) and nutritionWithModifiers (as served). Images dropped.",
    sections: strip(widget.menu.options) });
  console.log(`explorer: ${widget.menu.options.reduce((a, s) => a + (s.options?.length ?? 0), 0)} items`);
  await browser.close();
}

if (storeOut) await captureSite();
else {
if (!only || only === "pdf") await capturePdf();
if (!only || only === "site") await captureSite();
}
