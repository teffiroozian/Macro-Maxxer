// Sweetgreen reader for the trial import engine. Usage: node scripts/pipeline/trial/sweetgreen-import.mjs [--stage]
// Reads staging/sweetgreen/import.config.json + saved evidence (capture-sweetgreen.mjs). Writes staging/sweetgreen/trial/.
// With --stage it adds Sweetgreen to the dev-only staged preview. Publishes nothing.
//
// Sources (config.sourceRule):
//   table     sweetgreen.com/nutrition/<store>: Sweetgreen's own table, full panel per item (the card)
//   ordering  order.sweetgreen.com API: each item's default parts and modifier groups, every ingredient portion with
//             calories, protein, carbs, fat, fiber and its price (the edits)
//   menu page sweetgreen.com/menu: cross-check only
//   catering  Sweetgreen's catering menu PDF: entrees, bundles and the Sweetgreen Bar
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { packagedDrink } from "./packaged-drinks.mjs";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, scale, minus, sumPanels, scoreOf, cellNumber, blank } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/sweetgreen");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const ev = (k, store) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k].replace("{store}", store)), "utf8"));
const PRIMARY = cfg.evidence.primaryStore;
const TABLE = Object.fromEntries(cfg.evidence.stores.map(s => [s, ev("nutrition", s)]));
const ORD = Object.fromEntries(cfg.evidence.stores.map(s => [s, ev("ordering", s)]));
const MENU_PAGE = ev("menuPage");
const SITE = cfg.app.storeUrl;

// ---- 0. Readers.
const tableRow = (store, name) => { for (const s of TABLE[store].sections) for (const r of s.rows) if (r.name === name) return r; return null; };
const tablePanel = (r) => Object.fromEntries(NUTRIENTS.map(k => [k, cellNumber(r.values[k])]));
// One ingredient portion as Sweetgreen's ordering site gives it (calories, protein, carbs, fat, fiber; the rest unpublished).
const ingPanel = (i) => ({ ...blank(), calories: i.calories, protein: i.proteinG, carbs: i.totalCarbsG, totalFat: i.totalFatG, fiber: i.dietaryFiberG });
const productByName = (store, name) => Object.values(ORD[store].products).find(p => p.name === name) ?? null;
const SIZE = new RegExp(cfg.sizes.pattern);

