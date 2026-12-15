// Capture Wendy's evidence for the trial import. Usage: node scripts/pipeline/trial/capture-wendys.mjs [--only menu|nutrition]
// Source map (see data/restaurants/staging/wendys/import.config.json):
//   menu      order.wendys.com national menu (Next.js). Category and product data is read from the page's
//             React Server Components payload (the same request the site makes when you click a link).
//   nutrition Wendy's NutritionServices endpoint the product page calls (api.app.prd.wendys.digital). It returns
//             the full label for a product with any list of components, so it is also the ordering data for edits.
// Every page and every response is captured up front, combos, sizes and versions included.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { headlessShell } from "../../freshness/lib.mjs"; // not the installed Chrome app: macOS warns when a job opens it
import { resolve } from "node:path";

const OUT = resolve("data/restaurants/staging/wendys/evidence");
mkdirSync(OUT, { recursive: true });
const ORIGIN = "https://order.wendys.com";
const BASE = "/us/en/national/menu";
const NUTRITION = "https://api.app.prd.wendys.digital/web-client-gateway/NutritionServices/rest/nutritionalData";
const NUTRITION_QUERY = { channel: "WEB", cntry: "US", lang: "en", sourceCode: "ORDER.WENDYS", version: "2.26.3" };
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const now = () => new Date().toISOString();
const save = (name, data) => writeFileSync(resolve(OUT, name), JSON.stringify(data, null, 1) + "\n");
const load = (name) => JSON.parse(readFileSync(resolve(OUT, name), "utf8"));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ---- RSC payload: "<id>:<json>" lines. "$Q<id>" / "$W<id>" point at other lines.
function rscLines(text) {
  const out = new Map();
  for (const line of text.split("\n")) {
    const m = /^([0-9a-f]+):([[{"].*)$/.exec(line);
    if (!m) continue;
    try { out.set(m[1], JSON.parse(m[2])); } catch { /* not JSON (text chunk) */ }
  }
  return out;
}
function deref(value, lines, depth = 0) {
  if (depth > 20) return value;
  if (typeof value === "string") {
    const m = /^\$[QW]([0-9a-f]+)$/.exec(value);
    return m && lines.has(m[1]) ? deref(lines.get(m[1]), lines, depth + 1) : value;
  }
  if (Array.isArray(value)) return value.map(v => deref(v, lines, depth));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deref(v, lines, depth)]));
  return value;
}
function findAll(value, pred, out = []) {
  if (Array.isArray(value)) value.forEach(v => findAll(v, pred, out));
  else if (value && typeof value === "object") { if (pred(value)) out.push(value); Object.values(value).forEach(v => findAll(v, pred, out)); }
  return out;
}
// Modifier ingredient lists are long legal text; the product description stays.
function trim(value, key) {
  if (Array.isArray(value)) return value.map(v => trim(v));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([k]) => !(k === "description" && key === "option")).map(([k, v]) => [k, trim(v, ["modifiers", "options", "default", "extra", "required", "bases", "freestyle"].includes(k) || key === "option" ? "option" : k)]));
  return value;
}

