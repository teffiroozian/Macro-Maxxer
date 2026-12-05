// Wendy's reader for the trial import engine. Usage: node scripts/pipeline/trial/wendys-import.mjs [--stage]
// Reads staging/wendys/import.config.json + saved evidence (capture-wendys.mjs). Writes staging/wendys/trial/.
// With --stage it adds Wendy's to the dev-only staged preview. Publishes nothing.
//
// Wendy's has no nutrition PDF or table. Everything is Level 2 ordering data: the product pages on
// order.wendys.com (menu, sizes, recipes, modifiers) and Wendy's own NutritionServices API (full panel for
// every item and every ingredient). The menu card's calories are the cross-check.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, CORE, known, completeness, missingOf, round2, norm, slug, label, calorieStep, ICE, isConflict, panel, validateApp, stage } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/wendys");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const cats = read("categories"), pages = read("productPages"), itemsEv = read("items"), compEv = read("components"), remEv = read("removals");
const N = itemsEv.items, C = compEv.components, R = remEv.removals;
const SITE = "https://order.wendys.com/us/en/national/menu";
const nonFood = new Set(cfg.nonFood.map(norm));
const cardCal = (s) => { const m = /^([\d,]+)\s*Cal$/i.exec(String(s ?? "").trim()); return m ? Number(m[1].replace(/,/g, "")) : null; };
const cleanName = (s) => String(s).replace(/\s+/g, " ").trim();

// Wendy's service fields -> our nutrients. Anything the service leaves out stays null.
const FIELDS = { calories: "calories", protein: "protein", carbs: "carbohydrates", totalFat: "totalFat", satFat: "saturated", transFat: "transFattyAcids",
  cholesterol: "cholesterol", sodium: "sodium", fiber: "dietaryFiber", sugars: "sugars" };
const svc = (d) => Object.fromEntries(NUTRIENTS.map(k => [k, known(d?.[FIELDS[k]]) ? d[FIELDS[k]] : null]));
// One unit of an ingredient, near-exact: Wendy's value for 100 units, divided by 100.
const unitOf = (ext) => {
  const c = C[ext]; if (!c) return null;
  if (c.x100) return { n: Object.fromEntries(NUTRIENTS.map(k => [k, known(c.x100[FIELDS[k]]) ? round2(c.x100[FIELDS[k]] / 100) : null])), how: "x100" };
  if (c.x1) return { n: svc(c.x1), how: "x1" };
  return null;
};

// A page whose variant line is missing from the RSC payload: the config names the variant (by product id, or by the
// page's default variant id when the same product appears under another id inside a combo).
const missingFor = (p) => cfg.missingVariants?.[p.id] ?? Object.values(cfg.missingVariants ?? {}).find(m => m.variantId === p.defaultVariantId);
// ---- 1. Variants: every product variant on every page, by Wendy's variant id.
const variantById = new Map();
const productIdOf = new Map();
for (const [key, page] of Object.entries(pages)) {
  const visit = (p) => {
    const av = p.availableVariants;
    if (Array.isArray(av)) for (const [vid, v] of av) { if (!variantById.has(vid)) variantById.set(vid, { ...v, productId: p.id, productName: p.name }); }
    else if (missingFor(p)) { const m = missingFor(p);
      if (!variantById.has(m.variantId)) variantById.set(m.variantId, { id: m.variantId, name: m.name, externalId: m.externalId, modifiers: {}, productId: p.id, productName: p.name, fromConfig: m.evidence }); }
  };
  if (page.product.type === "COMBO") for (const it of page.product.items) for (const p of it.products) visit(p);
  else visit(page.product);
  productIdOf.set(key, page.product.id);
}
const variantsOfProduct = (p) => Array.isArray(p.availableVariants) ? p.availableVariants.map(([vid]) => variantById.get(vid))
  : missingFor(p) ? [variantById.get(missingFor(p).variantId)] : [];

// ---- 2. Menu items: SINGLE products, deduped by product id; the first real category (Wendy's order) wins.
const categoryOrder = [];
for (const c of cats.categories) if (!categoryOrder.includes(c.slug)) categoryOrder.push(c.slug);
const items = [], itemByProduct = new Map(), skipped = [], listedOnly = new Map();
for (const catSlug of categoryOrder) {
  for (const [key, page] of Object.entries(pages)) {
    if (!key.startsWith(catSlug + "/")) continue;
    const p = page.product;
    if (p.type === "COMBO") continue;
    if (nonFood.has(norm(p.name))) { if (!skipped.some(s => s.name === p.name)) skipped.push({ name: p.name, why: "not food (config nonFood)" }); continue; }
    const category = cfg.categoryMap[catSlug];
    if (category === undefined) throw new Error(`category ${catSlug} is not in categoryMap`);
    if (!category) { if (!itemByProduct.has(p.id)) listedOnly.set(p.id, key); continue; }
    if (itemByProduct.has(p.id)) continue;
    const vs = variantsOfProduct(p);
    const item = { productId: p.id, name: cleanName(p.name), category, key, url: page.url, retrievedAt: page.retrievedAt, style: p.variantSelectionStyle,
      variants: vs.map(v => ({ variantId: v.id, ext: v.externalId, label: cleanName(vs.length > 1 ? v.shortName ?? v.name : v.shortName ?? v.name), card: cardCal(v.baseCalories), v })) };
    items.push(item); itemByProduct.set(p.id, item);
  }
}
const orphanListings = [...listedOnly].filter(([pid]) => !itemByProduct.has(pid)).map(([, key]) => key);

