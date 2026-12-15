// Capture Taco Bell's live menu into the evidence files the config engine reads (config-import.mjs tacobell).
// Usage: node scripts/pipeline/trial/capture-tacobell.mjs [--out <dir>] [--raw <dir>]
//
// Plain public page loads only (no login, no ordering API), so it runs anywhere tacobell.com answers (Tef's Mac;
// the cloud is blocked). Every file keeps the shape of the first capture (Dec 2026, done by hand in a browser):
//   catalog-browser.json        each menu category page's product list (the server-rendered section HTML)
//   nutrition-browser-rows.json the Nutritionix table tacobell.com/nutrition/info links to, row by row
//   item-options.json           every menu item's page data (__NEXT_DATA__ product): customize options + groups
//   combo-groups.json           pages with product groups (combos, boxes, packs), every swap with its sizes
//   item-pages.json             every menu item's page record: calories, its parts, its Nutritionix label
//   bundle-pages.json           party packs and kits as slots
//   protein-versions.json       version pages (Chalupa Supreme - Chicken) with the version's own protein
//   nutrition-calculator.json   Taco Bell's Nutritionix calculator data (ingredients per 100 g, item recipes)
// component-options.json comes after this from capture-tacobell-components.mjs (it reads the files above).
// --raw also saves the calculator's raw JSON there for review.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const dir = resolve("data/restaurants/staging/tacobell");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const out = resolve(arg("--out") ?? resolve(dir, "evidence"));
const raw = arg("--raw") ? resolve(arg("--raw")) : null;
mkdirSync(out, { recursive: true }); if (raw) mkdirSync(raw, { recursive: true });
const ORIGIN = "https://www.tacobell.com", STORE = cfg.sampledStore, Q = `?store=${STORE}`;
const UA = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36" };
const now = () => new Date().toISOString();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const save = (name, value) => { writeFileSync(resolve(out, name), JSON.stringify(value, null, 1) + "\n"); console.log(`saved ${name}`); };

async function get(url, { tries = 3 } = {}) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (res.ok) { await sleep(500); return res; }
      if (i >= tries) throw new Error(`HTTP ${res.status}`);
    } catch (e) { if (i >= tries) throw new Error(`${url}: ${e.message}`); }
    await sleep(2000 * i);
  }
}
const html = async (url) => (await get(url)).text();
// Taco Bell's page data carries some names HTML-encoded ("Taco &amp; Burrito"); the menu shows them decoded.
const entities = (s) => typeof s !== "string" ? s : s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&reg;/g, "®").replace(/&trade;/g, "™").replace(/&amp;/g, "&");
const decodeNames = (v) => Array.isArray(v) ? v.map(decodeNames) : v && typeof v === "object"
  ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "name" ? entities(x) : decodeNames(x)])) : v;
const nextData = (h) => { const m = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(h); return m ? decodeNames(JSON.parse(m[1])) : null; };
// Items the sampled store doesn't list are read from the default menu (no store picked): one store can lack a national item.
const onlyDefault = new Set();
const product = async (path, q = onlyDefault.has(path) ? "" : Q) => nextData(await html(`${ORIGIN}${path}${q}`))?.props?.pageProps?.product ?? null;