async function captureMenu() {
  const browser = await chromium.launch({ headless: true, executablePath: headlessShell() });
  const page = await browser.newPage();
  await page.goto(ORIGIN + BASE, { waitUntil: "domcontentloaded" });
  const rsc = async (path) => {
    for (let attempt = 1; ; attempt++) {
      const [status, text] = await page.evaluate(async (u) => { const r = await fetch(u, { headers: { RSC: "1" } }); return [r.status, await r.text()]; }, path);
      if (status === 200) return text;
      if (attempt >= 4) throw new Error(`${path}: HTTP ${status}`);
      await sleep(1000 * attempt);
    }
  };

  // 1. Categories, in the order the menu shows them, with their daypart section.
  const rootText = await rsc(BASE);
  const root = [...rscLines(rootText).values()];
  const sections = findAll(root, o => typeof o.headline === "string" && o.size === "large").map(o => o.headline);
  const categories = []; const seen = new Set();
  // Section blocks: ["$","section",null,{children:[[headline], ..., [links]]}]
  const sectionNodes = findAll(root, o => Array.isArray(o.children) && JSON.stringify(o.children).includes('"headline"') && JSON.stringify(o.children).includes('"href":"menu/'));
  for (const node of sectionNodes) {
    const headline = findAll(node, o => typeof o.headline === "string" && o.size === "large")[0]?.headline;
    if (!headline) continue;
    for (const link of findAll(node, o => typeof o.href === "string" && /^menu\/[a-z0-9-]+$/.test(o.href) && typeof o.headline === "string")) {
      const slug = link.href.slice(5), key = `${headline}|${slug}`;
      if (seen.has(key)) continue; seen.add(key);
      categories.push({ slug, name: link.headline, daypart: headline, order: categories.length });
    }
  }
  if (!categories.length) throw new Error("no categories found on the menu page");
  save("menu-categories.json", { url: ORIGIN + BASE, retrievedAt: now(), sections, categories });
  console.log(`categories: ${categories.length} (${[...new Set(categories.map(c => c.daypart))].join(", ")})`);

  // 2. Category pages: product list with listed calories, variant ids and dayparts.
  const categoryPages = {};
  for (const c of categories) {
    if (categoryPages[c.slug]) continue;
    const text = await rsc(`${BASE}/${c.slug}`);
    const lines = rscLines(text);
    const lists = findAll([...lines.values()], o => Array.isArray(o.products) && o.products.every(p => p && p.slug));
    categoryPages[c.slug] = { url: `${ORIGIN}${BASE}/${c.slug}`, retrievedAt: now(), products: deref(lists[0]?.products ?? [], lines) };
    console.log(`  ${c.slug}: ${categoryPages[c.slug].products.length} products`);
  }
  save("category-pages.json", categoryPages);

  // 3. Product pages: every product once (some appear in several categories), with every size, version and combo part.
  const productPages = existsSync(resolve(OUT, "product-pages.json")) && process.argv.includes("--resume") ? load("product-pages.json") : {};
  for (const [slug, cp] of Object.entries(categoryPages)) for (const p of cp.products) {
    const path = `${slug}/${p.slug}`;
    if (productPages[path]) continue;
    const text = await rsc(`${BASE}/${path}`);
    const lines = rscLines(text);
    const props = findAll([...lines.values()], o => "nutritionalDisclaimer" in o && "id" in o)[0];
    if (!props) { productPages[path] = { url: `${ORIGIN}${BASE}/${path}`, retrievedAt: now(), error: "no product data in page" }; console.log(`  ! ${path}`); continue; }
    productPages[path] = { url: `${ORIGIN}${BASE}/${path}`, retrievedAt: now(), product: trim(deref(props, lines)) };
    process.stdout.write(".");
  }
  console.log();
  save("product-pages.json", productPages);
  await browser.close();
}

// ---- Nutrition service
async function nutrition(products) {
  const qs = new URLSearchParams({ data: JSON.stringify({ siteNum: "", products }), ...NUTRITION_QUERY });
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(`${NUTRITION}?${qs}`, { headers: { Origin: ORIGIN, Referer: ORIGIN + "/", "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36" } });
      const body = await r.json();
      if (body.serviceStatus === "SUCCESS" && body.data) return body.data;
      if (attempt >= 4) return { error: body.serviceStatus ?? `HTTP ${r.status}` };
    } catch (e) { if (attempt >= 4) return { error: String(e.message ?? e) }; }
    await sleep(800 * attempt);
  }
}
async function pool(tasks, n = 6) {
  let i = 0; const run = async () => { while (i < tasks.length) { const t = tasks[i++]; await t(); } };
  await Promise.all(Array.from({ length: n }, run));
}
const MOD_LISTS = ["default", "extra", "required", "bases"];
function modifierEntries(variant) {
  const out = [];
  for (const list of MOD_LISTS) for (const m of variant.modifiers?.[list] ?? []) {
    if (m.type === "SWAP" || Array.isArray(m.options)) for (const o of m.options ?? []) out.push({ list, swap: m, ...o });
    else out.push({ list, ...m });
  }
  return out;
}
export function allVariants(productPages) {
  const variants = new Map();
  const visit = (product) => {
    for (const [, v] of product.availableVariants ?? []) if (v?.externalId && !variants.has(v.id)) variants.set(v.id, v);
    for (const item of product.items ?? []) for (const p of item.products ?? []) visit(p);
  };
  for (const page of Object.values(productPages)) if (page.product) visit(page.product);
  return variants;
}

