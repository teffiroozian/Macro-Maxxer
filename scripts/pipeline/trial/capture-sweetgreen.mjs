// Saves Sweetgreen evidence for the trial import. Usage: node scripts/pipeline/trial/capture-sweetgreen.mjs [store-slug ...]
//   evidence/nutrition-<store>.json  sweetgreen.com/nutrition/<store>: Sweetgreen's own nutrition table for that store
//                                    (full panel per menu item, serving grams, allergens) and its ingredient list (grams)
//   evidence/ordering-<store>.json   order.sweetgreen.com GraphQL (the ordering site's own API): the store menu and, for
//                                    every product, its default ingredients and modifier groups, each ingredient with
//                                    calories, protein, carbs, fat and fiber, and what adding or removing it costs
// Plain HTTP works for both (the www site can be slow to answer the first request). Publishes nothing.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const stores = process.argv.slice(2).length ? process.argv.slice(2) : ["union-square"];
const dir = resolve("data/restaurants/staging/sweetgreen/evidence");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36";
const retrievedAt = new Date().toISOString();
mkdirSync(dir, { recursive: true });

async function get(url, tries = 4) {
  for (let i = 1; ; i++) {
    try { const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text(); }
    catch (e) { if (i >= tries) throw new Error(`${url}: ${e.message}`); await new Promise(r => setTimeout(r, 2000 * i)); }
  }
}
const GQL = "https://order.sweetgreen.com/graphql";
async function gql(operationName, query, variables, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(GQL, { method: "POST", signal: AbortSignal.timeout(60000), headers: { "user-agent": UA, "content-type": "application/json",
        "apollographql-client-name": "sweetgreen", "apollographql-client-version": "10.19.1-7f64c79e" }, body: JSON.stringify({ operationName, query, variables }) });
      const j = await r.json();
      if (!r.ok || j.errors) throw new Error(`HTTP ${r.status} ${JSON.stringify(j.errors ?? "").slice(0, 300)}`);
      return j.data;
    } catch (e) { if (i >= tries) throw new Error(`${operationName} ${JSON.stringify(variables)}: ${e.message}`); await new Promise(r => setTimeout(r, 2000 * i)); }
  }
}
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&#8217;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const cell = (t) => { const m = /^(<)?\s*([\d.,]+)$/.exec(t); return !m ? { raw: t } : m[1] ? { raw: t, lessThan: Number(m[2].replace(/,/g, "")) } : { raw: t, value: Number(m[2].replace(/,/g, "")) }; };
const COLS = { "Serving size (g)": "servingG", Calories: "calories", "Fat (g)": "totalFat", "Saturated fat (g)": "satFat", "Trans fat (g)": "transFat", "Cholesterol (mg)": "cholesterol",
  "Sodium (mg)": "sodium", "Carbs (g)": "carbs", "Fiber (g)": "fiber", "Sugar (g)": "sugars", "Protein (g)": "protein" };

// sweetgreen.com/nutrition/<store>: a <section class="nutrition-table-section"> per menu category, a row per item (name in
// <th scope="row">, each cell labelled by data-label), then the ingredient list (<dt> item, <dd> parts with grams).
function readNutrition(html) {
  const sections = [];
  for (const sec of html.split('<section class="nutrition-table-section"').slice(1)) {
    const body = sec.slice(0, sec.indexOf("</section>"));
    const title = text(/<h3[^>]*>(.*?)<\/h3>/s.exec(body)?.[1] ?? "");
    const rows = [...body.matchAll(/<tr>\s*<th scope="row">(.*?)<\/th>(.*?)<\/tr>/gs)].map(([, name, tds]) => {
      const values = {}; let allergens = null;
      for (const [, k, v] of tds.matchAll(/<td data-label="([^"]+)">(.*?)<\/td>/gs)) { if (k === "Allergens") allergens = text(v); else if (COLS[k]) values[COLS[k]] = cell(text(v)); }
      return { name: text(name), values, allergens };
    });
    sections.push({ title, rows });
  }
  const ingredients = [];
  const ing = html.slice(html.indexOf("nutrition-section--ingredients"));
  for (const grp of ing.split('<section class="nutrition-ingredients-group"').slice(1)) {
    const title = text(/<h3[^>]*>(.*?)<\/h3>/s.exec(grp)?.[1] ?? "");
    for (const [, dt, dd] of grp.matchAll(/<dt>(.*?)<\/dt>\s*<dd>(.*?)<\/dd>/gs)) {
      const raw = text(dd), parts = [...raw.matchAll(/([^,()]+?)\s*\((\d+(?:\.\d+)?)g\)/g)].map(m => ({ name: m[1].trim(), grams: Number(m[2]) }));
      ingredients.push({ section: title, name: text(dt), raw, parts });
    }
  }
  const updated = /Last updated ([A-Z][a-z]+ \d+, \d{4})/.exec(text(html))?.[1] ?? null;
  return { updated, sections, ingredients };
}