// ---- Catalog: every menu category page (merch left out). Keep the server-rendered product-list section.
const catalog = [], cats = new Map();
for (const q of [Q, ""]) {
  const root = nextData(await html(`${ORIGIN}/food${q}`)).props.pageProps;
  const slugs = root.productCategories.filter(c => !c.hideFromMenu && c.slug && c.slug !== "/food/merch").map(c => c.slug);
  const sampled = new Set(cats.keys());
  for (const slug of slugs) {
    const h = await html(`${ORIGIN}${slug}${q}`);
    const start = h.search(/<section class="[^"]*styles_product-list__/);
    if (start < 0) { console.log(`! ${slug}${q}: no product list`); continue; }
    let section = h.slice(start, h.indexOf("</section>", start) + "</section>".length);
    if (!q) {   // keep only the cards the sampled store doesn't have
      const [head, ...cards] = section.split(/(?=<[^<>]*styles_product-card__)/);
      const extra = cards.filter(c => { const href = /href="([^"?]+)/.exec(c)?.[1]; return href && !sampled.has(href); });
      if (!extra.length) continue;
      section = head + extra.join("");
    }
    catalog.push({ label: slug.replace("/food/", ""), url: `${ORIGIN}${slug}${q}`, observedAt: now(), html: section });
    for (const chunk of section.split("styles_product-card__").slice(1)) {
      const href = /href="([^"?]+)/.exec(chunk)?.[1];
      if (!href) continue;
      if (!q) onlyDefault.add(href);
      cats.set(href, [...(cats.get(href) ?? []), slug.replace("/food/", "")]);
    }
    console.log(`${slug}${q || " (default menu)"}: ${section.split("styles_product-card__").length - 1} cards`);
  }
}
console.log(`only on the default menu: ${[...onlyDefault].join(", ") || "none"}`);
save("catalog-browser.json", catalog);

// ---- Nutrition table (Nutritionix page tacobell.com/nutrition/info links to), as rendered rows.
const NIX_MENU = "https://www.nutritionix.com/taco-bell/menu/premium";
const decode = (s) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&reg;/g, "®").replace(/&trade;/g, "™").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const menuHtml = await html(NIX_MENU);
const updated = /Last Updated:<\/strong>\s*([\d/]+)/.exec(menuHtml)?.[1];
const rows = [];
for (const tr of menuHtml.matchAll(/<tr([^>]*)>(.*?)<\/tr>/gs)) {
  const cls = /class="([^"]*)"/.exec(tr[1])?.[1] ?? "";
  if (cls === "subCategory") { rows.push({ cells: [decode(/<h3>(.*?)<\/h3>/s.exec(tr[2])?.[1] ?? tr[2]).toUpperCase()] }); continue; }
  const tds = [...tr[2].matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map(m => m[1]);
  if (tds.length < 12) continue;
  const name = /<a class="nmItem"[^>]*>(.*?)<\/a>/s.exec(tds[0]);
  const id = /<a class="nmItem"[^>]*id="([^"]+)"/.exec(tds[0])?.[1];
  rows.push({ cells: [name ? `${decode(name[1])}\n[more info]` : decode(tds[0]), ...tds.slice(1).map(decode)], ...(id ? { id } : {}) });
}
const [m, d, y] = (updated ?? "").split("/");
save("nutrition-browser-rows.json", { url: NIX_MENU, linkedFrom: `${ORIGIN}/nutrition/info`, method: "server HTML (plain fetch), table rows as text",
  retrievedAt: now(), sourceUpdatedAt: y ? `${y}-${m}-${d}T00:00:00Z` : null, rows });

// ---- Item pages: one load per menu item.
const opt = (o) => o && o.name ? [o.name, o.code, o.calories, o.accurateCalorie, o.foodType,
  (o.variantOptions ?? []).map(v => [v.modifierType, v.code, v.calories, v.accurateCalorie, v.groupDefaultItem ? 1 : 0]),
  o.isHasDefaultItem ? 1 : 0, o.defaultProtein ? 1 : 0] : [null, null, null, null, null, [], 0, 0];
const variantOpt = (v) => [v.name, v.code, v.calories, v.accurateCalorie, v.nutritionInfo?.url ?? null, v.drinkSize ?? null, v.groupDefaultItem ? 1 : 0];
const options = (co) => Object.fromEntries(Object.entries(co ?? {}).map(([k, v]) => [k, k === "variantOptions" ? (v ?? []).map(variantOpt)
  : Array.isArray(v) ? v.map(opt) : v && typeof v === "object" ? { name: v.name, code: v.code, calories: v.calories, acc: v.accurateCalorie } : v]));
