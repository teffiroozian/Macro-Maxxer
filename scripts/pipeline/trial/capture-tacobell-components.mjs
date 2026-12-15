// Capture customize options for the products inside Taco Bell's "served with" pages.
// Usage: node scripts/pipeline/trial/capture-tacobell-components.mjs
//
// Some menu cards (Cantina Chicken Bowl, Nacho Fries) open a page that wraps the real product with a side
// (a salsa packet, a dip). That wrapper page carries no customize options; the product inside it does, on its
// own public item page (/food/<section>/<code>). This reads each wrapper's groups from combo-groups.json, loads
// the inner products' public pages and keeps the page data Taco Bell itself embeds (__NEXT_DATA__ product.
// customizationOptions), in the same compact shape as item-options.json. Plain public page loads only: no
// login, no ordering API.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve("data/restaurants/staging/tacobell");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (p) => JSON.parse(readFileSync(resolve(dir, p), "utf8"));
const options = read(cfg.evidence.itemOptions);
const groups = read(cfg.evidence.comboGroups).pages;
const store = cfg.sampledStore;

const hasOptions = (g) => Object.values(g ?? {}).some(v => Array.isArray(v) && v.some(o => o?.[0]));
const wrappers = Object.entries(options.products).filter(([code, p]) => !hasOptions(p.g) && groups[p.url]
  && groups[p.url].groups.every(g => !g.drink) && !/\b(combo|box|pack|kit)\b/i.test(p.n));
const wanted = new Map();
for (const [code, p] of wrappers) for (const g of groups[p.url].groups) for (const w of g.swaps)
  if (w[0] !== code && !options.products[w[0]]) wanted.set(w[0], { name: w[1], parent: p.url });

const opt = (o) => o && o.name ? [o.name, o.code, o.calories, o.accurateCalorie, o.foodType,
  (o.variantOptions ?? []).map(v => [v.modifierType, v.code, v.calories, v.accurateCalorie, v.groupDefaultItem ? 1 : 0]),
  o.isHasDefaultItem ? 1 : 0, o.defaultProtein ? 1 : 0] : [null, null, null, null, null, [], 0, 0];
const products = {};
for (const [code, { name, parent }] of wanted) {
  // Not sold at the sampled store: read it from the default menu (no store picked), as capture-tacobell.mjs does.
  let prod, res;
  for (const q of [`?store=${store}`, ""]) {
    res = await fetch(`https://www.tacobell.com/food/${parent.split("/")[2]}/${code}${q}`, { headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36" } });
    const m = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(await res.text());
    prod = m && JSON.parse(m[1]).props.pageProps.product;
    if (prod?.code === code) break;
    await new Promise(r => setTimeout(r, 700));
  }
  if (!prod || prod.code !== code) { console.log(`! ${code} ${name}: no product data (HTTP ${res.status})`); continue; }
  const g = {};
  for (const [k, v] of Object.entries(prod.customizationOptions ?? {}))
    g[k] = Array.isArray(v) ? v.map(opt) : v && typeof v === "object" ? { name: v.name, code: v.code, calories: v.calories, acc: v.accurateCalorie } : v;
  products[code] = { n: prod.name, url: `/food/${parent.split("/")[2]}/${code}`, parent, ft: prod.foodType, cal: prod.calories, acc: prod.accurateCalorie,
    nix: prod.nutritionIXID ?? null, at: new Date().toISOString(), g };
  console.log(`${code} ${prod.name} (in ${parent}): ${Object.values(g).filter(Array.isArray).reduce((n, v) => n + v.filter(o => o[0]).length, 0)} options`);
  await new Promise(r => setTimeout(r, 700));
}
writeFileSync(resolve(dir, "evidence/component-options.json"), JSON.stringify({
  source: "https://www.tacobell.com", store, capturedAt: new Date().toISOString(),
  method: "public item pages /food/<section>/<code>: the page's own embedded data (__NEXT_DATA__ product.customizationOptions). Passive capture of what the page loads; no login, no ordering API.",
  note: "Products inside served-with wrapper pages (Cantina items, Nacho Fries, Chips and Nacho Supreme Dip). Same option shape as item-options.json; parent is the menu card's page.",
  products }, null, 1) + "\n");
console.log(`saved ${Object.keys(products).length} component products`);