async function captureNutrition() {
  const productPages = load("product-pages.json");
  const variants = allVariants(productPages);
  // Variants the page data leaves out (config.missingVariants, e.g. the Cinnabon Pull-Apart): still ask for their panel.
  const { missingVariants = {} } = JSON.parse(readFileSync(resolve(OUT, "../import.config.json"), "utf8"));
  for (const m of Object.values(missingVariants)) if (!variants.has(m.variantId)) variants.set(m.variantId, { id: m.variantId, name: m.name, externalId: m.externalId, modifiers: {} });
  // a. Each variant as served (empty component list = the standard recipe).
  const items = {};
  await pool([...variants.values()].map(v => async () => { items[v.externalId] ??= { variantIds: [], name: v.name, data: await nutrition([{ id: v.externalId, components: [] }]) }; items[v.externalId].variantIds.push(v.id); }));
  save("nutrition-items.json", { url: NUTRITION, query: NUTRITION_QUERY, retrievedAt: now(), note: "components: [] returns the standard recipe", items });
  console.log(`nutrition: ${Object.keys(items).length} variants`);

  // b. Each component on its own: 100 units (the service multiplies its per-unit values, so dividing by 100 gives
  //    them to 0.1 cal), and one unit at Light (action 16) and Extra (action 4), which the service returns per unit.
  const components = {};
  for (const v of variants.values()) for (const m of modifierEntries(v)) if (m.externalId) components[m.externalId] ??= { names: new Set(), types: new Set() };
  for (const v of variants.values()) for (const m of modifierEntries(v)) if (m.externalId) { components[m.externalId].names.add(m.name.trim()); components[m.externalId].types.add(m.type); }
  const compOut = {};
  await pool(Object.entries(components).map(([id, c]) => async () => {
    const one = (q, action) => [{ id: "0", components: [{ id, quantity: q, ...(action !== undefined ? { action } : {}) }] }];
    compOut[id] = { names: [...c.names], types: [...c.types], x100: await nutrition(one(100)), x1: await nutrition(one(1)),
      ...(c.types.has("SIZE") ? { light: await nutrition(one(1, 16)), extra: await nutrition(one(1, 4)) } : {}) };
  }));
  save("nutrition-components.json", { url: NUTRITION, query: NUTRITION_QUERY, retrievedAt: now(),
    note: "x100: 100 units of the component alone (divide by 100). light/extra: one unit with action 16 (Light) or 4 (Extra). Product id 0: components are looked up by id alone.", components: compOut });
  console.log(`nutrition: ${Object.keys(compOut).length} components`);

  // c. Each variant without each of its included components: the official total for that removal, and the check
  //    on how many units of the component the recipe holds.
  const removals = {};
  const tasks = [];
  for (const v of variants.values()) {
    const included = modifierEntries(v).filter(m => m.externalId && (m.isPartOfRecipe || (m.swap && m.swap.defaultOptionId === m.id)) && m.list !== "extra");
    if (!included.length) continue;
    const ids = [...new Set(included.map(m => m.externalId))];
    for (const drop of ids) tasks.push(async () => {
      removals[`${v.externalId}|${drop}`] = await nutrition([{ id: v.externalId, components: ids.filter(i => i !== drop).map(i => ({ id: i, quantity: 1 })) }]);
    });
    tasks.push(async () => { removals[`${v.externalId}|*`] = await nutrition([{ id: v.externalId, components: ids.map(i => ({ id: i, quantity: 1 })) }]); });
  }
  await pool(tasks);
  save("nutrition-removals.json", { url: NUTRITION, query: NUTRITION_QUERY, retrievedAt: now(),
    note: "key '<variant externalId>|<component>': the variant with its listed recipe components minus that one. '|*': all listed components, which should equal the standard recipe.", removals });
  console.log(`nutrition: ${Object.keys(removals).length} removal checks`);
}

if (!only || only === "menu") await captureMenu();
if (!only || only === "nutrition") await captureNutrition();
