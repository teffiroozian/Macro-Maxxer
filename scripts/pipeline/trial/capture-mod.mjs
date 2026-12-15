// Saves MOD Pizza evidence for the trial import. Usage: node scripts/pipeline/trial/capture-mod.mjs [storeId]
//   evidence/nutrition-table.json   modpizza.com/nutrition/ (MOD's current table: calories and allergens only)
//   evidence/fresh-nutrition.json   modpizza.com/mod-fresh-nutrition/ (MOD's July 2023 page: full panels on some rows)
//   evidence/ordering-<store>.json  orders.modpizza.com/store/<id>: the store's menu tree from __NEXT_DATA__,
//                                   trimmed to names, calories, defaults and selection rules
// Plain HTTP works for all three. Publishes nothing.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const stores = process.argv.slice(2).some((a) => /^\d+$/.test(a)) ? process.argv.slice(2).filter((a) => /^\d+$/.test(a)) : ["4080", "4168"];
const dir = resolve("data/restaurants/staging/mod/evidence");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36";
const get = async (url) => { const r = await fetch(url, { headers: { "user-agent": UA } }); if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.text(); };
const text = (s) => s.replace(/<span class="sr-only">.*?<\/span>/gs, "").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&").replace(/&#0?39;|&#8217;|&rsquo;/g, "’").replace(/&#8211;|&ndash;/g, "–").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const num = (t) => { const m = /^(<)?\s*([\d.,]+)$/.exec(t); return !m ? { raw: t } : m[1] ? { raw: t, lessThan: Number(m[2]) } : { raw: t, value: Number(m[2].replace(/,/g, "")) }; };
const retrievedAt = new Date().toISOString();
mkdirSync(dir, { recursive: true });

// The current and the 2023 pages share one table layout (class prefix mp-nutrition__ or mp-mfn__): a <tr> per row,
// the row name in <th>, each cell a label span and a value span (allergen cells carry a "contains" marker instead).
const METRICS = { "CALORIES (kcal)": "calories", "CALORIES FROM FAT (kcal)": "caloriesFromFat", "TOTAL FAT (g)": "totalFat", "SATURATED FAT (g)": "satFat",
  "TRANSFAT (g)": "transFat", "CHOLESTEROL (mg)": "cholesterol", "SODIUM (mg)": "sodium", "CARBOHYDRATE (g)": "carbs", "DIETARY FIBER (g)": "fiber", "SUGARS (g)": "sugars", "PROTEIN (g)": "protein" };