const groupDefault = (g) => g.defaultVariantProduct ?? g.defaultBaseProduct ?? null;
const pg = (g) => [g.title, g.groupID, g.defaultQuantity, g.minimumQuantity, g.maximumQuantity, g.drinkSwap ? 1 : 0, g.sauceSwap ? 1 : 0,
  g.defaultBaseProduct?.code ?? null, g.defaultVariantProduct?.code ?? null,
  (g.swapList ?? []).map(s => [s.code, s.name, s.calories, s.accurateCalorie ?? null, s.foodType ?? null])];
const comboGroup = (g) => ({ id: g.groupID, title: g.title, dq: g.defaultQuantity, min: g.minimumQuantity, max: g.maximumQuantity,
  drink: Boolean(g.drinkSwap), sauce: Boolean(g.sauceSwap), defBase: g.defaultBaseProduct?.code ?? null,
  defVar: g.defaultVariantProduct ? [g.defaultVariantProduct.code, g.defaultVariantProduct.name, g.defaultVariantProduct.calories] : null,
  swaps: (g.swapList ?? []).map(s => [s.code, s.name, s.calories, s.accurateCalorie ?? null,
    (s.customizationOptions?.variantOptions ?? []).map(v => [v.name, v.code, v.calories, v.accurateCalorie, v.drinkSize ?? null, v.groupDefaultItem ? 1 : 0])]) });
// Groups with the same id are one slot (a 12-taco pack is two groups of 6): quantities add up.
const merged = (groups) => { const by = new Map();
  for (const g of groups) { const s = by.get(g.groupID); if (s) s.quantity += g.defaultQuantity; else by.set(g.groupID, { g, quantity: g.defaultQuantity }); }
  return [...by.values()]; };

async function label(url) {
  if (!url) return null;
  const h = await html(url);
  const v = (k) => { const m = new RegExp(`value${k}\\s*:\\s*(-?[\\d.]+)`).exec(h); return m ? Number(m[1]) : null; };
  const name = /itemName\s*:\s*'((?:[^'\\]|\\.)*)'/.exec(h)?.[1]?.replace(/\\'/g, "'");
  const unrounded = { calories: v("Calories"), totalFat: v("TotalFat"), satFat: v("SatFat"), transFat: v("TransFat"), cholesterol: v("Cholesterol"),
    sodium: v("Sodium"), carbs: v("TotalCarb"), fiber: v("Fibers"), sugars: v("Sugars"), protein: v("Proteins") };
  return unrounded.calories === null ? null : { url, labelName: name ? decode(name) : null, retrievedAt: now(), unrounded };
}