// ---- 3. Nutrition per variant: Wendy's standard-recipe panel. The menu card is the cross-check.
const conflicts = [], minorDiffs = [], cardChecks = { agree: 0, total: 0 };
for (const item of items) for (const v of item.variants) {
  const row = N[v.ext];
  v.nutrition = row ? svc(row.data) : null;
  if (v.nutrition && known(v.card)) { cardChecks.total++;
    if (v.card === v.nutrition.calories) cardChecks.agree++;
    else conflicts.push({ item: item.name, variant: v.label, what: "calories", a: { source: "menu card", value: v.card }, b: { source: "nutrition service", value: v.nutrition.calories }, kept: "nutrition service" }); }
}

// ---- 4. Ingredient edits per variant (Level 3 data, from the same service).
// included SIZE: None / Light / Regular / Extra (Light = half, Extra = double, both calculated from the exact unit and
// checked against Wendy's own Light and Extra values); included ADD_REMOVE: remove only; included QUANTITY: 0..max;
// extras (QUANTITY): add 0..max; required SELECTION (dressings, nugget sauces): pick; the default pick is in the total.
// NON_EDITABLE, bases and one-option bun swaps are informational. Ice is ignored.
const checks = { light: { agree: 0, total: 0, differ: [] }, extra: { agree: 0, total: 0, differ: [] }, removal: { agree: 0, total: 0, differ: [] } };
const unsupported = [], noUnit = new Set();
let iceIgnored = 0;
function editsFor(item, v) {
  const mods = v.v.modifiers ?? {};
  const out = { included: [], extras: [], selections: [], info: [] };
  const comp = (o, role, extra = {}) => {
    if (ICE.test(o.name)) { iceIgnored++; return null; }
    const u = unitOf(o.externalId);
    if (!u) { noUnit.add(`${o.name} (${o.externalId})`); return null; }
    return { ext: o.externalId, name: cleanName(o.name), description: o.description, type: o.type, role, unit: u.n, how: u.how, max: o.maximumItems, ...extra };
  };
  for (const m of mods.default ?? []) {
    if (m.type === "SWAP") {
      if ((m.options ?? []).length === 1) { const c = comp(m.options[0], "info"); if (c) out.info.push(c); }
      else unsupported.push(`${item.name}: swap "${m.name}" with ${m.options?.length} options`);
      continue;
    }
    if (m.type === "NON_EDITABLE") { const c = comp(m, "info"); if (c) out.info.push(c); continue; }
    if (!["ADD_REMOVE", "SIZE", "QUANTITY"].includes(m.type)) { unsupported.push(`${item.name}: default "${m.name}" type ${m.type}`); continue; }
    const c = comp(m, "included"); if (c) out.included.push(c);
  }
  for (const m of mods.extra ?? []) {
    if (!["QUANTITY", "ADD_REMOVE", "SIZE"].includes(m.type)) { unsupported.push(`${item.name}: extra "${m.name}" type ${m.type}`); continue; }
    const c = comp(m, "extra"); if (c) out.extras.push(c);
  }
  for (const g of mods.required ?? []) {
    if (g.type !== "SELECTION") { unsupported.push(`${item.name}: required "${g.name}" type ${g.type}`); continue; }
    const options = (g.options ?? []).filter(o => !/^(no|none)\b/i.test(o.name)).map(o => comp(o, "selection", { picked: o.id === g.defaultOptionId })).filter(Boolean);
    if (options.length) out.selections.push({ name: cleanName(g.name), max: Math.max(...(g.options ?? []).map(o => o.maximumItems ?? 1)), options, defaulted: Boolean(g.defaultOptionId) });
  }
  for (const m of mods.bases ?? []) { const c = comp(m, "info"); if (c) out.info.push(c); }
  if ((mods.freestyle ?? []).length) unsupported.push(`${item.name}: ${mods.freestyle.length} freestyle options`);
  // Checks: Wendy's Light (half) and Extra (double) values; removing an ingredient vs its own value.
  for (const c of [...out.included, ...out.extras].filter(c => c.type === "SIZE")) {
    const svcC = C[c.ext];
    if (known(svcC?.light?.calories)) { checks.light.total++;
      const want = label.calories(c.unit.calories / 2);
      if (Math.abs(svcC.light.calories - want) <= calorieStep(want)) checks.light.agree++; else checks.light.differ.push(`${c.name}: Wendy's Light ${svcC.light.calories} cal, half of ${c.unit.calories} = ${round2(c.unit.calories / 2)}`); }
    if (known(svcC?.extra?.calories)) { checks.extra.total++;
      const want = label.calories(c.unit.calories * 2);
      const ok = Math.abs(svcC.extra.calories - want) <= calorieStep(want) && svcC.extra.calories >= label.calories(c.unit.calories);
      if (ok) checks.extra.agree++; else checks.extra.differ.push(`${c.name}: Wendy's Extra ${svcC.extra.calories} cal, double of ${c.unit.calories} = ${round2(c.unit.calories * 2)}`); }
  }
  const all = R[`${v.ext}|*`];
  for (const c of [...out.included, ...out.selections.flatMap(s => s.options.filter(o => o.picked))]) {
    const minus = R[`${v.ext}|${c.ext}`];
    if (!all || !minus) continue;
    checks.removal.total++;
    const drop = all.calories - minus.calories;
    if (Math.abs(drop - c.unit.calories) <= calorieStep(all.calories) + 1) checks.removal.agree++;
    else checks.removal.differ.push(`${item.name}${item.variants.length > 1 ? ` (${v.label})` : ""}: removing ${c.name} drops ${drop} cal; its own value is ${c.unit.calories}`);
  }
  return out;
}
for (const item of items) for (const v of item.variants) v.edits = editsFor(item, v);
// Published total vs the sum of the exact values of everything in the standard recipe (included, informational, bases,
// the default dressing). Drinks whose only listed part is ice are not compared.
for (const item of items) for (const v of item.variants) {
  const parts = [...v.edits.included, ...v.edits.info, ...v.edits.selections.flatMap(s => s.options.filter(o => o.picked))];
  if (!v.nutrition || !parts.length) continue;
  const sum = round2(parts.reduce((a, c) => a + c.unit.calories, 0)), pub = v.nutrition.calories;
  if (Math.abs(label.calories(sum) - pub) <= calorieStep(pub)) continue;
  const variant = item.variants.length > 1 ? v.label : undefined;
  // Engine rule: when Wendy's own service, asked for the full listed recipe, agrees with the ingredient sum and the
  // standard number does not, the standard number is the stale one (Jr. Cheeseburger Deluxe: 270 = the plain Jr.
  // Cheeseburger's panel; full recipe 330 = ingredients 331). Use the full-recipe panel, still Wendy's own number.
  const full = R[`${v.ext}|*`];
  if (isConflict(pub, sum) && full && !isConflict(full.calories, sum)) {
    v.nutrition = svc(full); v.nutritionFrom = `full recipe (Wendy's standard-recipe number ${pub} is stale)`;
    conflicts.push({ item: item.name, variant, what: "calories: published total vs the sum of its recipe's ingredients",
      a: { source: "nutrition service, standard recipe", value: pub }, b: { source: "nutrition service, full listed recipe", value: full.calories },
      parts: parts.map(c => `${c.name} ${c.unit.calories}`), kept: `full listed recipe (${full.calories}); ingredients sum to ${sum}`,
      why: "Wendy's own service gives the full recipe and every 'without X' value about 60 cal above the standard number, which copies the plain Jr. Cheeseburger" });
    continue;
  }
  if (isConflict(pub, sum)) conflicts.push({ item: item.name, variant, what: "calories: published total vs the sum of its recipe's ingredients",
    a: { source: "nutrition service, standard recipe", value: pub }, b: { source: "nutrition service, each ingredient's own value, summed", value: sum },
    parts: parts.map(c => `${c.name} ${c.unit.calories}`), kept: "published total",
    why: "the published number is what Wendy's shows; edits still move the total by each ingredient's own value" });
  else minorDiffs.push({ item: item.name, variant, published: pub, partsSum: sum });
}