const MENU_Q = `query MenuContentRestaurant($id: ID!, $costChannel: CostChannel) { restaurant(id: $id) { id slug name city state address isOutpost
  menu { id categories { id name isCustom description products { id name slug calories categoryId cost: channelCost(costChannel: $costChannel) description
    isModifiable isCustom customType isSalad outOfStock label { id name } productCategory { id name }
    baseProduct { id slug lineageKey proteinG totalCarbsG totalFatG dietaryFiberG calories } } } } } }`;
const ING = `id name lineageKey isMixable isGrain kind calories(version: $caloriesVersion) proteinG totalCarbsG totalFatG dietaryFiberG`;
const PRODUCT_Q = `query CustomizationData($productId: ID!, $restaurantId: ID!, $costChannel: CostChannel, $caloriesVersion: CaloriesVersion, $modifierGroupVersion: ModifierGroupVersion) {
  product(id: $productId) { id slug name description cost: channelCost(costChannel: $costChannel) calories maxModifications isModifiable isCustom enableDressingDetails
    productCategory { id name }
    ingredients(version: $modifierGroupVersion) { ${ING} }
    modifierGroups(version: $modifierGroupVersion) { id name displayName maxAggregateQuantity minAggregateQuantity freeAggregateQuantity allowMultipleQuantity variation groupRole pairedGroupId helperText
      modifications { id ingredientId additionCost removalCost substitutionCost subKind outOfStock ingredient { ${ING} } } } }
  restaurant(id: $restaurantId) { id slug } }`;

// sweetgreen.com/menu: the marketing menu page (calories, protein, carbs, fat per item). Lowest trust: a cross-check only.
{
  const MENU_URL = "https://www.sweetgreen.com/menu";
  const html = await get(MENU_URL), items = [];
  for (const sec of html.split('<section class="menu-list').slice(1)) {
    const title = text(/<h2 class="menu-list__title">(.*?)<\/h2>/s.exec(sec)?.[1] ?? "");
    for (const li of sec.split('<li class="menu-item">').slice(1)) {
      const name = text(/<h2 class="menu-item__title">(.*?)<\/h2>/s.exec(li)?.[1] ?? "");
      const stats = Object.fromEntries([...li.matchAll(/__number">([^<]*)<\/span>\s*<span class="menu-item__stat-list__title">([^<]*)</g)].map(([, v, k]) => [k.trim().toLowerCase(), Number(v.replace(/[^\d.]/g, ""))]));
      if (name) items.push({ section: title, name, ...stats });
    }
  }
  writeFileSync(resolve(dir, "menu-page.json"), JSON.stringify({ url: MENU_URL, retrievedAt, items }, null, 1) + "\n");
  console.log(`menu page: ${items.length} items`);
}

for (const store of stores) {
  const NUT_URL = `https://www.sweetgreen.com/nutrition/${store}`;
  const nut = readNutrition(await get(NUT_URL));
  writeFileSync(resolve(dir, `nutrition-${store}.json`), JSON.stringify({ url: NUT_URL, linkedFrom: "https://www.sweetgreen.com/nutrition", retrievedAt, store, ...nut }, null, 1) + "\n");
  console.log(`${store}: nutrition table ${nut.sections.map(s => `${s.title} ${s.rows.length}`).join(", ")}; ${nut.ingredients.length} ingredient lists; updated ${nut.updated}`);

  const menu = (await gql("MenuContentRestaurant", MENU_Q, { id: store, costChannel: "DEFAULT_COST_CHANNEL" })).restaurant;
  const products = {};
  for (const c of menu.menu.categories) for (const p of c.products) {
    if (products[p.slug]) continue;
    products[p.slug] = (await gql("CustomizationData", PRODUCT_Q, { productId: p.slug, restaurantId: store, costChannel: "DEFAULT_COST_CHANNEL", caloriesVersion: "v2", modifierGroupVersion: "v2" })).product;
  }
  writeFileSync(resolve(dir, `ordering-${store}.json`), JSON.stringify({ url: `https://order.sweetgreen.com/${store}/menu`, api: GQL, retrievedAt, store, restaurant: menu, products }, null, 1) + "\n");
  console.log(`${store}: ordering menu ${menu.menu.categories.map(c => `${c.name} ${c.products.length}`).join(", ")}; ${Object.keys(products).length} product pages`);
}