// ---- 1. Menu: the store's ordering categories, in Sweetgreen's order; then regional items.
const items = [], byName = new Map(), checks = { cards: [], partsSum: [], drinks: [], menuPage: [], bundles: [], fits: [] }, leftOut = [], conflicts = [];
const addItem = (it) => { if (byName.has(it.name)) { byName.get(it.name).versions.push(...it.versions); return byName.get(it.name); } byName.set(it.name, it); items.push(it); return it; };
function build(store, product, category, regionLabel) {
  const row = tableRow(store, product.name);
  const size = SIZE.exec(product.name), name = size ? size[1] : product.name, sizeLabel = size ? size[2] : null;
  let n, from, method = "published", url = TABLE[store].url, retrievedAt = TABLE[store].retrievedAt;
  const pd = cfg.packagedDrinks.list[product.name];
  if (pd) {
    const d = packagedDrink(pd.ref, pd.container);
    const res = row ? compareCalories(d.n.calories, cellNumber(row.values.calories)) : "no table row";
    checks.drinks.push(`${product.name}: ${d.from} ${d.n.calories} cal vs Sweetgreen's table ${row ? cellNumber(row.values.calories) : "–"} (${res})`);
    if (res === "conflict") conflicts.push({ name: product.name, field: "calories", values: [{ source: "maker's label", value: d.n.calories }, { source: "Sweetgreen table", value: cellNumber(row.values.calories) }], kept: "maker's label" });
    n = d.n; from = `${d.from} (${d.url})`; method = d.method; url = d.url; retrievedAt = d.retrievedAt;
  } else if (row) {
    n = tablePanel(row); from = `Sweetgreen nutrition table, ${TABLE[store].store} (${product.name}) ${n.calories} cal`;
  } else if (product.isCustom) {
    n = { ...blank(), calories: 0, protein: 0, carbs: 0, totalFat: 0, fiber: 0 }; from = "Sweetgreen ordering site: Create Your Own starts empty (0 cal); everything is added";
  } else { leftOut.push({ name: product.name, why: "no row in Sweetgreen's nutrition table" }); return; }
  // Card checks: table vs the ordering site's own calories, and vs the sum of the default parts.
  const parts = product.ingredients ?? [];
  const sum = parts.reduce((a, i) => a + i.calories, 0);
  const tableCal = row ? cellNumber(row.values.calories) : n.calories; // packaged drinks: the label is checked against the table above
  checks.cards.push({ name: product.name, store, table: tableCal, ordering: product.calories, result: compareCalories(tableCal, product.calories) });
  if (parts.length && !pd) checks.partsSum.push({ name: product.name, card: n.calories, parts: sum, macros: ["protein", "carbs", "totalFat", "fiber"].map(k => `${k} ${round2(parts.reduce((a, i) => a + (ingPanel(i)[k] ?? 0), 0))}/${n[k]}`).join(" "), exact: sum === n.calories });
  const v = { label: sizeLabel ?? name, code: product.id, n, from, method, url, retrievedAt, product, store, estimated: [] };
  addItem({ name, category, store, regionLabel, versions: [v] });
}
const primaryCats = ORD[PRIMARY].restaurant.menu.categories;
for (const c of primaryCats) for (const p of c.products) {
  const cat = cfg.categories[c.name]; if (!cat) throw new Error(`category "${c.name}" has no app category`);
  if (cfg.regional.items.some(r => r.name === p.name)) continue;
  build(PRIMARY, ORD[PRIMARY].products[p.slug], cat);
}
for (const r of cfg.regional.items) {
  const c = ORD[r.store].restaurant.menu.categories.find(c => c.products.some(p => p.name === r.name));
  const p = ORD[r.store].products[c.products.find(p => p.name === r.name).slug];
  build(r.store, p, cfg.categories[c.name], r.label);
}
for (const it of items) { it.versions.sort((a, b) => ["Regular", "Large"].indexOf(a.label) - ["Regular", "Large"].indexOf(b.label)); it.defaultCode = it.versions[0].code; }
// Other stores: what differs from the primary store (reported, not built).
const storeDiffs = [];
for (const s of cfg.evidence.stores.filter(s => s !== PRIMARY)) for (const c of ORD[s].restaurant.menu.categories) for (const p of c.products) {
  const mine = productByName(PRIMARY, p.name);
  if (!mine && !cfg.regional.items.some(r => r.name === p.name)) storeDiffs.push(`${s}: ${p.name} ${p.calories} not at ${PRIMARY} and not built`);
  else if (mine && mine.calories !== p.calories) storeDiffs.push(`${s}: ${p.name} ${p.calories} vs ${PRIMARY} ${mine.calories} (${PRIMARY}'s recipe used)`);
}
// Menu page vs the cards (the table and ordering site outrank the marketing page).
for (const m of MENU_PAGE.items) {
  const alias = cfg.menuPageNames.map[m.name];
  if (Array.isArray(alias)) { checks.menuPage.push(`${m.name}: on the store menus as ${alias.join(" and ")} (each its own item)`); continue; }
  const want = alias ?? m.name;
  const it = byName.get(want) ?? [...byName.values()].find(i => norm(i.name) === norm(want)); if (!it) { checks.menuPage.push(`${m.name}: on the menu page, not on any store menu (left out)`); continue; }
  const n = it.versions[0].n, res = compareCalories(n.calories, m.calories);
  checks.menuPage.push(`${m.name}: menu page ${m.calories} cal ${m.protein ?? "–"}P ${m.carbs ?? "–"}C ${m.fat ?? "–"}F vs card ${n.calories} ${n.protein}P ${n.carbs}C ${n.totalFat}F (${res})`);
  if (res !== "match") conflicts.push({ name: m.name, field: "calories", values: [{ source: "Sweetgreen table + ordering site", value: n.calories }, { source: "sweetgreen.com/menu", value: m.calories }], kept: "Sweetgreen table + ordering site", flagged: res === "conflict" });
}

