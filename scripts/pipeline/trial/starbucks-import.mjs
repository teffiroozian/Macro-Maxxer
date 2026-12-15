// Starbucks reader for the trial import engine. Usage:
//   node scripts/pipeline/trial/starbucks-import.mjs [--stage] [--evidence <menu.json>]
// Reads staging/starbucks/import.config.json + saved evidence (capture-starbucks.mjs). Writes staging/starbucks/trial/.
// With --stage it adds Starbucks to the dev-only staged preview. Publishes nothing.
// --evidence reads another capture in the same shape (e.g. the previous one, data/restaurants/starbucks/raw/menu.json,
// to check this reader against the old importer).
//
// Sources (config.sourceRule):
//   menu      starbucks.com's US ordering menu: every category, any depth, every product/form (the sections and order)
//   products  one ordering page per product/form: sizes, each size's nutrition panel (the card), default recipe and the
//             options the drink offers (which edits it gets)
//   edits     Starbucks US prints no per-part numbers: Canada's official 2016 Add-Ons table, and subtraction between
//             current US panels (both Estimated, Tef 2026-12-10)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { known, completeness, norm, ICE, validateApp, stage, scoreOf } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/starbucks");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const arg = (name) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; };
const evidencePath = arg("--evidence") ? resolve(arg("--evidence")) : resolve(dir, cfg.evidence.menu);
const RAW = JSON.parse(readFileSync(evidencePath, "utf8"));
const PREVIOUS = existsSync(resolve(cfg.evidence.previous)) && resolve(cfg.evidence.previous) !== evidencePath
  ? JSON.parse(readFileSync(resolve(cfg.evidence.previous), "utf8")) : null;
const CANADA = JSON.parse(readFileSync(resolve(cfg.evidence.canada), "utf8")).rows;
const C = cfg.customizations;
if (RAW.region !== "US") throw new Error(`Expected Starbucks US data, got ${RAW.region}`);

// ---- 0. Readers.
const clean = (s) => String(s).replace(/[®™]/g, "").replace(/\s+/g, " ").trim();
const display = (s) => String(s).replace(/\s+/g, " ").trim();
const slugify = (s) => String(s).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const keyOf = (pn, form) => `${pn}/${String(form).toLowerCase()}`;

function flatten(menus) {
  const out = [];
  const visit = (c, path, order) => {
    const p = [...path, c.name], o = [...order, c.displayOrder];
    for (const product of c.products ?? []) out.push({ product, path: p, orderPath: [...o, product.displayOrder] });
    for (const child of c.children ?? []) visit(child, p, o);
  };
  for (const c of menus) visit(c, [], []);
  return out;
}
const compareOrder = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? Number.MAX_SAFE_INTEGER) - (b[i] ?? Number.MAX_SAFE_INTEGER); if (d) return d; } return 0; };

// One size's panel, as Starbucks prints it (already label-rounded per size). Only printed numbers; a missing one is
// left out of the panel (blank in the app), never 0.
const FACTS = [["protein", "protein"], ["carbs", "totalCarbs"], ["totalFat", "totalFat"], ["satFat", "saturatedFat"], ["transFat", "transFat"],
  ["cholesterol", "cholesterol"], ["sodium", "sodium"], ["fiber", "dietaryFiber"], ["sugars", "sugars"]];
function sizePanel(raw) {
  if (!raw) return null;
  const facts = new Map();
  const visit = (f) => { if (f.id && known(f.value)) facts.set(f.id, f.value); for (const s of f.subfacts ?? []) visit(s); };
  for (const f of raw.additionalFacts ?? []) visit(f);
  const c = raw.calories?.displayValue, calories = typeof c === "string" && c.trim() !== "" ? Number(c) : c;
  const n = {};
  if (known(calories) && calories >= 0) n.calories = calories;
  for (const [k, id] of FACTS) { const v = facts.get(id); if (known(v) && v >= 0) n[k] = v; }
  return n;
}

// The catalog and product pages of one capture.
function readCapture(raw) {
  const occ = new Map();
  for (const o of flatten(raw.menu.menus)) { const k = keyOf(o.product.productNumber, o.product.formCode); occ.set(k, [...(occ.get(k) ?? []), o]); }
  const pages = new Map();
  for (const r of raw.responses) {
    const p = (r.response.products ?? []).find(x => keyOf(x.productNumber, x.formCode) === keyOf(r.productNumber, r.form));
    if (p) pages.set(keyOf(r.productNumber, r.form), { product: p, retrievedAt: r.retrievedAt });
  }
  return { occ, pages };
}
const { occ, pages } = readCapture(RAW);