// ---- 5. Combos and bundles.
const extTargets = new Map(); // ext -> { item, variant }
for (const item of items) for (const v of item.variants) if (!extTargets.has(v.ext)) extTargets.set(v.ext, { item, variant: v });
const hiddenItems = []; // items only sold inside bundles (Biggie Bag versions, kids' drinks): source-only records
function targetOf(wv, context) {
  if (nonFood.has(norm(wv.name)) || nonFood.has(norm(wv.productName))) return null;
  const hit = extTargets.get(wv.externalId);
  if (hit) return hit;
  const row = N[wv.externalId];
  if (!row) { unsupported.push(`${context}: ${wv.productName} (${wv.externalId}) has no nutrition`); return null; }
  const name = cleanName(wv.shortName && wv.shortName !== wv.name && /kid/i.test(wv.shortName) && !/kid/i.test(wv.productName) ? `Kids' ${wv.productName}` : wv.productName);
  const item = { productId: `ext-${wv.externalId}`, name, hidden: true, category: null, url: SITE, variants: [{ variantId: wv.id, ext: wv.externalId, label: name, card: cardCal(wv.baseCalories), nutrition: svc(row.data), v: wv, edits: null }] };
  hiddenItems.push(item);
  const t = { item, variant: item.variants[0] };
  extTargets.set(wv.externalId, t);
  return t;
}
const comboPages = new Map(), bundlePages = new Map();
for (const [key, page] of Object.entries(pages)) {
  const p = page.product;
  if (p.type !== "COMBO") continue;
  const types = p.items.map(it => it.type);
  const simple = p.comboType === "NON_TRADITIONAL" && /\bcombo$/i.test(p.name.trim()) && types.join() === "ENTREE,SIDE,DRINK" && p.items[0].products.length === 1;
  if (p.comboType === "TRADITIONAL" || simple) { if (!comboPages.has(p.id)) comboPages.set(p.id, { key, page }); }
  else if (!bundlePages.has(p.id)) bundlePages.set(p.id, { key, page });
}
// "Make it a combo": the side and drink groups, each option limited to the sizes the combo offers.
const comboOf = new Map(); // item -> { combo, sideOptions, drinkOptions, defaultSide, defaultDrink }
const comboMisses = [];
for (const { key, page } of comboPages.values()) {
  const p = page.product, context = cleanName(p.name);
  const group = (it) => {
    const byItem = new Map();
    for (const prod of it.products) for (const wv of variantsOfProduct(prod)) {
      const t = wv && targetOf(wv, context); if (!t) { if (wv) comboMisses.push(`${context}: ${wv.productName}`); continue; }
      const e = byItem.get(t.item) ?? []; e.push(t.variant); byItem.set(t.item, e);
    }
    return [...byItem].map(([item, vs]) => ({ item, variants: vs }));
  };
  const entree = p.items.find(i => i.type === "ENTREE"), side = p.items.find(i => i.type === "SIDE"), drink = p.items.find(i => i.type === "DRINK");
  const sideOptions = side ? group(side) : [], drinkOptions = drink ? group(drink) : [];
  const small = (p.sizes ?? []).find(([s]) => s === "SMALL")?.[1];
  const defSideV = small?.defaultVariantByIndex?.["1"] ?? side?.defaultProductVariantId;
  const defSide = defSideV && variantById.get(defSideV) ? extTargets.get(variantById.get(defSideV).externalId)?.item : sideOptions[0]?.item;
  const defDrink = drinkOptions.find(o => norm(o.item.name) === norm(cfg.combos.defaultDrink))?.item ?? drinkOptions[0]?.item;
  for (const prod of entree?.products ?? []) for (const wv of variantsOfProduct(prod)) {
    const t = wv && extTargets.get(wv.externalId);
    if (!t || t.item.hidden) { comboMisses.push(`${context}: entree ${wv?.productName} is not a menu item`); continue; }
    if (!comboOf.has(t.item)) comboOf.set(t.item, { combo: { key, url: page.url, name: context, id: p.id, comboType: p.comboType }, sideOptions, drinkOptions, defaultSide: defSide, defaultDrink: defDrink });
  }
}
// Bundles: every other Wendy's combo (Biggie Bags, Biggie Bites, kids' meals, holiday boxes). One slot per group.
const bundles = [], bundleNotes = [];
for (const { key, page } of bundlePages.values()) {
  const p = page.product, name = cleanName(p.name);
  const category = cfg.bundleCategories[key.split("/")[0]];
  if (!category) throw new Error(`no bundle category for ${key}`);
  const slots = [];
  for (const it of p.items) {
    if (it.type === "TOY") continue;
    const byItem = new Map();
    for (const prod of it.products) for (const wv of variantsOfProduct(prod)) {
      const t = wv && targetOf(wv, name); if (!t) continue;
      const e = byItem.get(t.item) ?? []; if (!e.includes(t.variant)) e.push(t.variant); byItem.set(t.item, e);
    }
    if (!byItem.size) continue;
    const options = [...byItem].map(([item, vs]) => ({ item, variants: vs }));
    let def = it.defaultProductVariantId && variantById.get(it.defaultProductVariantId) ? extTargets.get(variantById.get(it.defaultProductVariantId).externalId) : null;
    let defHow = def ? "Wendy's default" : null;
    if (!def && it.type === "DRINK") { const o = options.find(o => norm(o.item.name) === norm(cfg.bundles.defaultDrink));
      if (o) { def = { item: o.item, variant: o.variants[0] }; defHow = `no Wendy's default; ${cfg.bundles.defaultDrink} ${o.variants[0].label}`; } }
    if (!def) { def = { item: options[0].item, variant: options[0].variants[0] }; defHow = "no Wendy's default; first option"; }
    if (defHow !== "Wendy's default") bundleNotes.push(`${name} – ${cleanName(it.name)}: ${defHow} (${def.item.name}${def.item.variants.length > 1 ? ` ${def.variant.label}` : ""})`);
    slots.push({ label: cleanName(it.type === "DRINK" ? "Drink" : it.type === "SIDE" && /^side$/i.test(it.name) ? "Side" : it.name), type: it.type, options, def });
  }
  bundles.push({ productId: p.id, name, category, key, url: page.url, retrievedAt: page.retrievedAt, slots });
}