// ---- 2. Edits from the ordering site's parts and modifier groups.
const counts = { exact: 0, estimated: 0, skipped: 0, adds: 0, extras: 0, lights: 0 };
const half = (n) => scale(n, 0.5);
const isDressing = (i) => i.kind === "DRESSING";
function editsFor(v) {
  const p = v.product; if (!p || (!p.ingredients?.length && !p.modifierGroups?.length)) return [];
  const groups = p.modifierGroups ?? [], tabs = [];
  const tab = (name) => { let t = tabs.find(x => x.name === name); if (!t) { t = { name, parts: [] }; tabs.push(t); } return t; };
  const groupOf = (id) => groups.find(g => g.modifications.some(m => m.ingredientId === id));
  const modOf = (id) => groups.flatMap(g => g.modifications).find(m => m.ingredientId === id);
  const portionDressing = (g) => p.enableDressingDetails && g?.displayName === "Dressings";
  const extraFor = (g, m, n) => {
    if (m && m.additionCost > 0) return { n: scale(n, 2), how: `calculated: 2 x Regular (Sweetgreen charges one more Regular portion: +$${(m.additionCost / 100).toFixed(2)})` };
    if (portionDressing(g) && n.calories > 0) return { n: scale(n, 2), how: "Sweetgreen's dressing step: 2 portions = 2 x one portion (its own nutrition calculator)" };
    return undefined;
  };
  const lightFor = (i, n) => isDressing(i) && n.calories > 0 ? { n: half(n), how: "calculated: half of Regular (Sweetgreen sells half portions of dressing but prints no number)" } : undefined;
  const tabName = (g) => g ? g.displayName : "Included";
  // Defaults: the item's parts, grouped (a part listed twice is two portions).
  const defaults = new Map();
  for (const i of p.ingredients ?? []) { const d = defaults.get(i.id); if (d) d.count++; else defaults.set(i.id, { i, count: 1 }); }
  for (const { i, count } of defaults.values()) {
    if (ICE.test(i.name)) continue;
    const g = groupOf(i.id), m = modOf(i.id), n = ingPanel(i), side = g?.displayName === "Dressings (On the side)";
    // A part listed twice is two portions: one record for both, whose Light (half) is one portion, Sweetgreen's own number.
    const lbl = `${i.name}${side ? " (on the side)" : ""}${count === 2 ? " (2 portions)" : ""}`;
    if (count > 2) throw new Error(`${p.name}: ${i.name} x${count}`);
    tab(tabName(g)).parts.push({ label: lbl, code: `${i.id}${count === 2 ? "x2" : ""}`, n: scale(n, count), count, kind: "default", exact: true,
      from: `Sweetgreen ordering site: ${i.name} ${i.calories} cal per portion${count > 1 ? ` x ${count} (listed ${count} times in this item)` : ""}`,
      light: count === 2 ? { n, how: `one portion (Sweetgreen's own number, ${i.calories} cal)`, exact: true } : lightFor(i, n), extra: count === 1 ? extraFor(g, m, n) : undefined });
  }
  // A part the ordering site leaves out (config.missingParts): the card minus the listed parts, Estimated.
  const miss = cfg.missingParts.items[p.name];
  if (miss) {
    const listed = tabs.flatMap(t => t.parts.filter(x => x.kind === "default")), n = minus(v.n, sumPanels(listed.map(x => x.n)));
    if (!(n.calories > 0)) throw new Error(`${p.name}: missing part ${miss.label} has ${n.calories} cal`);
    tab("Included").parts.push({ label: miss.label, code: miss.code, n, count: 1, kind: "default", exact: false,
      from: `Sweetgreen card ${v.n.calories} cal minus the listed parts ${round2(listed.reduce((a, x) => a + x.n.calories, 0))} cal (the ordering site does not list the ${miss.label.toLowerCase()})` });
  }
  // Add-ons: every other option in the item's own groups.
  for (const g of groups) for (const m of g.modifications) {
    const i = m.ingredient; if (defaults.has(i.id) || ICE.test(i.name)) continue;
    const side = g.displayName === "Dressings (On the side)", n = ingPanel(i);
    const t = tab(tabName(g)); if (t.parts.some(x => x.code === i.id)) continue;
    t.parts.push({ label: `${i.name}${side ? " (on the side)" : ""}`, code: i.id, n, kind: "add-on",
      from: `Sweetgreen ordering site: ${i.name} ${i.calories} cal per portion${m.additionCost ? `, +$${(m.additionCost / 100).toFixed(2)}` : ""}`, extra: extraFor(g, m, n) });
  }
  // Removals must fit inside the card.
  const rem = tabs.flatMap(t => t.parts.filter(x => x.kind === "default")), sum = rem.reduce((a, x) => a + x.n.calories, 0);
  // Parts over the card: every part is scaled down by the same factor so all of them fit (Estimated), and every removal stays.
  if (sum > v.n.calories + 0.01) {
    const k = v.n.calories / sum;
    checks.fits.push(`${p.name}: parts ${round2(sum)} > card ${v.n.calories}: each default part scaled x ${round2(k)} to fit the card (Estimated removals)`);
    for (const x of rem) {
      x.n = scale(x.n, k); x.exact = false; x.from += `; scaled x ${round2(k)} so the parts fit Sweetgreen's card (${v.n.calories} cal)`;
      if (x.light) x.light = { ...x.light, n: scale(x.light.n, k), exact: false };
      if (x.extra) x.extra = { ...x.extra, n: scale(x.extra.n, k) };
    }
  }
  for (const x of rem) x.exact ? counts.exact++ : counts.estimated++;
  for (const t of tabs) for (const x of t.parts) { if (x.kind === "add-on") counts.adds++; if (x.extra) counts.extras++; if (x.light) counts.lights++; }
  return tabs.filter(t => t.parts.length);
}
for (const it of items) for (const v of it.versions) v.tabs = editsFor(v);