// ---- 1. Sections.
const usable = (os) => { const n = os.filter(o => o.path[0] !== cfg.categories.seasonalTop); return n.length ? n : os; };
const ruleMatches = (rule, path) => Object.entries(rule).every(([pos, want]) => {
  const not = pos.endsWith("!"), v = path[Number(pos.replace("!", ""))], hit = Array.isArray(want) ? want.includes(v) : v === want;
  return not ? !hit : hit;
});
function sectionOf(k, os) {
  if (cfg.categories.byProduct[k]) return cfg.categories.byProduct[k];
  const paths = usable(os).map(o => o.path);
  return cfg.categories.rules.find(([, rule]) => paths.some(p => ruleMatches(rule, p)))?.[0] ?? null;
}
function servingOf(k, product, os) {
  if (cfg.categories.servingByProduct[k]) return cfg.categories.servingByProduct[k];
  const type = String(product.productType).toLowerCase();
  if (type === "beverages") return "drink";
  if (type !== "food") return "single";
  const seg = new Set(usable(os).flatMap(o => o.path));
  return seg.has("Breakfast") ? "breakfast" : seg.has("Treats") || seg.has("Bakery") ? "dessert" : seg.has("Lunch") ? "entree" : "single";
}
const tagsOf = (product, os) => [
  ...(os.some(o => o.path[0] === "Protein") ? ["protein"] : []),
  ...(os.some(o => o.path.some(x => /\bmatcha\b/i.test(x))) || /\bmatcha\b/i.test(product.name) ? ["matcha"] : []),
];

// ---- 2. Items and sizes.
const items = [], leftOut = [], unresolved = [], review = [], seenSkus = new Set(), retrieved = [];
const sourceOf = (product, size, paths, retrievedAt) => ({
  provider: "Starbucks",
  menu: { productNumber: product.productNumber, formCode: product.formCode, productType: product.productType, catalogName: product.name, officialCategoryPaths: paths, role: "standalone_product" },
  nutrition: { method: "official_us_ordering_api_size_panel", sku: size.sku, sizeName: size.name, servingSize: size.nutrition?.servingSize?.displayValue?.trim() || null,
    url: cfg.evidence.productUrl.replace("{productNumber}", product.productNumber).replace("{form}", String(product.formCode).toLowerCase()), retrievedAt },
});
for (const [k, os] of occ) {
  const page = pages.get(k);
  const name = display(os[0].product.name);
  if (!page) { review.push(`${name} (${k}): on the menu but its product page was not captured`); continue; }
  const { product, retrievedAt } = page;
  retrieved.push(retrievedAt);
  if (cfg.leaveOut.products[k]) { leftOut.push({ name, why: `${cfg.leaveOut.products[k]}: ${cfg.leaveOut.why}` }); continue; }
  const tops = [...new Set(usable(os).map(o => o.path[0]))];
  const outTop = tops.find(t => cfg.leaveOut.tops[t]);
  if (outTop && tops.every(t => cfg.leaveOut.tops[t])) { leftOut.push({ name, why: `${outTop}: ${cfg.leaveOut.tops[outTop]}` }); continue; }
  const category = sectionOf(k, os);
  const paths = [...new Set(os.map(o => o.path.join(" > ")))];
  if (!category) { review.push(`${name} (${k}): no app section for ${paths.join(" | ")}`); continue; }
  const servingType = servingOf(k, product, os), tags = tagsOf(product, os);
  const variants = [];
  for (const size of product.sizes ?? []) {
    if (!size.sku || seenSkus.has(size.sku)) { review.push(`${name} ${size.name}: missing or repeated SKU ${size.sku}`); continue; }
    seenSkus.add(size.sku);
    const n = sizePanel(size.nutrition);
    if (!n || !known(n.calories)) { unresolved.push({ name, size: size.name, sku: size.sku, why: size.nutrition ? "panel has no calories" : "Starbucks publishes no panel for this size" }); continue; }
    variants.push({ id: `starbucks-sku-${size.sku}`, label: display(size.name), category, tags, categories: [category], servingType, nutrition: n,
      source: sourceOf(product, size, paths, retrievedAt), _size: size });
  }
  if (!variants.length) continue;
  const defaults = [...new Set(os.map(o => o.product.defaultSize?.sku).filter(Boolean))];
  let def = variants.find(v => v.id === `starbucks-sku-${defaults[0]}`);
  if (defaults.length > 1) review.push(`${name}: catalog lists ${defaults.length} default sizes (${defaults.join(", ")}); the first is used`);
  if (!def) { def = variants.find(v => v.label === "Grande") ?? variants[0]; review.push(`${name}: catalog default size ${defaults[0] ?? "none"} has no panel; ${def.label} is the default`); }
  const primary = [...usable(os)].sort((a, b) => compareOrder(a.orderPath, b.orderPath))[0];
  items.push({ id: `starbucks-${product.productNumber}-${slugify(product.formCode)}`, name: display(product.name), image: product.imageURL ?? "none", category, tags, categories: [category],
    servingType, nutrition: def.nutrition, variants, defaultVariantId: def.id, defaultOrder: primary.orderPath.reduce((v, p) => v * 1000 + p, 0), source: def.source,
    _product: product, _seasonal: os.some(o => o.path[0] === cfg.categories.seasonalTop) });
}
items.sort((a, b) => a.defaultOrder - b.defaultOrder || a.name.localeCompare(b.name));
items.forEach((it, i) => { it.defaultOrder = i + 1; });