const itemOptions = {}, comboPages = {}, itemPages = [], bundlePages = [], versionCodes = new Set(), partCodes = new Map();
const prev = existsSync(resolve(dir, "evidence/protein-versions.json")) ? JSON.parse(readFileSync(resolve(dir, "evidence/protein-versions.json"), "utf8")) : { products: {} };
for (const code of Object.keys(prev.products)) versionCodes.add(code);
for (const href of cats.keys()) {
  let p;
  try { p = await product(href); } catch (e) { console.log(`! ${href}: ${e.message}`); continue; }
  if (!p) { console.log(`! ${href}: no product data`); continue; }
  const at = now(), groups = p.productGroups ?? [];
  itemOptions[p.code] = { n: p.name, url: href, cats: cats.get(href), ft: p.foodType, cal: p.calories, acc: p.accurateCalorie,
    nix: p.nutritionIXID ?? undefined, at, g: options(p.customizationOptions), pg: groups.map(pg) };
  if (groups.length) comboPages[href] = { name: p.name, code: p.code, groups: groups.map(comboGroup) };
  const parts = merged(groups).map(({ g, quantity }) => { const d = groupDefault(g) ?? {};
    return { quantity, code: d.code ?? null, name: d.name ?? null, calories: d.calories ?? null, accurateCalories: d.accurateCalorie ?? null,
      choice: g.drinkSwap ? "drink" : null, size: g.drinkSwap ? d.drinkSize ?? null : null, minimum: g.minimumQuantity, swapOptions: (g.swapList ?? []).length }; });
  const ownLabel = !groups.length && p.nutritionIXID ? await label(p.nutritionIXID).catch(e => (console.log(`! label ${href}: ${e.message}`), null)) : null;
  // Cup sizes: each size has its own Nutritionix label on the page (drinks the table doesn't list yet).
  const sizeLabels = [];
  for (const v of p.customizationOptions?.variantOptions ?? []) if (v.drinkSize && v.nutritionInfo?.url) {
    const l = await label(v.nutritionInfo.url).catch(() => null);
    if (l) sizeLabels.push({ size: v.drinkSize, code: v.code, name: v.name, calories: v.calories, isDefault: Boolean(v.groupDefaultItem), label: l });
  }
  itemPages.push({ url: href, name: p.name, code: p.code, productType: p.productType, calories: p.calories, accurateCalories: p.accurateCalorie,
    retrievedAt: at, nutritionLabel: ownLabel, ...(sizeLabels.length ? { sizeLabels } : {}), parts });
  if (groups.length && (p.productType === "PartyPack" || /\bkit\b/i.test(p.name)))
    bundlePages.push({ url: href, name: p.name, code: p.code, productType: p.productType, calories: p.calories, accurateCalories: p.accurateCalorie,
      retrievedAt: at, description: p.description ?? null, slots: merged(groups).map(({ g, quantity }) => { const d = groupDefault(g) ?? {};
        return { count: quantity, default: { code: d.code ?? null, name: d.name ?? null, calories: d.calories ?? null }, kind: g.drinkSwap ? "drink" : "food",
          options: (g.swapList ?? []).map(s => ({ code: s.code, name: s.name })) }; }) });
  // Versions with another filling (" - Chicken") show up as parts or swaps; their own pages carry that filling's edits.
  for (const g of groups) for (const s of [groupDefault(g), ...(g.swapList ?? [])])
    if (s?.code && /^\d+$/.test(s.code) && / - (Chicken|Steak|Beef|Bacon|Sausage|Potato|Black Beans)$/i.test(s.name ?? "")) versionCodes.add(s.code);
  for (const g of groups) { const d = groupDefault(g);
    if (!g.drinkSwap && d?.code && /^\d+$/.test(d.code)) partCodes.set(d.code, { name: d.name, parent: href }); }
  console.log(`${p.code} ${p.name}: ${groups.length} groups${ownLabel ? ", label" : ""}`);
}
// Parts inside combos and served-with cards that are not menu cards of their own (Birria Dipping Quesadilla inside
// its broth card): their own page's Nutritionix label, so a combo's parts resolve even when the table only lists the pair.
const cardCodes = new Set(Object.keys(itemOptions));
for (const [code, { name, parent }] of partCodes) {
  if (cardCodes.has(code)) continue;
  const path = `/food/${parent.split("/")[2]}/${code}`;
  let p; try { p = await product(path); if (p?.code !== code) p = await product(path, ""); } catch (e) { console.log(`! part ${code} ${name}: ${e.message}`); continue; }
  if (!p || p.code !== code) { console.log(`! part ${code} ${name}: no product data`); continue; }
  const partLabel = p.nutritionIXID ? await label(p.nutritionIXID).catch(() => null) : null;
  itemPages.push({ url: path, name: p.name, code, productType: p.productType, calories: p.calories, accurateCalories: p.accurateCalorie,
    retrievedAt: now(), partOf: parent, nutritionLabel: partLabel, parts: [] });
  console.log(`part ${code} ${p.name}${partLabel ? ": label" : ": no label"}`);
}
save("item-options.json", { source: ORIGIN, store: STORE, capturedAt: now(),
  method: "public item pages: each page's own embedded data (__NEXT_DATA__ product.customizationOptions and productGroups), plain fetch",
  note: "Option arrays: [name, code, calories, accurateCalorie, foodType, modifiers[[type, code, calories, accurateCalorie, groupDefault]], isHasDefaultItem, defaultProtein]. variantOptions: [name, code, calories, accurateCalorie, nutritionixLabel, drinkSize, isPageDefault]. pg: [title, groupID, defaultQty, min, max, drinkSwap, sauceSwap, defaultBase, defaultVariant, swaps[[code,name,calories,accurate,foodType]]]",
  products: itemOptions });