// ---- 3. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE }, nutrition, image } });
const nsOf = (v) => ({ method: v.method, url: v.url, linkedFrom: "https://www.sweetgreen.com/nutrition", retrievedAt: v.retrievedAt, provider: v.from, panel: v.from, matchedBy: "same product name on the table and the ordering site" });
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
const menuItems = [], ingredientRecords = [], recById = new Map(), entries = [], editRules = {}, resultItems = [];
let editItems = 0;
function record(tab, p) {
  const byCount = {};
  if (p.kind === "default") {
    byCount[0] = D(scale(p.n, -1)); if (p.light) byCount[0.5] = D(minus(p.light.n, p.n)); if (p.extra) byCount[2] = D(minus(p.extra.n, p.n));
  } else { byCount[1] = D(p.n); if (p.extra) byCount[2] = D(p.extra.n); }
  const trial = { level: "L1", calories: `${p.from}: ${round2(p.n.calories)} cal`, ...(p.light ? { light: `${p.light.how}: ${round2(p.light.n.calories)} cal` } : {}),
    removal: p.kind === "default" ? (p.exact ? "exact" : "estimated") : undefined, ...(p.count === 2 ? { portions: "2 portions by default; Light = 1 portion" } : {}), ...(p.extra ? { extra: `${p.extra.how}: ${round2(p.extra.n.calories)} cal` } : {}) };
  const body = { name: p.label, categories: [tab.name], nutrition: D(p.n), maxQuantity: byCount[2] ? 2 : 1, nutritionDeltaByCount: byCount, source: { trial } };
  const id = `${cfg.id}--${slug(tab.name)}-${slug(p.label)}-${createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 8)}`;
  if (!recById.has(id)) { const rec = { id, ...body, defaultOrder: ingredientRecords.length }; ingredientRecords.push(rec); recById.set(id, rec);
    entries.push({ id, kind: "ingredient", keys: [`ingredient:${slug(tab.name)}:${p.code}:${id.slice(-8)}`] }); }
  return id;
}
function customization(tabs) {
  const out = [], defaults = [], defaultIds = [];
  for (const t of tabs) {
    const ruleId = `${cfg.id}-edits-${slug(t.name)}`;
    editRules[ruleId] = { maxQuantity: 30, allowNone: true };
    const ids = t.parts.map(p => { const id = record(t, p); if (p.kind === "default") { defaults.push(id); defaultIds.push(id); } return id; });
    out.push({ name: t.name, id: ruleId, ingredients: ids, allowNone: true });
  }
  const reduced = tabs.flatMap((t, ti) => t.parts.map((p, pi) => (p.kind === "default" && !p.exact ? out[ti].ingredients[pi] : null))).filter(Boolean);
  return { customization: { ingredientCategories: out }, defaults, defaultIds, reduced };
}
const idOf = new Map(), vidOf = new Map();
for (const it of items) {
  const itemId = `${cfg.id}-${slug(it.name)}`, position = order.indexOf(it.category);
  if (position < 0) throw new Error(`${it.name}: category ${it.category} not in order`);
  const first = it.versions.find(v => v.code === it.defaultCode) ?? it.versions[0], multi = it.versions.length > 1, vid = (v) => `${itemId}-${slug(v.label)}`;
  const rec = { id: itemId, name: it.name, image: "/logo.svg", category: it.category, categories: [it.category], servingType: "single",
    ...(it.regionLabel ? { description: `Sold at ${it.regionLabel} (not every Sweetgreen).` } : {}),
    navigationCategories: [{ label: it.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuItems.length, source: source([it.versions.map(v => v.code).join("+")], nsOf(first)) };
  entries.push({ id: itemId, kind: "item", keys: [`src:${first.code}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  idOf.set(it, itemId);
  for (const v of it.versions) vidOf.set(v, multi ? vid(v) : null);
  if (multi) {
    rec.variants = it.versions.map(v => { entries.push({ id: vid(v), kind: "variant", keys: [`${itemId}/variant-source:${v.code}`, `${itemId}/variant:${norm(v.label)}`] });
      return { id: vid(v), label: v.label, image: "/logo.svg", categories: [it.category], nutrition: panel(v.n), source: source([v.code], nsOf(v)) }; });
    rec.defaultVariantId = vid(first);
  }
  const per = it.versions.map(v => ({ v, c: v.tabs.length ? customization(v.tabs) : null }));
  if (per.some(x => x.c)) {
    editItems++;
    if (multi) { rec.customizationByVariantId = {}; rec.ingredientsByVariantId = {};
      for (const { v, c } of per) { rec.customizationByVariantId[vid(v)] = c?.customization ?? { ingredientCategories: [] }; rec.ingredientsByVariantId[vid(v)] = c?.defaults ?? []; } }
    const c0 = per.find(x => x.v === first).c;
    if (c0) { rec.customization = c0.customization; if (c0.defaults.length) rec.ingredients = c0.defaults; }
    const reduced = per.flatMap(x => x.c?.reduced ?? []);
    if (reduced.length) rec.estimate = { whenReducedIds: reduced, note: cfg.missingParts.items[it.name] ? `Estimated: Sweetgreen does not list the ${cfg.missingParts.items[it.name].label.toLowerCase()}; it is the card minus the listed parts.` : "Estimated: Sweetgreen's parts add up to more than its card, so each part was scaled down by the same factor to fit." };
  }
  for (const x of per) x.v.defaultRecs = (x.v.tabs ?? []).flatMap(t => t.parts.filter(p => p.kind === "default"));
  menuItems.push(rec);
  resultItems.push({ name: it.name, category: it.category, ...(it.regionLabel ? { store: it.regionLabel } : {}),
    variants: it.versions.map(v => ({ label: multi ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: "L1", method: v.method, source: v.from }])) })),
    edits: first.tabs.length ? Object.fromEntries(first.tabs.map(t => [t.name, t.parts.map(p => `${p.kind === "default" ? (p.count === 2 ? "[x2] " : "[in] ") : "+ "}${p.label}`)])) : undefined });
}

// ---- 4. Catering bundles (per person). Hidden portion items (sourceOnly) for bread and the Bar's parts.
const C = cfg.catering, P = ORD[PRIMARY].products, allIngs = new Map();
for (const p of Object.values(P)) for (const i of [...(p.ingredients ?? []), ...(p.modifierGroups ?? []).flatMap(g => g.modifications.map(m => m.ingredient))]) if (!allIngs.has(i.name) || i.id === C.bread.ingredientId) allIngs.set(i.id === C.bread.ingredientId ? "Bread" : i.name, i);
const portions = new Map();
function portion(name) {
  if (portions.has(name)) return portions.get(name);
  const i = allIngs.get(name); if (!i) throw new Error(`catering: no ingredient "${name}" on the ordering site`);
  const it = { name: `${name} (catering portion)` }, v = { n: ingPanel(i), label: it.name }, id = `${cfg.id}-catering-portion-${slug(name)}`;
  idOf.set(it, id); const pick = { it, v, name: it.name, from: `Sweetgreen ordering site: ${i.name} ${i.calories} cal per portion` }; portions.set(name, pick); return pick;
}
const pickItem = (name) => { const it = byName.get(name); if (!it) throw new Error(`catering: no menu item "${name}"`); return { it, v: it.versions[0], name }; };
const bundles = [];
for (const b of C.bundles) {
  const opts = (b.options === "entrees" ? C.entrees : b.options).map(pickItem);
  bundles.push({ name: b.name, category: "Catering", why: `${b.name}: ${b.why}`, slots: [
    { label: "Entrée", kind: "choice", options: opts, def: [opts.find(o => o.name === b.default)] },
    { label: "Bread", kind: "fixed", quantity: 1, options: [portion("Bread")], def: null }] });
}
{ const B = C.bar, mk = (names) => names.map(portion), d = B.defaults;
  const bases = mk(B.bases), proteins = mk(B.proteins), toppings = mk(B.toppings), dressings = mk(B.dressings);
  bundles.push({ name: B.name, category: "Catering", why: `${B.name}: ${B.why}`, estimated: B.why, slots: [
    { label: "Base", kind: "choice", options: bases, def: [portion(d.base)] },
    { label: "Protein", kind: "choice", options: proteins, def: [portion(d.protein)] },
    { label: "Toppings", kind: "addon", options: toppings, def: null },
    { label: "Dressing", kind: "choice", options: dressings, def: [portion(d.dressing)] },
    { label: "Bread", kind: "fixed", quantity: 1, options: [portion("Bread")], def: null }] }); }
for (const [k, why] of Object.entries(C.leftOut)) leftOut.push({ name: k, why });
for (const p of portions.values()) {
  const id = idOf.get(p.it);
  menuItems.push({ id, name: p.it.name, image: "/logo.svg", category: "Catering", categories: ["Catering"], servingType: "single", sourceOnly: true,
    navigationCategories: [{ label: "Catering", order: order.indexOf("Catering"), itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(p.v.n), defaultOrder: menuItems.length, source: source([id], { method: "published", url: SITE, retrievedAt: ORD[PRIMARY].retrievedAt, provider: p.from, panel: p.from, matchedBy: "catering portion" }) });
  entries.push({ id, kind: "item", keys: [`src:${id}`] });
}
const bundleTotals = [];
for (const b of bundles) {
  const itemId = `${cfg.id}-${slug(b.name)}`, position = order.indexOf(b.category);
  const opt = (o) => ({ itemId: idOf.get(o.it), ...(vidOf.get(o.v) ? { variantId: vidOf.get(o.v) } : {}) });
  const picks = b.slots.flatMap(s => s.kind === "fixed" ? Array(s.quantity).fill(s.options[0]) : s.kind === "addon" ? [] : s.def);
  const total = sumPanels(picks.map(p => p.v.n));
  const slots = b.slots.map((s, i) => {
    const base = { id: `s${i + 1}`, label: s.label, kind: s.kind, options: s.options.map(opt) };
    if (new Set(base.options.map(o => o.itemId)).size !== base.options.length) throw new Error(`${b.name} ${s.label}: an item appears twice`);
    if (s.kind === "addon") return base;
    if (s.kind === "fixed") return { ...base, quantity: s.quantity };
    return { ...base, defaultItemIds: [idOf.get(s.def[0].it)] };
  });
  bundleTotals.push({ name: b.name, calories: round2(total.calories), shown: label.calories(total.calories), picks: picks.map(p => `${p.name} ${round2(p.v.n.calories)}`) });
  menuItems.push({ id: itemId, name: b.name, image: "/logo.svg", category: b.category, categories: [b.category], servingType: "single", portionScope: "individual",
    navigationCategories: [{ label: b.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(total), defaultOrder: menuItems.length, bundle: { slots },
    ...(b.estimated ? { nutritionEstimated: true, estimateNote: `Estimated: ${b.estimated}` } : {}),
    source: source([b.name], { method: "calculated", url: "https://www.sweetgreen.com/catering", retrievedAt: ORD[PRIMARY].retrievedAt, panel: "sum of default contents", matchedBy: "bundle slots" }) });
  entries.push({ id: itemId, kind: "item", keys: [`src:bundle-${slug(b.name)}`, `name:${norm(b.category)}/${norm(b.name)}`] });
  resultItems.push({ name: b.name, category: b.category, bundle: true, estimated: !!b.estimated, total: { calories: round2(total.calories), rounded: label.calories(total.calories), method: "calculated: sum of default picks" },
    slots: b.slots.map(s => ({ label: s.label, kind: s.kind, options: s.options.map(o => o.name), default: s.kind === "addon" ? "none" : s.def ? s.def.map(d => d.name).join(" + ") : "included" })) });
}

// ---- 5. Built-in checks every run.
const builtIn = [];
{ const byId = new Map(menuItems.map(i => [i.id, i]));
  for (const r of menuItems.filter(i => i.bundle)) { let sum = 0;
    for (const s of r.bundle.slots) { if (s.kind === "addon") continue;
      const ids = s.kind === "fixed" ? Array(s.quantity).fill(s.options[0].itemId) : s.defaultItemIds;
      for (const id of ids) { const o = s.options.find(x => x.itemId === id), t = byId.get(id);
        if (!o || !t) { builtIn.push(`${r.name} ${s.label}: default ${id} does not resolve`); continue; }
        sum += (o.variantId ? t.variants.find(v => v.id === o.variantId).nutrition : t.nutrition).calories; } }
    if (round2(sum) !== r.nutrition.calories) builtIn.push(`${r.name}: card ${r.nutrition.calories} vs picker ${round2(sum)}`); } }
for (const c of checks.cards) if (c.result !== "match") builtIn.push(`${c.name}: table ${c.table} vs ordering site ${c.ordering}`);
for (const c of checks.partsSum) if (!c.exact && c.parts > c.card && !checks.fits.some(f => f.startsWith(c.name + ":"))) builtIn.push(`${c.name}: parts ${c.parts} > card ${c.card} but removals offered`);
for (const g of ingredientRecords) { const d = g.nutritionDeltaByCount;
  if (d[2]) { const reg = g.nutrition.calories, want = d[0] ? reg : 2 * reg; if (Math.abs(d[2].calories - want) > 0.011) builtIn.push(`${g.id}: Extra ${d[2].calories} is not 2 x Regular ${reg}`); }
  if (d[0.5] && Math.abs(d[0.5].calories + g.nutrition.calories / 2) > 0.011) builtIn.push(`${g.id}: Light is not half of Regular`); }
for (const it of items) for (const v of it.versions) { const rem = v.defaultRecs.reduce((a, p) => a + p.n.calories, 0);
  if (rem > v.n.calories + 0.01) builtIn.push(`${it.name} ${v.label}: removable parts ${round2(rem)} exceed the card ${v.n.calories}`); }
if (menuItems.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");

// ---- 6. Known gaps, restaurant.
const gaps = [
  { name: "Ingredient edits", reasons: [cfg.edits.rule, "Sweetgreen's part numbers carry calories, protein, carbs, fat and fiber only, so after an edit saturated fat, sodium, sugars and cholesterol show as unknown"], level: 1 },
  { name: "Extra", reasons: [cfg.edits.extraPaid, cfg.edits.extraDressing, cfg.edits.free], level: 1 },
  { name: "Light", reasons: [cfg.edits.light], level: 1 },
  { name: "Catering", reasons: [C.source, C.bar.why], level: 2 },
];
const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `Sweetgreen nutrition table (${TABLE[PRIMARY].store}, last updated ${TABLE[PRIMARY].updated}) and the Sweetgreen ordering site's ingredient numbers. Trial import, not published.`,
    lastUpdated: ORD[PRIMARY].retrievedAt, description: "Trial import: warm plates, wraps, bowls, salads, Create Your Own, kids meals, sides, desserts, drinks and catering, with every ingredient editable. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: SITE },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 7. Result + review.
const singles = resultItems.filter(i => !i.bundle), variantRows = singles.flatMap(i => i.variants), score = scoreOf(variantRows);
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: Object.fromEntries(cfg.evidence.stores.map(s => [s, ORD[s].retrievedAt])),
  sources: [{ id: "table", what: `Sweetgreen nutrition table, ${PRIMARY} (updated ${TABLE[PRIMARY].updated})`, url: TABLE[PRIMARY].url }, { id: "ordering", what: cfg.app.storeLabel, url: SITE },
    { id: "menu-page", what: "sweetgreen.com/menu (cross-check)", url: MENU_PAGE.url }, { id: "catering", what: C.source, url: "https://www.sweetgreen.com/catering" }],
  score: { ...score, items: singles.length, bundles: bundles.length, sizes: variantRows.length, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems,
    removals: { exact: counts.exact, estimated: counts.estimated, skipped: counts.skipped }, addOns: counts.adds, extras: counts.extras, lights: counts.lights },
  bundleTotals, conflicts, storeDiffs, checks: { ...checks, builtIn, appErrors: errors }, leftOut, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");
const cat = (c) => resultItems.filter(i => i.category === c);
const md = [
  `# Sweetgreen trial import`, "",
  `Cards: Sweetgreen's nutrition table for ${PRIMARY} (last updated ${TABLE[PRIMARY].updated}), full panels. Parts: Sweetgreen's ordering site, read ${String(ORD[PRIMARY].retrievedAt).slice(0, 10)}.`, "",
  `## Score`, "",
  `- ${singles.length} items in ${variantRows.length} versions + ${bundles.length} bundles: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  ...order.map(c => `  - ${c}: ${cat(c).length} entries`),
  `- Edits on ${editItems} items (${ingredientRecords.length} ingredient records). Removals: ${counts.exact} exact, ${counts.estimated} Estimated, ${counts.skipped} skipped. ${counts.adds} add-ons, ${counts.extras} with Extra, ${counts.lights} with Light.`, "",
  `## Rules`, "", `- ${cfg.sourceRule}`, `- ${cfg.edits.rule}`, `- ${cfg.edits.extraPaid}`, `- ${cfg.edits.extraDressing}`, `- ${cfg.edits.light}`, `- ${cfg.edits.free}`, `- ${cfg.missingParts.why}`, `- ${cfg.menuPageNames.why}`, `- ${cfg.menuPageNames.notSold}`, `- ${cfg.packagedDrinks.why}`, `- ${cfg.packagedDrinks.notInLabels}`, `- ${cfg.zeroWater.why}`, `- ${cfg.regional.why}`, "",
  `## Card checks (table vs ordering site, parts vs card)`, "", ...checks.cards.filter(c => c.result !== "match").map(c => `- ${c.name}: table ${c.table}, ordering ${c.ordering}`),
  `- ${checks.cards.filter(c => c.result === "match").length} of ${checks.cards.length} table cards equal the ordering site's calories.`,
  `- ${checks.partsSum.filter(c => c.exact).length} of ${checks.partsSum.length} items: default parts add up exactly to the card.`, ...checks.partsSum.filter(c => !c.exact).map(c => `  - ${c.name}: parts ${c.parts} vs card ${c.card}`), "",
  `## Parts over the card (scaled to fit, Estimated)`, "", ...(checks.fits.length ? checks.fits.map(x => `- ${x}`) : ["- none"]), "",
  `## Packaged drinks`, "", ...checks.drinks.map(x => `- ${x}`), "",
  `## Menu page cross-check`, "", ...checks.menuPage.map(x => `- ${x}`), "",
  `## Other stores`, "", ...(storeDiffs.length ? storeDiffs.map(x => `- ${x}`) : ["- none"]), "",
  `## Bundles`, "", ...bundles.map(b => `- ${b.why}`), "", ...bundleTotals.map(b => `- ${b.name}: ${b.picks.join(" + ")} = ${b.calories} (shown ${b.shown})`), "",
  `## Checks`, "", `- Built-in: ${builtIn.length ? builtIn.join("; ") : "all pass"}.`, `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Left out`, "", ...leftOut.map(x => `- ${x.name}: ${x.why}`), "",
  `## Known gaps`, "", ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${singles.length} + ${bundles.length} bundles (${variantRows.length} versions; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); edits on ${editItems}, ${ingredientRecords.length} records`);
console.log(`removals: exact ${counts.exact}, Estimated ${counts.estimated}, skipped ${counts.skipped}; add-ons ${counts.adds}, Extra ${counts.extras}, Light ${counts.lights}; conflicts ${conflicts.length}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