// ---- 3. Drink edits (Estimated). Same rules as the existing customization work (scripts/analyze/starbucks-customizations.py).
const NK = ["calories", "protein", "carbs", "totalFat", "satFat", "sodium", "fiber", "sugars"];
const diff = (a, b) => Object.fromEntries(NK.map(k => [k, Math.round(((a[k] ?? 0) - (b[k] ?? 0)) * 100) / 100]));
const caRows = new Map();
for (const r of CANADA) { const k = `${clean(r.name)}|${r.size}`; caRows.set(k, [...(caRows.get(k) ?? []), r]); }
// Ordered lists ([productNumber, ...]) keep Starbucks' order in the edit tabs.
const MILK_LIST = C.milks.map(([pn, ca]) => [String(pn), ca]);
const MILKS = Object.fromEntries(MILK_LIST);
const MILK_LABEL = Object.fromEntries(C.milks.map(([pn, , l]) => [String(pn), l]));
const SF = new Set(C.sugarFreeSyrups.map(([pn]) => String(pn)));
const US_PARTS = C.usColdBrewParts.parts.map(([pn, ...rest]) => [String(pn), rest]);
const recipeOf = (size) => Object.fromEntries((size.recipe?.default ?? []).map(r => [r.productOption.productNumber, r]));
const flatOptions = (opts, out = new Set()) => { for (const c of opts ?? []) { for (const p of c.products ?? []) out.add(p.productNumber); flatOptions(c.children, out); } return out; };
function canadaByMilk(item, size, recipe) {
  const us = clean(item.name), rows = caRows.get(`${C.canadaNames[us] ?? us}|${size.name}`) ?? [];
  const whip = recipe[C.whipProductNumber] && recipe[C.whipProductNumber].sizeCode !== "no";
  return Object.fromEntries(rows.filter(r => [whip ? "Whip" : "No Whip", "N/A"].includes(r.whip)).map(r => [r.milk, r]));
}
const editReport = { items: 0, itemsWithMilk: 0, milkSkipped: [], parts: {}, usDerivedFromPrevious: [] };
function milkGate(item) {
  let checked = 0; const failed = [];
  for (const v of item.variants) {
    const recipe = recipeOf(v._size), dm = MILK_LIST.map(([pn]) => pn).find(pn => recipe[pn]), by = canadaByMilk(item, v._size, recipe);
    if (!dm || !by[MILKS[dm]]) continue;
    checked++;
    if (Math.abs(v.nutrition.calories - by[MILKS[dm]].calories) > C.milkGateCal) failed.push(`${v._size.name} US ${v.nutrition.calories} vs Canada ${by[MILKS[dm]].calories}`);
  }
  if (failed.length) editReport.milkSkipped.push(`${item.name}: ${failed.join("; ")}`);
  return checked > 0 && !failed.length;
}
// US-derived parts: per size, <drink> - Cold Brew - N vanilla pumps. A drink that left the menu is read from the last capture.
function usPanels(raw) {
  const panel = new Map(), recipes = new Map();
  if (!raw) return { panel, recipes };
  for (const r of raw.responses) for (const p of r.response.products ?? []) for (const s of p.sizes ?? []) {
    const n = sizePanel(s.nutrition); if (!n || !known(n.calories)) continue;
    panel.set(`${clean(p.name)}|${s.name}`, n); recipes.set(`${clean(p.name)}|${s.name}`, recipeOf(s));
  }
  return { panel, recipes };
}
const NOW = usPanels(RAW), BEFORE = usPanels(PREVIOUS);
const derived = {};
for (const [pn, [, drink]] of US_PARTS) for (const size of ["Tall", "Grande", "Venti", "Trenta"]) {
  const key = `${clean(drink)}|${size}`, baseKey = `${C.usColdBrewParts.base}|${size}`;
  const from = NOW.panel.has(key) && NOW.panel.has(baseKey) ? NOW : BEFORE.panel.has(key) && BEFORE.panel.has(baseKey) ? BEFORE : null;
  if (!from) continue;
  const a = from.panel.get(key), base = from.panel.get(baseKey), pumps = from.recipes.get(key)[C.usColdBrewParts.vanillaProductNumber]?.quantity ?? 0;
  if (from === BEFORE) editReport.usDerivedFromPrevious.push(`${drink} ${size}`);
  (derived[pn] ??= {})[size] = [Object.fromEntries(NK.map(k => [k, Math.round(((a[k] ?? 0) - (base[k] ?? 0) - pumps * (C.syrup[k] ?? 0)) * 100) / 100])),
    `${drink} ${size} ${a.calories} - Cold Brew ${base.calories} - ${pumps} vanilla pumps x 20${from === BEFORE ? " (capture of " + String(PREVIOUS.provenance?.menuRetrievedAt).slice(0, 10) + ")" : ""}`];
}