save("combo-groups.json", { source: ORIGIN, store: STORE, capturedAt: now(),
  method: "item page __NEXT_DATA__ product.productGroups with each swap option and its sizes (plain fetch)",
  note: "swaps: [code, name, calories, accurateCalorie, sizes[[name, code, calories, accurate, drinkSize, isComboDefault]]]", pages: comboPages });
save("item-pages.json", { source: ORIGIN, store: STORE, method: "page __NEXT_DATA__ product record; label values from the Nutritionix label the item page links (nutritionIXID)",
  scope: "every menu item (the engine uses a page only where the menu + nutrition table match fails)", items: itemPages });
save("bundle-pages.json", { source: ORIGIN, store: STORE, method: "page __NEXT_DATA__ product record (productGroups and their swap lists)", items: bundlePages });

// ---- Version pages: the version's own included protein with its Remove / Easy / Extra.
const versions = {};
for (const code of versionCodes) {
  let p; try { p = await product(`/food/specialties/${code}`); if (p?.code !== code) p = await product(`/food/specialties/${code}`, ""); } catch (e) { console.log(`! version ${code}: ${e.message}`); continue; }
  if (!p || p.code !== code) { console.log(`! version ${code}: no product data`); continue; }
  const protein = (p.customizationOptions?.proteinOptions ?? []).filter(o => o.defaultProtein)
    .map(o => [o.name, o.code, o.calories, o.accurateCalorie, (o.variantOptions ?? []).map(v => [v.modifierType, v.code, v.calories, v.accurateCalorie]), 1]);
  if (protein.length) versions[code] = { n: p.name, cal: p.calories, acc: p.accurateCalorie, protein };
  console.log(`version ${code} ${p.name}: ${protein.map(o => o[0]).join(", ") || "no default protein"}`);
}
save("protein-versions.json", { source: ORIGIN, store: STORE, capturedAt: now(),
  method: "version item pages /food/specialties/<code> (Next.js page data), product.customizationOptions.proteinOptions (default protein only)",
  note: prev.note ?? "protein: [name, code, calories, accurateCalorie, modifiers[[type, code, calories, accurateCalorie]], defaultProtein].", products: versions });

// ---- Nutrition calculator (Nutritionix embed): its init JSON.
const CALC = "https://www.nutritionix.com/taco-bell/nutrition-calculator/premium";
const calcHtml = await html(CALC);
const initUrl = /calculatorInitUrl\s*=\s*"([^"]+)"/.exec(calcHtml)?.[1];
const calcUpdated = /Last Updated:<\/strong>\s*([\d/]+)/.exec(calcHtml)?.[1];
const buf = Buffer.from(await (await get(initUrl)).arrayBuffer());
let text; try { text = gunzipSync(buf).toString("utf8"); } catch { text = buf.toString("utf8"); }
const init = JSON.parse(text);
if (raw) writeFileSync(resolve(raw, "nutrition-calculator.raw.json"), JSON.stringify({ initUrl, lastUpdated: calcUpdated, init }));
const { compactCalculator } = await import("./tacobell-calculator.mjs");
const compact = compactCalculator(init);
if (compact) save("nutrition-calculator.json", { url: CALC, capturedAt: now(), lastUpdated: calcUpdated ? `Last Updated: ${calcUpdated}` : null, ...compact });
else console.log("! calculator: raw saved only (compaction not written yet)");
console.log("done");