// ---- 6. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const nutritionSource = (url, retrievedAt, extra) => ({ method: "published", url, linkedFrom: SITE, retrievedAt, provider: "Wendy's NutritionServices API", ...extra });
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand,
  menu: { itemIds: ids, role: "standalone_product", scope: cfg.app.storeUrl, ...extra }, nutrition, image } });
const idOf = new Map(), usedIds = new Set();
for (const item of [...items, ...hiddenItems]) {
  let id = `${cfg.id}-${slug(item.name)}`;
  if (item.hidden) id += `-${item.variants[0].ext}`;
  while (usedIds.has(id)) id += "-x";
  usedIds.add(id); idOf.set(item, id);
}
const vidOf = (item, v) => item.variants.length > 1 ? `${idOf.get(item)}-${slug(v.label)}` : null;
const menuItems = [], ingredientRecords = [], ingredientIds = new Set(), entries = [], gaps = [], editRules = {};
let editItems = 0, lightSent = 0;
const D = (n, k = 1) => Object.fromEntries(NUTRIENTS.filter(x => known(n[x])).map(x => [x, round2(n[x] * k)]));
function ingredientRecord(itemId, c, tabLabel, opts) {
  const id = `${itemId}--${c.ext}-${slug(c.name)}${opts.label?.endsWith(" (add-on)") ? "-add-on" : ""}`;
  if (ingredientIds.has(id)) return id;
  const byCount = {};
  if (opts.included) { byCount[0] = D(c.unit, -1); if (opts.light) { byCount[0.5] = D(c.unit, -0.5); lightSent++; } if (opts.max >= 2) byCount[2] = D(c.unit, 1); }
  else { if (opts.light) { byCount[0.5] = D(c.unit, 0.5); lightSent++; } for (let q = 1; q <= opts.max; q++) byCount[q] = D(c.unit, q); }
  ingredientRecords.push({ id, name: opts.label ?? c.name, categories: [tabLabel], nutrition: D(c.unit), maxQuantity: opts.max, defaultOrder: ingredientRecords.length, nutritionDeltaByCount: byCount,
    source: { trial: { level: "L2", calories: `Wendy's NutritionServices API, component ${c.ext}: 100 units / 100 (${c.how})`,
      ...(opts.light ? { light: `calculated: half of ${c.unit.calories} cal; Wendy's own Light value is the check` } : {}),
      ...(opts.max === 2 && (opts.included || opts.light) ? { extra: `calculated: double of ${c.unit.calories} cal; Wendy's own Extra value is the check` } : {}) } } });
  ingredientIds.add(id);
  entries.push({ id, kind: "ingredient", keys: [`${itemId}/ingredient:${c.ext}`] });
  return id;
}
// Labels a person can tell apart, since the cart stores an edit by its label. Two ingredients with Wendy's same name:
// the add-on one reads "(add-on)"; same-name options (three "Zero Calorie Sweetener"s) take the first word of their
// description that the others lack ("Aspartame", "Saccharin", "Sucralose").
function labelsFor(edits) {
  const labels = new Map(), elsewhere = [...edits.included, ...edits.selections.flatMap(s => s.options)];
  for (const c of edits.extras) if (elsewhere.some(i => i.name === c.name)) labels.set(c, `${c.name} (add-on)`);
  // Same-name options are told apart within one tab.
  for (const tab of [edits.included, ...edits.selections.map(s => s.options), edits.extras]) for (const [name, same] of Map.groupBy(tab.filter(c => !labels.has(c)), c => c.name)) if (same.length > 1) for (const c of same) {
    const words = (x) => String(x.description ?? "").split(/[,.]/).map(w => w.replace(/[*()]/g, "").trim()).filter(Boolean);
    const own = words(c).find(w => same.every(o => o === c || !words(o).includes(w)));
    labels.set(c, own ? `${name} (${own})` : `${name} ${same.indexOf(c) + 1}`);
  }
  return labels;
}
function customizationFor(itemId, edits, itemCalories) {
  const tabs = [], defaults = [], labels = labelsFor(edits);
  // The item itself listed as its own ingredient (a cookie's "Sugar Cookie", 4 PC. nuggets' "Chicken Nuggets") is not
  // an edit anyone can make: removing it would leave nothing. Anything that is 90% or more of the item stays out.
  const included = edits.included.filter(c => !(known(itemCalories) && itemCalories > 0 && c.unit.calories >= 0.9 * itemCalories));
  const toppings = included.map(c => {
    const max = c.type === "SIZE" ? 2 : c.type === "QUANTITY" ? (c.max ?? 1) : 1;
    const id = ingredientRecord(itemId, c, "Toppings", { included: true, light: c.type === "SIZE", max, label: labels.get(c) });
    defaults.push(id); return id;
  });
  if (toppings.length) { tabs.push({ name: "Toppings", id: `${cfg.id}-edits-toppings`, ingredients: toppings, allowNone: true }); editRules[`${cfg.id}-edits-toppings`] = { maxQuantity: 30, allowNone: true }; }
  for (const s of edits.selections) {
    const ruleId = `${cfg.id}-edits-${slug(s.name)}-${s.max}`;
    const ids = s.options.map(o => { const id = ingredientRecord(itemId, o, s.name, { included: false, max: s.max, label: labels.get(o) }); if (o.picked) defaults.push(id); return id; });
    tabs.push({ name: s.name, id: ruleId, ingredients: ids, allowNone: true });
    editRules[ruleId] = { maxQuantity: s.max, allowNone: true };
  }
  // An add-on Wendy's offers as Light / Regular / Extra keeps all three (Tef, 2026-12-04): Extra = double, calculated.
  const extras = edits.extras.map(c => ingredientRecord(itemId, c, "Add-ons", ({ ...(c.type === "SIZE" ? { included: false, light: true, max: 2 } : { included: false, max: c.max ?? 1 }), label: labels.get(c) })));
  if (extras.length) { tabs.push({ name: "Add-ons", id: `${cfg.id}-edits-add-ons`, ingredients: extras, allowNone: true }); editRules[`${cfg.id}-edits-add-ons`] = { maxQuantity: 30, allowNone: true }; }
  return tabs.length ? { customization: { ingredientCategories: tabs }, defaults } : null;
}
function infoFor(itemId, item) {
  const sets = item.variants.map(v => (v.edits?.info ?? []).map(c => c.ext).sort().join());
  if (new Set(sets).size !== 1 || !sets[0]) return null;
  return item.variants[0].edits.info.map(c => { const id = ingredientRecord(itemId, c, "Included", { included: false, max: 1 }); return { id, label: c.name }; });
}
const optionRef = (o) => ({ itemId: idOf.get(o.item), ...(o.item.variants.length > 1 ? { allowedVariantIds: o.variants.map(v => vidOf(o.item, v)) } : {}) });
const resultItems = [];
for (const item of [...items, ...hiddenItems]) {
  const itemId = idOf.get(item), first = item.variants[0];
  if (!first?.nutrition || !known(first.nutrition.calories)) { gaps.push({ name: item.name, reasons: ["no nutrition from the service"], level: 1 }); continue; }
  const category = item.hidden ? (item.name.match(/kid/i) ? "Kids' Meals" : "Bundles") : item.category;
  const position = order.indexOf(category);
  const nutrition = nutritionSource(item.url, item.retrievedAt ?? itemsEv.retrievedAt, { panel: `externalId ${first.ext}`, matchedBy: "ordering-site externalId" });
  const record = { id: itemId, name: item.name, image: "/logo.svg", category, categories: [category], servingType: "single",
    navigationCategories: [{ label: category, order: position < 0 ? order.length : position, itemOrder: menuItems.length, sourceUrl: item.url, orderEvidence: "source_sequence" }],
    nutrition: panel(first.nutrition), defaultOrder: menuItems.length,
    source: source([item.key ?? `ext:${first.ext}`], item.hidden ? { trialKind: "bundle-only version" } : {}, nutrition) };
  if (item.hidden) record.sourceOnly = true;
  entries.push({ id: itemId, kind: "item", keys: [`src:${item.key ?? "ext:" + first.ext}`, `name:${norm(category)}/${norm(item.name)}`] });
  if (item.variants.length > 1) {
    record.variants = item.variants.map(v => {
      const vid = vidOf(item, v);
      entries.push({ id: vid, kind: "variant", keys: [`${itemId}/variant-source:${v.ext}`, `${itemId}/variant:${norm(v.label)}`] });
      return { id: vid, label: v.label, image: "/logo.svg", categories: [category], nutrition: panel(v.nutrition ?? {}),
        source: source([`ext:${v.ext}`], {}, { ...nutrition, panel: `externalId ${v.ext}` }) };
    });
    record.defaultVariantId = record.variants[0].id;
    if (item.variants.some(v => !v.nutrition)) gaps.push({ name: item.name, reasons: [`no nutrition for ${item.variants.filter(v => !v.nutrition).map(v => v.label).join(", ")}`], level: 1 });
  }
  // Ingredient edits: one set per size, since a size can change the recipe.
  if (cfg.app.ingredientEdits && !item.hidden) {
    const per = item.variants.map(v => ({ v, c: v.edits ? customizationFor(itemId, v.edits, v.nutrition?.calories) : null }));
    if (per.some(x => x.c)) {
      editItems++;
      if (item.variants.length > 1) {
        record.customizationByVariantId = {}; record.ingredientsByVariantId = {};
        for (const { v, c } of per) { const vid = vidOf(item, v);
          record.customizationByVariantId[vid] = c?.customization ?? { ingredientCategories: [] }; record.ingredientsByVariantId[vid] = c?.defaults ?? []; }
      }
      const c0 = per[0].c;
      if (c0) { record.customization = c0.customization; if (c0.defaults.length) record.ingredients = c0.defaults; }
    }
    const info = infoFor(itemId, item);
    if (info?.length) record.informationalIngredients = info;
  }
  const combo = comboOf.get(item);
  if (combo) {
    const config = { entreeItemId: itemId,
      sideGroup: { required: true, minSelections: 1, maxSelections: 1, options: combo.sideOptions.map(optionRef) },
      drinkGroup: { required: true, minSelections: 1, maxSelections: 1, options: combo.drinkOptions.map(optionRef) },
      ...(combo.defaultSide ? { defaultSideId: idOf.get(combo.defaultSide) } : {}), ...(combo.defaultDrink ? { defaultDrinkId: idOf.get(combo.defaultDrink) } : {}) };
    record.comboConfig = config;
  }
  menuItems.push(record);
  resultItems.push({ name: item.name, category, hidden: Boolean(item.hidden), url: item.url, combo: combo ? combo.combo.name : undefined,
    variants: item.variants.map(v => ({ label: item.variants.length > 1 ? v.label : undefined, externalId: v.ext, card: v.card,
      completeness: completeness(v.nutrition), missing: missingOf(v.nutrition),
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.nutrition?.[k])).map(k => [k, { value: v.nutrition[k], level: "L2", method: "published", source: "wendys-nutrition-service" }])),
      ...(v.v.fromConfig ? { note: v.v.fromConfig } : {}),
      edits: v.edits ? { included: v.edits.included.map(c => c.name), extras: v.edits.extras.map(c => c.name), selections: v.edits.selections.map(s => `${s.name}: ${s.options.map(o => o.name + (o.picked ? " (default)" : "")).join(", ")}`), informational: v.edits.info.map(c => c.name) } : undefined })) });
}
// Bundles: slots point at menu items; the card total is the sum of the default picks, so card = picker.
const bundleTotals = [];
for (const b of bundles) {
  const itemId = `${cfg.id}-${slug(b.name)}`, position = order.indexOf(b.category);
  const slots = b.slots.map((s, i) => {
    const options = s.options.map(o => { const vids = o.variants.map(v => vidOf(o.item, v));
      if (o.item === s.def.item && vids.length > 1) { const d = vidOf(o.item, s.def.variant); vids.sort((x, y) => (y === d) - (x === d)); }
      return { itemId: idOf.get(o.item), ...(o.item.variants.length > 1 ? (vids.length > 1 ? { variantIds: vids } : { variantId: vids[0] }) : {}) }; });
    const single = options.length === 1 && !options[0].variantIds;
    return single ? { id: `s${i + 1}`, label: s.label, kind: "fixed", quantity: 1, options }
      : { id: `s${i + 1}`, label: s.label, kind: "choice", options, defaultItemIds: [idOf.get(s.def.item)] };
  });
  const parts = b.slots.map(s => s.def.variant.nutrition);
  const total = Object.fromEntries(NUTRIENTS.map(k => [k, parts.every(p => known(p?.[k])) ? round2(parts.reduce((a, p) => a + p[k], 0)) : null]));
  bundleTotals.push({ name: b.name, calories: total.calories, picks: b.slots.map(s => `${s.def.item.name}${s.def.item.variants.length > 1 ? ` ${s.def.variant.label}` : ""} ${s.def.variant.nutrition?.calories}`) });
  const record = { id: itemId, name: b.name, image: "/logo.svg", category: b.category, categories: [b.category], servingType: "single", portionScope: "individual",
    navigationCategories: [{ label: b.category, order: position, itemOrder: menuItems.length, sourceUrl: b.url, orderEvidence: "source_sequence" }],
    nutrition: panel(total), defaultOrder: menuItems.length, bundle: { slots },
    source: source([b.key], { trialKind: "bundle" }, { method: "calculated", url: b.url, linkedFrom: SITE, retrievedAt: b.retrievedAt, panel: "sum of default contents", matchedBy: "bundle slots" }) };
  menuItems.push(record);
  entries.push({ id: itemId, kind: "item", keys: [`src:${b.key}`, `name:${norm(b.category)}/${norm(b.name)}`] });
  resultItems.push({ name: b.name, category: b.category, bundle: true, url: b.url, total: { calories: total.calories, level: "L2", method: "calculated: sum of default picks", source: "wendys-nutrition-service" },
    slots: b.slots.map(s => ({ label: s.label, options: s.options.map(o => o.item.name + (o.variants.length > 1 ? ` (${o.variants.map(v => v.label).join("/")})` : "")), default: s.def.item.name })) });
}