const ingredients = new Map();
const ingredient = (id, name, nutrition, maxQuantity, category, estimate = { method: "canada-2016-official", source: C.source }) => {
  if (!ingredients.has(id)) ingredients.set(id, { id, name, categories: [category], nutrition, maxQuantity, defaultOrder: ingredients.size, source: { estimate } });
  return id;
};
const SYRUPS = [...C.flavouredSyrups, ...C.sugarFreeSyrups, ...C.sameAsHazelnut.syrups].map(([pn, name]) => [String(pn), name]);
for (const item of items) {
  const p = item._product;
  if (item.servingType !== "drink" || p.formCode === "Packaged") continue;
  const options = flatOptions(p.productOptions), has = (pn) => options.has(Number(pn));
  const temp = p.formCode === "Hot" ? "hot" : "cold";
  const milkOk = milkGate(item);
  const byVariant = {}, customByVariant = {};
  for (const v of item.variants) {
    const size = v._size, recipe = recipeOf(size), inRecipe = (pn) => recipe[pn] !== undefined;
    let entries = []; const groups = [];
    const group = (name, ids) => { if (ids.length) groups.push({ name, id: `starbucks-edits-${name.toLowerCase().replace(/ /g, "-")}`, ingredients: ids, allowNone: true }); };
    // Milk: swap differences from Canada's rows for the same drink and size.
    const dm = MILK_LIST.map(([pn]) => pn).find(pn => inRecipe(pn)), by = canadaByMilk(item, size, recipe), milkIds = [];
    if (milkOk && dm && by[MILKS[dm]]) {
      const base = by[MILKS[dm]];
      for (const [pn, ca] of MILK_LIST) {
        if (!has(pn) || !by[ca]) continue;
        const id = ingredient(`starbucks-milk-${v.id}-${pn}`, MILK_LABEL[pn], diff(pn === dm ? base : by[ca], base), 1, "Milk");
        milkIds.push(id);
        if (pn === dm) entries.push(`${id}:1`);
      }
    }
    if (milkIds.length > 1) groups.push({ name: "Milk", id: "starbucks-edits-milk", ingredients: milkIds, allowNone: false });
    else entries = entries.filter(e => !e.startsWith("starbucks-milk-"));
    // Espresso shots
    if (has(C.shot.productNumber) || inRecipe(C.shot.productNumber)) {
      const id = ingredient("starbucks-espresso-shot", C.shot.name, C.shot.n, 12, "Espresso");
      if (recipe[C.shot.productNumber]?.quantity) entries.push(`${id}:${recipe[C.shot.productNumber].quantity}`);
      group("Espresso", [id]);
    }
    // Syrups and mocha
    const syrupIds = [];
    for (const [pn, name] of SYRUPS) {
      if (!has(pn) && !inRecipe(pn)) continue;
      const id = ingredient(`starbucks-syrup-${pn}`, name, SF.has(pn) ? C.sugarFreeSyrup : C.syrup, 12, "Syrups");
      syrupIds.push(id);
      if (recipe[pn]?.quantity) entries.push(`${id}:${recipe[pn].quantity}`);
    }
    group("Syrups", syrupIds);
    for (const [part, tab] of [[C.mocha, "Sauces"], [C.matcha, "Matcha"]]) {
      if (!has(part.productNumber) && !inRecipe(part.productNumber)) continue;
      const id = ingredient(part === C.mocha ? "starbucks-mocha-sauce" : "starbucks-matcha-powder", part.name, part.n, 12, tab);
      if (recipe[part.productNumber]?.quantity) entries.push(`${id}:${recipe[part.productNumber].quantity}`);
      group(tab, [id]);
    }
    // Toppings: whipped cream by size and temperature, drizzles
    const toppingIds = [], whip = C.whip[`${temp}/${size.name}`];
    if (whip && (has(C.whipProductNumber) || inRecipe(C.whipProductNumber))) {
      const id = ingredient(`starbucks-whip-${temp}-${size.name.toLowerCase()}`, "Whipped Cream", whip, 1, "Toppings");
      toppingIds.push(id);
      if (inRecipe(C.whipProductNumber) && recipe[C.whipProductNumber].sizeCode !== "no") entries.push(`${id}:1`);
    }
    for (const d of C.drizzles) {
      if (!has(d.productNumber) && !inRecipe(d.productNumber)) continue;
      const id = ingredient(`starbucks-drizzle-${d.productNumber}`, d.name, d.n, 1, "Toppings");
      toppingIds.push(id);
      if (inRecipe(d.productNumber) && recipe[d.productNumber].sizeCode !== "no") entries.push(`${id}:1`);
    }
    group("Toppings", toppingIds);
    // Sweet cream splashes and cold foams (US-derived, by size; iced drinks only)
    for (const tab of ["Creamer", "Cold Foam"]) {
      const ids = [];
      for (const [pn, [name, , kind]] of US_PARTS) {
        if (kind !== tab || temp !== "cold" || !(has(pn) || inRecipe(pn))) continue;
        const value = derived[pn]?.[size.name];
        if (!value) continue;
        const id = ingredient(`starbucks-us-${pn}-${size.name.toLowerCase()}`, name, value[0], 1, tab, { method: "us-panels-by-subtraction", source: value[1] });
        ids.push(id);
        if (inRecipe(pn) && recipe[pn].sizeCode !== "no") entries.push(`${id}:1`);
      }
      group(tab, ids);
    }
    if (groups.length) { byVariant[v.id] = entries; customByVariant[v.id] = { ingredientCategories: groups }; }
  }
  if (Object.keys(customByVariant).length) {
    const dv = item.defaultVariantId;
    Object.assign(item, { ingredients: byVariant[dv] ?? Object.values(byVariant)[0], ingredientsByVariantId: byVariant,
      customization: customByVariant[dv] ?? Object.values(customByVariant)[0], customizationByVariantId: customByVariant, estimate: { whenEdited: true, note: C.note } });
    editReport.items++;
    if (Object.values(customByVariant).some(c => c.ingredientCategories.some(g => g.name === "Milk"))) editReport.itemsWithMilk++;
  }
}
const ingredientRecords = [...ingredients.values()];
for (const g of ingredientRecords) {
  if (/^starbucks-(milk|whip|us)-/.test(g.id)) g.hideFromIngredientView = true; // per-size records stay out of the restaurant-wide Ingredients view
  editReport.parts[g.name] = (editReport.parts[g.name] ?? 0) + 1;
}
const editRules = Object.fromEntries(["milk", "espresso", "syrups", "sauces", "matcha", "toppings", "creamer", "cold-foam"].map(g =>
  [`starbucks-edits-${g}`, { maxQuantity: g === "milk" ? 1 : 12, allowNone: g !== "milk" }]));