const ALLERGENS = /MILK|EGG|FISH|SHELLFISH|NUTS|WHEAT|PEANUT|SOY|SESAME/;
function readTables(html) {
  const sections = [];
  for (const card of html.split(/<table class="mp-(?:nutrition|mfn)__table"/).slice(1)) {
    const body = card.slice(0, card.indexOf("</table>"));
    const title = text(/<span class="mp-(?:nutrition|mfn)__title">(.*?)<\/span>/s.exec(body)?.[1] ?? "");
    const rows = [];
    for (const tr of body.split(/<tr\b/).slice(1)) {
      const th = /<th[^>]*class="mp-(?:nutrition|mfn)__item"[^>]*>(.*?)<\/th>/s.exec(tr);
      if (!th) continue;
      const values = {}, allergens = [];
      for (const [, c] of tr.matchAll(/<td[^>]*>(.*?)<\/td>/gs)) {
        const head = text(/__label"[^>]*>(.*?)<\/span>/s.exec(c)?.[1] ?? "");
        const v = /__value"[^>]*>(.*?)<\/span>/s.exec(c);
        if (METRICS[head]) values[METRICS[head]] = num(text(v?.[1] ?? ""));
        else if (ALLERGENS.test(head) && /class="contains"/.test(c)) allergens.push(head);
      }
      rows.push({ name: text(th[1].replace(/<span aria-hidden="true">.*?<\/span>/s, "")) || text(th[1]), values, allergens });
    }
    sections.push({ title, rows });
  }
  return sections;
}
// The archived page (MOD's own nutrition page as the Internet Archive saved it, last full version "Updated August 22, 2025"):
// sections by <h3>, signature pizzas and salads grouped by a nutrition__title, a row per menu-item__nutrition, each value
// in an aria-label "<value> <METRIC>".
function readArchived(html) {
  const sections = []; let section = null, group = null;
  const tokens = [...html.matchAll(/<div class="col-sm-12 col-md-1 menu-cat[^"]*hidden-sm-down">.*?<h3>(.*?)<\/h3>(.*?)<\/div>|class="nutrition__title[^"]*">(.*?)<\/span>|<div class="row menu-item__nutrition">(.*?)<\/div><\/div>(?=<div class="row menu-item__nutrition">|<\/div>|<span|\s*<div class="card")/gs)];
  for (const m of tokens) {
    if (m[1] !== undefined) { section = { title: text(m[1]), per: text(m[2]) || null, rows: [] }; sections.push(section); group = null; continue; }
    if (m[3] !== undefined) { group = text(m[3]) || null; continue; }
    const name = text(/<strong>(.*?)<\/strong>/s.exec(m[4])?.[1] ?? "");
    const values = {};
    for (const [, v, head] of m[4].matchAll(/aria-label="([^"]*?) ((?:[A-Z]+(?:&nbsp;| ))*?(?:CALORIES|FAT|TRANSFAT|CHOLESTEROL|SODIUM|CARBOHYDRATE|FIBER|SUGARS|PROTEIN)[^"]*?\((?:kcal|g|mg)\))"/g)) {
      const k = METRICS[head.replace(/&nbsp;/g, " ")]; if (k) values[k] = num(text(v));
    }
    section?.rows.push({ ...(group ? { group } : {}), name, values });
  }
  return sections.filter((s) => s.rows.length);
}

const NUT_URL = "https://modpizza.com/nutrition/";
const nut = await get(NUT_URL);
const nutSections = readTables(nut);
const updated = /Updated ([A-Z][a-z]+,? \d{4})/.exec(text(nut))?.[1] ?? null;
writeFileSync(resolve(dir, "nutrition-table.json"), JSON.stringify({ url: NUT_URL, retrievedAt, updated, sections: nutSections }, null, 1) + "\n");

const FRESH_URL = "https://modpizza.com/mod-fresh-nutrition/";
const fresh = await get(FRESH_URL);
const freshUpdated = /Updated ([A-Z][a-z]+ \d+, \d{4})/.exec(text(fresh))?.[1] ?? null;
writeFileSync(resolve(dir, "fresh-nutrition.json"), JSON.stringify({ url: FRESH_URL, retrievedAt, updated: freshUpdated, sections: readTables(fresh) }, null, 1) + "\n");

// The last full nutrition table MOD published (the live page went calories-only in August 2026).
const ARCHIVE_TS = "20260613183754";
const ARCHIVE_URL = `https://web.archive.org/web/${ARCHIVE_TS}id_/https://modpizza.com/nutrition/`;
// A fixed copy, so a saved one is kept (--archive reads it again): the Internet Archive rate-limits repeat visits.
if (process.argv.includes("--archive") || !existsSync(resolve(dir, "nutrition-2025.json"))) {
const archived = await get(ARCHIVE_URL);
const archUpdated = /Updated ([A-Z][a-z]+ \d+, \d{4})/.exec(text(archived))?.[1] ?? null;
writeFileSync(resolve(dir, "nutrition-2025.json"), JSON.stringify({ url: "https://modpizza.com/nutrition/", archiveUrl: ARCHIVE_URL, archivedAt: ARCHIVE_TS, retrievedAt,
  updated: archUpdated, sections: readArchived(archived) }, null, 1) + "\n");
}

// Ordering menu: keep what the import reads, drop prices, images and ids it doesn't need.
for (const store of stores) {
const ORDER_URL = `https://orders.modpizza.com/store/${store}`;
const page = await get(ORDER_URL);
const next = JSON.parse(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(page)[1]);
const menu = next.props.pageProps.initialProps.serverState.queries.find((q) => q.queryKey[0] === "menu").state.data.flat().filter((c) => c && c.products);
const keepGroup = (g) => ({ id: g.id, globalId: g.global_id, name: g.description, min: g.min_selections, max: g.max_selections,
  requires: g.requires_user_selection, quantity: g.supports_quantity_selection, hidden: g.is_hidden || undefined, options: (g.options ?? []).map(keepOption) });
const keepOption = (o) => ({ id: o.id, globalId: o.global_option_id, name: o.name, calories: o.calories, maxCalories: o.max_calories ?? undefined,
  default: o.is_default || undefined, inverted: o.is_inverted || undefined, available: o.is_available === false ? false : undefined,
  description: o.description || undefined, groups: o.option_groups?.length ? o.option_groups.map(keepGroup) : undefined });
const categories = menu.map((c) => ({ name: c.name, hidden: c.is_hidden || undefined, products: (c.products ?? []).map((p) => ({
  id: p.id, globalId: p.global_id, name: p.name.trim(), description: p.description, calories: p.calories, maxCalories: p.max_calories,
  disabled: p.is_disabled || undefined, groups: (p.option_groups ?? []).map(keepGroup) })) }));
writeFileSync(resolve(dir, `ordering-${store}.json`), JSON.stringify({ url: ORDER_URL, retrievedAt, store, categories }) + "\n");
console.log(`store ${store}: ` + categories.map((c) => `${c.name} ${c.products.length}`).join(", "));
}

console.log(`nutrition table: ${nutSections.reduce((n, s) => n + s.rows.length, 0)} rows (updated ${updated})`);