// ---- 7. Built-in checks every run.
const byId = new Map(menuItems.map(i => [i.id, i]));
const builtIn = [];
// Bundle card total = the picker's total for the default picks.
for (const r of menuItems.filter(i => i.bundle)) {
  let sum = 0;
  for (const s of r.bundle.slots) {
    const pick = s.kind === "fixed" ? s.options[0] : s.options.find(o => o.itemId === s.defaultItemIds[0]);
    const target = byId.get(pick.itemId);
    const vid = pick.variantId ?? pick.variantIds?.[0];
    sum += (vid ? target.variants.find(v => v.id === vid).nutrition : target.nutrition).calories * (s.quantity ?? 1);
  }
  if (round2(sum) !== r.nutrition.calories) builtIn.push(`${r.name}: card ${r.nutrition.calories} vs picker ${sum}`);
}
// Light = half and Extra = double of the same unit, on every record.
for (const g of ingredientRecords) {
  const u = g.nutrition.calories, d = g.nutritionDeltaByCount;
  if (!d[0]) continue; // add-ons: count q is q units, nothing to compare
  if (d[0.5] && Math.abs(d[0.5].calories + u / 2) > 0.011) builtIn.push(`${g.id}: Light is not half`);
  if (d[2] && Math.abs(d[2].calories - u) > 0.011) builtIn.push(`${g.id}: Extra is not double`);
  if (d[2] && d[2].calories < 0) builtIn.push(`${g.id}: Extra below regular`);
}
if (orphanListings.length) builtIn.push(`listed only in listing pages, never in a real category: ${orphanListings.join(", ")}`);
const notOnMenu = (comboMisses ?? []);