// ---- 4. App records (the runtime source envelope the old adapter added) and the ID registry.
const runtimeSource = (s) => ({ menu: { tags: [], pins: [] }, generated: s });
const menuItems = items.map(({ _product, _seasonal, ...it }) => ({ ...it, source: runtimeSource(it.source),
  variants: it.variants.map(({ _size, ...v }) => ({ ...v, source: runtimeSource(v.source) })) }));
const entries = [];
for (const it of items) {
  entries.push({ id: it.id, kind: "item", keys: [`src:${keyOf(it._product.productNumber, it._product.formCode)}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  for (const v of it.variants) entries.push({ id: v.id, kind: "variant", keys: [`${it.id}/variant-source:${v._size.sku}`, `${it.id}/variant:${norm(v.label)}`] });
}

// ---- 5. Built-in checks every run.
const builtIn = [];
if (menuItems.some(i => [i.name, ...i.variants.map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");
for (const it of menuItems) for (const [vid, list] of Object.entries(it.ingredientsByVariantId ?? {})) {
  const ids = new Set(it.customizationByVariantId[vid].ingredientCategories.flatMap(g => g.ingredients));
  for (const e of list) if (!ids.has(e.split(":")[0])) builtIn.push(`${it.name} ${vid}: default part ${e} is not offered`);
}
// Every Canada-sourced part still carries Canada's published numbers (nothing drifted).
const fixed = new Map([[ "starbucks-espresso-shot", C.shot.n ], [ "starbucks-mocha-sauce", C.mocha.n ], [ "starbucks-matcha-powder", C.matcha.n ],
  ...C.drizzles.map(d => [`starbucks-drizzle-${d.productNumber}`, d.n]), ...C.flavouredSyrups.map(([pn]) => [`starbucks-syrup-${pn}`, C.syrup]),
  ...C.sugarFreeSyrups.map(([pn]) => [`starbucks-syrup-${pn}`, C.sugarFreeSyrup])]);
for (const g of ingredientRecords) if (fixed.has(g.id) && JSON.stringify(g.nutrition) !== JSON.stringify(fixed.get(g.id))) builtIn.push(`${g.id}: not Canada's published numbers`);

// ---- 6. Compare with what the app has now (data/restaurants/starbucks/generated/restaurant.json).
const appNow = JSON.parse(readFileSync(resolve("data/restaurants/starbucks/generated/restaurant.json"), "utf8")).items;
const appById = new Map(appNow.map(i => [i.id, i])), newById = new Map(menuItems.map(i => [i.id, i]));
const changes = { added: [], removed: [], renamed: [], moved: [], panels: [] };
for (const it of menuItems) {
  const old = appById.get(it.id);
  if (!old) { changes.added.push(`${it.name} (${it.category}, ${it.nutrition.calories} cal ${it.variants.find(v => v.id === it.defaultVariantId).label})`); continue; }
  if (old.name !== it.name) changes.renamed.push(`${old.name} → ${it.name}`);
  if (old.category !== it.category) changes.moved.push(`${it.name}: ${old.category} → ${it.category}`);
  const oldV = new Map(old.variants.map(v => [v.id, v]));
  for (const v of it.variants) { const o = oldV.get(v.id); if (!o) { changes.panels.push(`${it.name} ${v.label}: new size (${v.nutrition.calories} cal)`); continue; }
    const d = Object.keys({ ...o.nutrition, ...v.nutrition }).filter(k => o.nutrition[k] !== v.nutrition[k]);
    if (d.length) changes.panels.push(`${it.name} ${v.label}: ${d.map(k => `${k} ${o.nutrition[k] ?? "–"} → ${v.nutrition[k] ?? "–"}`).join(", ")}`); }
  for (const o of old.variants) if (!it.variants.some(v => v.id === o.id)) changes.panels.push(`${it.name} ${o.label}: size gone`);
}
for (const old of appNow) if (!newById.has(old.id)) changes.removed.push(`${old.name} (${old.category})`);

// ---- 7. Restaurant record, result + review.
const retrievedAt = RAW.provenance?.menuRetrievedAt ?? RAW.updatedAt;
const rows = menuItems.flatMap(i => i.variants.map(v => ({ completeness: completeness(v.nutrition) })));
const score = scoreOf(rows);
const order = cfg.app.categoryOrder;
const gaps = [
  { name: "Drink edits", reasons: [C.decision, "Edits exist only for parts with a Canadian Add-Ons number or a US subtraction; newer syrups and sauces, oat and almond milk, chai and refresher bases have none"], level: 2 },
  ...(unresolved.length ? [{ name: "Sizes without a panel", reasons: unresolved.map(u => `${u.name} ${u.size}: ${u.why}`), level: 1 }] : []),
];
const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/restaurants/starbucks/logo.jpeg", cover: "/restaurants/starbucks/Orange-Cream-Trio.jpeg", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: true, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `Nutrition data comes from official Starbucks US ordering information (read ${String(retrievedAt).slice(0, 10)}) and reflects standard recipes. Drink edits are Estimated. Trial import, not published.`,
    lastUpdated: retrievedAt, description: "Trial import: Browse the Starbucks menu and compare official nutrition by size, with drink edits (milk, shots, syrups, toppings, foams) marked Estimated. Isolated staged preview; not published.",
    menuSizeSelector: { enabled: true, defaultValue: "Grande", allowedValues: ["Tall", "Grande", "Venti"] } },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(menuItems)).digest("hex"),
  sampledLocation: { kind: "national_menu", label: "starbucks.com US ordering menu (national)", locationUrl: cfg.app.storeUrl, menuUrl: cfg.app.storeUrl },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidence: evidencePath.replace(resolve(".") + "/", ""), menuRetrievedAt: retrievedAt,
  detailRetrieved: { earliest: retrieved.sort()[0], latest: retrieved.at(-1) },
  score: { ...score, items: menuItems.length, sizes: rows.length, seasonal: items.filter(i => i._seasonal).length, itemsWithEdits: editReport.items, ingredientRecords: ingredientRecords.length },
  edits: { ...editReport, milkSkipped: editReport.milkSkipped }, changes, unresolved, review, leftOut, checks: { builtIn, appErrors: errors } };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");
const cat = (c) => menuItems.filter(i => i.category === c).length;
const list = (xs) => xs.length ? xs.map(x => `- ${x}`) : ["- none"];
const md = [
  `# Starbucks trial import`, "",
  `Source: starbucks.com US ordering menu, read ${String(retrievedAt).slice(0, 10)} (product pages ${String(result.detailRetrieved.earliest).slice(0, 10)} to ${String(result.detailRetrieved.latest).slice(0, 10)}).`, "",
  `## Score`, "",
  `- ${menuItems.length} items in ${rows.length} sizes: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only. ${result.score.seasonal} are in Starbucks' seasonal section.`,
  ...order.map(c => `  - ${c}: ${cat(c)}`),
  `- Drink edits on ${editReport.items} drinks (${editReport.itemsWithMilk} with milk swaps), ${ingredientRecords.length} part records, all Estimated.`, "",
  `## Rules`, "", `- ${cfg.sourceRule}`, `- ${cfg.ids}`, `- ${cfg.categories.why}`, `- ${C.usColdBrewParts.why}`, "",
  `## Changes against the app now (${appNow.length} items)`, "",
  `### New (${changes.added.length})`, "", ...list(changes.added), "",
  `### Gone (${changes.removed.length})`, "", ...list(changes.removed), "",
  `### Renamed (${changes.renamed.length})`, "", ...list(changes.renamed), "",
  `### Moved section (${changes.moved.length})`, "", ...list(changes.moved), "",
  `### Nutrition or sizes changed (${changes.panels.length})`, "", ...list(changes.panels), "",
  `## US-derived parts read from the previous capture`, "", ...list(editReport.usDerivedFromPrevious), "",
  `## Needs review`, "", ...list(review), "",
  `## Sizes without a panel`, "", ...list(unresolved.map(u => `${u.name} ${u.size}: ${u.why}`)), "",
  `## Left out`, "", ...list(leftOut.map(x => `${x.name}: ${x.why}`)), "",
  `## Checks`, "", `- Built-in: ${builtIn.length ? builtIn.join("; ") : "all pass"}.`, `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Known gaps`, "", ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${menuItems.length} (${rows.length} sizes; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}); edits on ${editReport.items}, ${ingredientRecords.length} records`);
console.log(`vs app: +${changes.added.length} new, -${changes.removed.length} gone, ${changes.renamed.length} renamed, ${changes.panels.length} panel/size changes; review ${review.length}, unresolved ${unresolved.length}, left out ${leftOut.length}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