// ---- 8. Known gaps for the app.
if (lightSent) gaps.push({ name: `Ingredient edits: Light portions (${lightSent} options)`, reasons: [`Light is half of the exact ingredient value, checked against Wendy's own Light number (${checks.light.agree} of ${checks.light.total} agree). The app labels the half portion "Easy"`], level: 3 });
gaps.push({ name: "Combo sizes", reasons: [cfg.combos.sizeNote], level: 2 });
for (const n of bundleNotes) gaps.push({ name: n.split(":")[0], reasons: [n.slice(n.indexOf(":") + 2)], level: 2 });
for (const u of [...new Set(unsupported)]) gaps.push({ name: u.split(":")[0], reasons: [u.slice(u.indexOf(":") + 2)], level: 3 });
for (const m of [...new Set(notOnMenu)]) gaps.push({ name: m.split(":")[0], reasons: [`combo option left out: ${m.slice(m.indexOf(":") + 2)}`], level: 2 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `${cfg.name} online ordering menu and Wendy's own nutrition service (the numbers its menu shows). Trial import, not published.`,
    lastUpdated: itemsEv.retrievedAt, description: "Trial import: full nutrition, sizes, ingredient edits, combos and bundles. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "public_menu", label: cfg.app.storeLabel, locationUrl: cfg.app.storeUrl, menuUrl: cfg.app.storeUrl },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 9. Result + review (spec layer).
const shown = resultItems.filter(i => !i.hidden);
const variantRows = shown.flatMap(i => i.variants ?? []);
const score = Object.fromEntries(["full", "partial", "calories-only", "none"].map(t => [t, variantRows.filter(v => v.completeness === t).length]));
const notAvailable = [
  { what: "Level 1 nutrition document (PDF or table)", searched: ["wendys.com/nutrition-allergens", "wendys.com", "order.wendys.com"], found: "none: wendys.com links to the ordering site's per-item nutrition", level: "L1", recheck: "every 3 months" },
  { what: "Store-specific menu", searched: ["order.wendys.com national menu"], found: "national menu only; no store selected", level: "L2", recheck: "when a store is picked" },
  { what: "Ice", searched: ["drink recipes (the only listed component is Ice)"], found: "ignored by engine rule", level: "—", recheck: "never" },
];
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: itemsEv.retrievedAt,
  sources: [
    { id: "wendys-ordering", level: "L2", what: "order.wendys.com product pages: menu, sizes, recipes, modifiers, combos", url: SITE },
    { id: "wendys-nutrition-service", level: "L2", what: "Wendy's NutritionServices API: full panel per item, per ingredient, Light/Extra, removals", url: "https://api.app.prd.wendys.digital/web-client-gateway/NutritionServices/rest/nutritionalData" },
    { id: "menu-card", level: "L2", what: "calories printed on each item's menu card (cross-check)", url: SITE },
  ],
  score: { ...score, items: shown.length, variants: variantRows.length, hiddenBundleVersions: hiddenItems.length, bundles: bundles.length, combos: comboOf.size,
    ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems },
  checks: { menuCardVsService: cardChecks, light: checks.light, extra: checks.extra, removal: checks.removal, builtIn, appErrors: errors },
  conflicts, minorDiffs, notAvailable, skipped, unsupported: [...new Set(unsupported)], noUnit: [...noUnit], iceIgnored, bundleTotals, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const dash = (v) => known(v) ? v : "–";
const md = [
  `# Wendy's trial import`, "",
  `Evidence retrieved ${itemsEv.retrievedAt}. National menu on order.wendys.com; nutrition from Wendy's own NutritionServices API (Level 2 ordering data; no Level 1 document exists).`, "",
  `## Score`, "",
  `- ${shown.length} menu items (${variantRows.length} sizes/versions): ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  `- ${comboOf.size} items with "Make it a combo"; ${bundles.length} bundles; ${hiddenItems.length} bundle-only versions (hidden records).`,
  `- Ingredient edits on ${editItems} items, ${ingredientRecords.length} ingredient records, ${lightSent} Light portions.`, "",
  `## Checks`, "",
  `- Menu card calories = service calories: ${cardChecks.agree} of ${cardChecks.total}.`,
  `- Wendy's Light = half of the ingredient: ${checks.light.agree} of ${checks.light.total}.${checks.light.differ.length ? " Differ: " + checks.light.differ.join("; ") : ""}`,
  `- Wendy's Extra = double: ${checks.extra.agree} of ${checks.extra.total}.${checks.extra.differ.length ? " Differ: " + checks.extra.differ.join("; ") : ""}`,
  `- Removing an ingredient drops its own value: ${checks.removal.agree} of ${checks.removal.total}.`,
  ...(checks.removal.differ.length ? checks.removal.differ.map(d => `  - ${d}`) : []),
  `- Bundle card total = picker total: ${builtIn.filter(b => b.includes("picker")).length ? "FAIL" : "all " + bundles.length}.`,
  `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Conflicts (over 10% or 50 cal)`, "",
  ...(conflicts.length ? conflicts.map(c => `- **${c.item}${c.variant ? ` (${c.variant})` : ""}**, ${c.what}: ${c.a.source} ${c.a.value} vs ${c.b.source} ${c.b.value}. Kept: ${c.kept}.${c.parts ? " Parts: " + c.parts.join(", ") + "." : ""}`) : ["None."]), "",
  `## Smaller differences (published total vs sum of listed ingredients)`, "",
  ...minorDiffs.map(d => `- ${d.item}${d.variant ? ` (${d.variant})` : ""}: published ${d.published}, ingredients sum to ${d.partsSum}`), "",
  `## Bundles (default picks)`, "",
  ...bundleTotals.map(b => `- **${b.name}**: ${dash(b.calories)} cal = ${b.picks.join(" + ")}`), "",
  `## Known gaps`, "",
  ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  `## Not available`, "",
  ...notAvailable.map(x => `- **${x.what}**: searched ${x.searched.join(", ")}; found ${x.found}. ${x.level}, recheck ${x.recheck}.`), "",
  `## Skipped`, "", ...skipped.map(s => `- ${s.name}: ${s.why}`), `- Ice: ${iceIgnored} drink components ignored.`, "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${shown.length} (${variantRows.length} variants; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); hidden ${hiddenItems.length}; bundles ${bundles.length}; combos on ${comboOf.size} items`);
console.log(`card=service ${cardChecks.agree}/${cardChecks.total}; light ${checks.light.agree}/${checks.light.total}; extra ${checks.extra.agree}/${checks.extra.total}; removal ${checks.removal.agree}/${checks.removal.total}`);
console.log(`conflicts ${conflicts.length}; minor ${minorDiffs.length}; edits on ${editItems} items, ${ingredientRecords.length} ingredient records; unsupported ${new Set(unsupported).size}; no unit ${noUnit.size}; ice ${iceIgnored}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
