// Raising Cane's reader for the trial import engine. Usage: node scripts/pipeline/trial/canes-import.mjs [--stage]
// Reads staging/canes/import.config.json + saved evidence (capture-canes.mjs). Writes staging/canes/trial/.
// With --stage it adds Raising Cane's to the dev-only staged preview. Publishes nothing.
//
// Sources:
//   L2 ordering site  order.raisingcanes.com for store #1 (Baton Rouge): the menu, sizes, combo contents and options,
//                     and live calories. Calories only; no other nutrients.
//   L1 PDF            "Allergen & Nutritional Information", August 2026, linked from raisingcanes.com/allergens: the full
//                     panel for every item and size. Where the two give calories within 10% and 50 cal, the live site's
//                     calories are kept with the PDF's other nutrients; a bigger gap is a conflict (config.conflictKeep).
//   brand menu        raisingcanes.com/menu: cross-check only.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, CORE, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, extraRule, scale, minus, sumPanels, bundleTotalErrors, portionErrors, scoreOf } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/canes");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const pdfEv = read("pdf"), menuEv = read("orderMenu"), pagesEv = read("orderProducts"), brandEv = read("brandMenu");
const SITE = cfg.sources.orderSite.url;
const key = (s) => norm(String(s).replace(/['’]/g, ""));

// ---- 0. Evidence lookups.
const pdfRows = new Map(pdfEv.rows.map(r => [key(r.name), r]));
const pdfUsed = new Set();
const fromPdf = (name) => {
  const r = pdfRows.get(key(name));
  if (!r) throw new Error(`PDF has no row "${name}"`);
  pdfUsed.add(r.name);
  return { row: r, n: Object.fromEntries(NUTRIENTS.map(k => [k, known(r.values[k]?.value) ? r.values[k].value : null])) };
};
const menuProducts = menuEv.categories.flatMap(c => c.products.map(p => ({ ...p, section: c.name })));
const pageOf = (name) => pagesEv.products.find(p => key(p.name) === key(name));
// "a - b Cal" / "a Cal" -> { low, high }
const parseCal = (s) => { const m = /^(\d+)(?:\s*-\s*(\d+))?\s*Cal/.exec(String(s ?? "").trim()); return m ? { low: Number(m[1]), high: Number(m[2] ?? m[1]) } : null; };
// spec: [product, option?, "low"|"high"?] -> calories printed on order.raisingcanes.com, or null.
function siteCalories(spec) {
  const [product, ...rest] = spec;
  const end = ["low", "high"].includes(rest.at(-1)) ? rest.pop() : "low";
  const option = rest[0];
  const page = pageOf(product);
  if (!option) {
    const c = parseCal(page?.calories) ?? parseCal(`${menuProducts.find(p => key(p.name) === key(product))?.basecalories ?? ""} Cal`);
    return c ? c[end] : null;
  }
  let groups = page?.groups ?? [];
  if (groups.some(g => g.sameOptionsAs)) groups = [...groups, ...pageOf(groups.find(g => g.sameOptionsAs).sameOptionsAs.split(" / ")[0]).groups];
  const o = groups.flatMap(g => g.options ?? []).find(o => key(o.name) === key(option));
  const c = parseCal(o?.calories);
  return c ? c[end] : null;
}

// ---- 1. Items and sizes. PDF panel; live calories where they agree within 10% and 50 cal.
const conflicts = [], adjusted = [], agreements = [], siteOnly = [];
function sizeNutrition(itemName, s, drink) {
  const site = s.site ? siteCalories(s.site) : null;
  const pdf = s.pdf ? fromPdf(s.pdf) : null;
  const n = pdf ? { ...pdf.n } : Object.fromEntries(NUTRIENTS.map(k => [k, null]));
  let from = pdf ? "PDF" : "ordering site";
  const where = `${itemName} (${s.label})`;
  if (pdf && known(site)) {
    const res = compareCalories(pdf.n.calories, site);
    if (res === "conflict") {
      conflicts.push({ item: where, pdf: pdf.n.calories, site, gap: round2(site - pdf.n.calories), kept: cfg.conflictKeep.keep, why: cfg.conflictKeep.why });
      if (cfg.conflictKeep.keep === "site") { n.calories = site; from = "ordering site calories + PDF nutrients (conflict)"; }
    } else if (site !== pdf.n.calories) { adjusted.push({ item: where, pdf: pdf.n.calories, site, result: res }); n.calories = site; from = "ordering site calories + PDF nutrients"; }
    else agreements.push(where);
  } else if (!pdf && known(site)) { n.calories = site; siteOnly.push({ item: where, site }); }
  // Engine rule: a zero-calorie drink has zero macros (and nothing else is assumed).
  if (drink && n.calories === 0) for (const k of ["protein", "carbs", "totalFat", "satFat", "transFat", "sugars", "fiber", "cholesterol"]) if (!known(n[k])) n[k] = 0;
  return { n, from, site, pdf: pdf?.n.calories ?? null, pdfRow: pdf?.row.name ?? null };
}
const items = [], byName = new Map();
for (const c of cfg.items) {
  const sizes = c.fountain ? cfg.fountainSizes.map(fs => ({ label: fs.label, pdf: `${c.fountain.pdf} - ${fs.pdfSuffix}`, site: [fs.site[0], c.fountain.site, fs.site[1]] })) : c.sizes;
  const item = { name: c.name, category: c.category, drink: Boolean(c.drink), cfg: c, variants: sizes.map(s => ({ label: s.label, ...sizeNutrition(c.name, s, c.drink) })) };
  item.defaultVariant = item.variants.find(v => v.label === "Regular") ?? item.variants[0];
  items.push(item); byName.set(key(c.name), item);
}
const pdfVariantName = (pdfName) => pdfName; // PDF row names are kept as is in the review

// ---- 2. Calculated records (Cane's publishes them only inside a combo row).
const derivedChecks = [], hiddenItems = [];
const partPanel = (name) => { const it = byName.get(key(name)); if (!it) throw new Error(`no item ${name}`); return it.defaultVariant.pdf !== null ? fromPdf(it.defaultVariant.pdfRow).n : it.defaultVariant.n; };
const comboLess = (combo, parts) => parts.reduce((acc, [name, q]) => minus(acc, scale(partPanel(name), q)), fromPdf(combo).n);
for (const d of cfg.derived) {
  const n = comboLess(d.from, d.minus);
  for (const ch of d.checkWith ?? []) { const alt = comboLess(ch.combo, ch.minus); derivedChecks.push({ name: d.name, from: d.from, calories: n.calories, check: ch.combo, checkCalories: alt.calories, result: compareCalories(n.calories, alt.calories),
    protein: [n.protein, alt.protein], carbs: [n.carbs, alt.carbs], totalFat: [n.totalFat, alt.totalFat] }); }
  const item = { name: d.name, category: "Combos", hidden: true, cfg: d, variants: [{ label: d.name, n, from: `calculated: PDF "${d.from}" less ${d.minus.map(([p, q]) => `${q} ${p}`).join(", ")}`, site: null, pdf: null }] };
  item.defaultVariant = item.variants[0];
  hiddenItems.push(item); byName.set(key(d.name), item);
}

// ---- 3. Ingredient edits (Chicken Sandwich): every part removable; Extra / add-ons only where Cane's prints the number.
const portion = { light: { published: 0, calculated: [], held: [] }, extra: { published: 0, held: [] } };
for (const it of items) {
  const r = it.cfg.recipe; if (!r) continue;
  const v = it.defaultVariant;
  const parts = r.parts.filter(p => !p.rest).map(p => ({ label: p.label, unit: scale(byName.get(key(p.item)).defaultVariant.n, p.quantity), from: `${p.quantity} x ${p.item} (${byName.get(key(p.item)).defaultVariant.from})`,
    extra: p.extra ? byName.get(key(p.extra)).defaultVariant.n : null, extraFrom: p.extra }));
  const rest = r.parts.find(p => p.rest);
  if (rest) parts.push({ label: rest.label, unit: parts.reduce((acc, p) => minus(acc, p.unit), v.n), from: `calculated: ${it.name} less ${parts.map(p => p.label).join(" and ")}`, calculated: true });
  for (const p of parts.filter(p => p.extra)) { // Extra = one more published serving on top of the regular one
    const rule = extraRule(p.unit.calories, p.unit.calories + p.extra.calories);
    if (rule === "published") portion.extra.published++; else portion.extra.held.push(`${it.name}: ${p.label}`);
    if (rule !== "published") p.extra = null;
  }
  it.edits = { parts, addOns: (r.addOns ?? []).map(a => ({ label: a.label, unit: byName.get(key(a.item)).defaultVariant.n, from: a.item })), note: r.note };
}
// Check: the parts add up to the item (the calculated part makes this exact; it must not be negative).
const includedOver = [];
for (const it of items.filter(i => i.edits)) for (const p of it.edits.parts) if (NUTRIENTS.some(k => known(p.unit[k]) && p.unit[k] < 0)) includedOver.push(`${it.name}: ${p.label} comes out negative`);

// ---- 4. Combos and Tailgates as bundles.
const bundles = [], bundleChecks = [], bundleNotes = [];
const defaultDrink = cfg.combos.defaultDrink;
for (const b of cfg.combos.list) {
  const slots = [];
  for (const s of b.slots) {
    if (s.item) { const it = byName.get(key(s.item)); slots.push({ label: s.label, kind: "fixed", quantity: s.quantity ?? 1, options: [{ item: it, variants: [it.defaultVariant] }], def: { item: it, variant: it.defaultVariant } }); continue; }
    if (s.choice) { const opts = s.choice.map(n => byName.get(key(n))); const d = byName.get(key(s.default));
      slots.push({ label: s.label, kind: "choice", quantity: 1, options: opts.map(it => ({ item: it, variants: [it.defaultVariant] })), def: { item: d, variant: d.defaultVariant } }); continue; }
    if (s.addon) { slots.push({ label: s.label, kind: "addon", options: s.addon.map(n => { const it = byName.get(key(n)); return { item: it, variants: [it.defaultVariant] }; }), def: null }); continue; }
    if (s.drinks) {
      const opts = cfg.combos[s.drinks].map(n => byName.get(key(n))).map(it => ({ item: it, variants: it.variants.length === 1 ? it.variants : it.variants.filter(v => s.sizes.includes(v.label)) })).filter(o => o.variants.length);
      const d = opts.find(o => key(o.item.name) === key(defaultDrink));
      slots.push({ label: s.label, kind: "choice", quantity: 1, options: opts, def: { item: d.item, variant: d.variants[0] }, drink: true });
    }
  }
  const counted = slots.filter(s => s.def);
  const total = sumPanels(counted.map(s => scale(s.def.variant.n, s.quantity)));
  const food = sumPanels(counted.filter(s => !s.drink).map(s => scale(s.def.variant.n, s.quantity)));
  const site = b.pdf ? siteCalories([b.site]) : null; // the low end of the site's range: the combo with a 0-cal drink
  const pdf = b.pdf ? fromPdf(b.pdf).n.calories : null;
  bundleChecks.push({ name: b.name, food: food.calories, pdf, site, vsPdf: pdf === null ? "—" : compareCalories(pdf, food.calories), vsSite: site === null ? "—" : compareCalories(site, food.calories) });
  if (b.note) bundleNotes.push(`${b.name}: ${b.note}`);
  bundles.push({ name: b.name, category: b.category, slots, total, food });
}

// ---- 5. PDF rows not used, brand-menu cross-check.
const pdfOnly = pdfEv.rows.filter(r => !pdfUsed.has(r.name)).map(r => ({ name: r.name, section: r.section, calories: r.values.calories?.value ?? null,
  why: cfg.pdf.notOnStoreMenu[r.name] ?? (cfg.pdf.notCompared.some(p => new RegExp(p, "i").test(r.name)) ? "a garnish, not sold" : "not sold at the sampled store (not on its order.raisingcanes.com menu)") }));
const brandChecks = [];
for (const sec of brandEv.sections) for (const x of sec.items) {
  const m = cfg.brandMenu.match[x.name]; if (!m) continue;
  const printed = parseCal(String(x.calories).replace(/ per .*$/, " Cal").replace(/Cal Cal/, "Cal"));
  if (!printed) continue;
  let ours, what;
  if (m[0] === "combo") { const b = bundles.find(b => b.name === m[1]); ours = b.food.calories; what = `${m[1]} without a drink`; }
  else { const it = byName.get(key(m[0])); const v = m[1] ? it.variants.find(v => v.label === m[1]) : it.defaultVariant; ours = v.n.calories; what = `${it.name}${m[1] ? ` (${m[1]})` : ""}`; }
  brandChecks.push({ brand: x.name, printed: printed.low, ours, what, result: compareCalories(printed.low, ours) });
}

// ---- 6. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: cfg.app.storeUrl, ...extra }, nutrition, image } });
const nsOf = (v) => ({ method: /calculated/.test(v.from) ? "calculated" : "published", url: v.pdf !== null ? pdfEv.url : SITE, linkedFrom: v.pdf !== null ? pdfEv.linkedFrom : cfg.sources.orderSite.linkedFrom,
  retrievedAt: pdfEv.retrievedAt, provider: v.from, panel: v.pdfRow ? `PDF row "${v.pdfRow}"` : v.from, matchedBy: "config name map" });
const idOf = new Map();
for (const it of [...items, ...hiddenItems]) idOf.set(it, `${cfg.id}-${slug(it.name)}`);
const vidOf = (it, v) => it.variants.length > 1 ? `${idOf.get(it)}-${slug(v.label)}` : null;
const menuItems = [], ingredientRecords = [], entries = [], editRules = {}, expected = new Map(), resultItems = [];
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
let lightSent = 0, extraSent = 0, editItems = 0;
function ingredient(itemId, tab, p, isDefault) {
  const id = `${itemId}--${slug(p.label)}${isDefault ? "" : "-add-on"}`;
  const byCount = isDefault ? { 0: D(scale(p.unit, -1)), ...(p.extra ? { 2: D(p.extra) } : {}) } : { 1: D(p.unit) };
  if (byCount[2]) extraSent++;
  ingredientRecords.push({ id, name: p.label, categories: [tab], nutrition: D(p.unit), maxQuantity: byCount[2] ? 2 : 1, defaultOrder: ingredientRecords.length, nutritionDeltaByCount: byCount,
    source: { trial: { level: p.calculated ? "L1 calculated" : "L1", calories: `${p.from}: ${round2(p.unit.calories)} cal`, ...(p.extra ? { extra: `one more ${p.extraFrom} (${p.extra.calories} cal, sold as "Extra Canes Sauce" on order.raisingcanes.com)` } : {}) } } });
  expected.set(id, { light: null, extra: p.extra ? p.extra.calories : null });
  entries.push({ id, kind: "ingredient", keys: [`${itemId}/ingredient:${slug(p.label)}`] });
  return id;
}
for (const it of [...items, ...hiddenItems]) {
  const itemId = idOf.get(it), first = it.defaultVariant, position = order.indexOf(it.category);
  const record = { id: itemId, name: it.name, image: "/logo.svg", category: it.category, categories: [it.category], servingType: "single",
    navigationCategories: [{ label: it.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuItems.length, source: source([it.name], it.hidden ? { trialKind: "bundle-only part" } : {}, nsOf(first)) };
  if (it.hidden) record.sourceOnly = true;
  entries.push({ id: itemId, kind: "item", keys: [`src:${slug(it.name)}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  if (it.variants.length > 1) {
    record.variants = it.variants.map(v => { const vid = vidOf(it, v); entries.push({ id: vid, kind: "variant", keys: [`${itemId}/variant:${norm(v.label)}`] });
      return { id: vid, label: v.label, image: "/logo.svg", categories: [it.category], nutrition: panel(v.n), source: source([`${it.name} ${v.label}`], {}, nsOf(v)) }; });
    record.defaultVariantId = vidOf(it, first);
  }
  if (cfg.app.ingredientEdits && it.edits) {
    editItems++;
    const tabs = [], defaults = [];
    const tops = it.edits.parts.map(p => { const id = ingredient(itemId, "Ingredients", p, true); defaults.push(id); return id; });
    tabs.push({ name: "Ingredients", id: `${cfg.id}-edits-ingredients`, ingredients: tops, allowNone: true }); editRules[`${cfg.id}-edits-ingredients`] = { maxQuantity: 30, allowNone: true };
    const adds = it.edits.addOns.map(a => ingredient(itemId, "Add-ons", a, false));
    if (adds.length) { tabs.push({ name: "Add-ons", id: `${cfg.id}-edits-add-ons`, ingredients: adds, allowNone: true }); editRules[`${cfg.id}-edits-add-ons`] = { maxQuantity: 30, allowNone: true }; }
    record.customization = { ingredientCategories: tabs }; record.ingredients = defaults;
  }
  menuItems.push(record);
  resultItems.push({ name: it.name, category: it.category, hidden: Boolean(it.hidden),
    variants: it.variants.map(v => ({ label: it.variants.length > 1 ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from, pdfRow: v.pdfRow ?? undefined, pdfCalories: v.pdf, siteCalories: v.site,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: k === "calories" && /ordering site/.test(v.from) ? "L2" : "L1", method: /calculated/.test(v.from) ? "calculated" : "published", source: v.from }])) })),
    edits: it.edits ? { ingredients: it.edits.parts.map(p => `${p.label}${p.extra ? ": None/Regular/Extra" : ": None/Regular"}${p.calculated ? " (calculated)" : ""}`), addOns: it.edits.addOns.map(a => a.label) } : undefined });
}
const bundleTotals = [];
for (const b of bundles) {
  const itemId = `${cfg.id}-${slug(b.name)}`, position = order.indexOf(b.category);
  const slots = b.slots.map((s, i) => {
    const options = s.options.map(o => { const vids = o.variants.map(v => vidOf(o.item, v)).filter(Boolean);
      if (s.def && o.item === s.def.item && vids.length > 1) { const d = vidOf(o.item, s.def.variant); vids.sort((x, y) => (y === d) - (x === d)); }
      return { itemId: idOf.get(o.item), ...(vids.length > 1 ? { variantIds: vids } : vids.length === 1 ? { variantId: vids[0] } : {}) }; });
    if (s.kind === "addon") return { id: `s${i + 1}`, label: s.label, kind: "addon", options };
    if (s.kind === "fixed") return { id: `s${i + 1}`, label: s.label, kind: "fixed", quantity: s.quantity, options };
    return { id: `s${i + 1}`, label: s.label, kind: "choice", options, defaultItemIds: [idOf.get(s.def.item)] };
  });
  bundleTotals.push({ name: b.name, calories: b.total.calories, food: b.food.calories, picks: b.slots.filter(s => s.def).map(s => `${s.quantity > 1 ? `${s.quantity} x ` : ""}${s.def.item.name}${s.def.item.variants.length > 1 ? ` ${s.def.variant.label}` : ""} ${s.def.variant.n.calories}`) });
  menuItems.push({ id: itemId, name: b.name, image: "/logo.svg", category: b.category, categories: [b.category], servingType: "single", portionScope: b.category === "Tailgates" ? "shareable" : "individual",
    navigationCategories: [{ label: b.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(b.total), defaultOrder: menuItems.length, bundle: { slots },
    source: source([b.name], { trialKind: "bundle" }, { method: "calculated", url: pdfEv.url, linkedFrom: pdfEv.linkedFrom, retrievedAt: pdfEv.retrievedAt, panel: "sum of default contents", matchedBy: "bundle slots" }) });
  entries.push({ id: itemId, kind: "item", keys: [`src:${slug(b.name)}`, `name:${norm(b.category)}/${norm(b.name)}`] });
  resultItems.push({ name: b.name, category: b.category, bundle: true, total: { calories: b.total.calories, rounded: label.calories(b.total.calories), method: "calculated: sum of default picks" },
    slots: b.slots.map(s => ({ label: s.label, kind: s.kind, quantity: s.quantity, options: s.options.map(o => o.item.name + (o.item.variants.length > 1 ? ` (${o.variants.map(v => v.label).join("/")})` : "")), default: s.def ? s.def.item.name : "none (add-on, starts empty)" })) });
}

// ---- 7. Built-in checks every run.
const builtIn = [...bundleTotalErrors(menuItems), ...portionErrors(ingredientRecords, g => expected.get(g.id) ?? null)];
if (menuItems.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");

// ---- 8. Known gaps.
const gaps = [];
for (const c of conflicts) gaps.push({ name: c.item, reasons: [`conflict: ordering site ${c.site} cal vs PDF ${c.pdf} cal; kept the ${c.kept === "pdf" ? "PDF" : "ordering site"}`], level: 2 });
for (const h of hiddenItems) gaps.push({ name: h.name, reasons: [`calculated, not published: ${h.cfg.why}`], level: 1 });
for (const it of items.filter(i => i.edits)) for (const p of it.edits.parts.filter(p => p.calculated)) gaps.push({ name: `${it.name}: ${p.label}`, reasons: [`calculated: ${it.edits.note}`], level: 1 });
gaps.push({ name: "Easy (half) portions", reasons: ["Cane's publishes no Light or Easy portion for anything: none offered"], level: 3 });
gaps.push({ name: "Combo removals", reasons: [cfg.combos.removalNote], level: 3 });
gaps.push({ name: "Tailgates", reasons: [cfg.combos.tailgateNote], level: 2 });
for (const n of bundleNotes) gaps.push({ name: n.split(":")[0], reasons: [n.slice(n.indexOf(":") + 2)], level: 2 });
for (const s of siteOnly) gaps.push({ name: s.item, reasons: [`not in the PDF: ${s.site} cal from the ordering site`], level: 2 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `${cfg.name} nutrition PDF (August 2026) and online ordering menu (order.raisingcanes.com, one store). Trial import, not published.`,
    lastUpdated: pdfEv.retrievedAt, description: "Trial import: nutrition, sizes, ingredient edits, combos and Tailgates. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: cfg.app.storeUrl, menuUrl: menuEv.url },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 9. Result + review.
const shown = resultItems.filter(i => !i.hidden && !i.bundle);
const variantRows = shown.flatMap(i => i.variants);
const score = scoreOf(variantRows);
const comboCount = bundles.filter(b => b.category === "Combos").length, tailgateCount = bundles.filter(b => b.category === "Tailgates").length;
const ingredientNames = [...new Set([...ingredientRecords.map(g => g.name.replace(/\s*\(\d+\)$/, "")), ...bundles.flatMap(b => b.slots.filter(s => !s.drink).flatMap(s => s.options.map(o => o.item.name)))])].sort();
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: { pdf: pdfEv.retrievedAt, orderSite: menuEv.retrievedAt, brandMenu: brandEv.retrievedAt }, sampledStore: menuEv.store,
  sources: [
    { id: "canes-order-site", level: "L2", what: "order.raisingcanes.com store menu and product pages: menu, sizes, combo contents, options, calories", url: menuEv.pageUrl },
    { id: "canes-pdf-2026-08", level: "L1", what: pdfEv.title, url: pdfEv.url },
    { id: "canes-brand-menu", level: "cross-check", what: "raisingcanes.com/menu", url: brandEv.url } ],
  score: { ...score, items: shown.length, sizes: variantRows.length, combos: comboCount, tailgates: tailgateCount, bundles: bundles.length, hiddenCalculatedParts: hiddenItems.length, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems },
  checks: { siteVsPdf: { agree: agreements.length, siteKept: adjusted.length, conflict: conflicts.length, siteOnly: siteOnly.length }, derived: derivedChecks, bundleVsSource: bundleChecks, brandMenu: brandChecks,
    light: portion.light, extra: portion.extra, includedOver, builtIn, appErrors: errors },
  conflicts, siteKept: adjusted, siteOnly, pdfOnly, bundleTotals, ingredientNames, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const dash = (v) => known(v) ? v : "–";
const pct = (a, b) => `${Math.round(Math.abs(a - b) / Math.max(a, b) * 100)}%`;
const md = [
  `# Raising Cane's trial import`, "",
  `Menu, sizes and combo contents from order.raisingcanes.com for ${menuEv.store.name} (${menuEv.store.streetaddress}, ${menuEv.store.city}, ${menuEv.store.state}), pickup, read ${menuEv.retrievedAt.slice(0, 10)} in a real browser (the site answers scripted clients with 403). Full panels from Cane's "Allergen & Nutritional Information" PDF (August 2026, linked from raisingcanes.com/allergens). raisingcanes.com/menu is a cross-check.`, "",
  `## Score`, "",
  `- ${shown.length} menu items (${variantRows.length} sizes/versions): ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  `- ${comboCount} combos and ${tailgateCount} Tailgates as bundles; ${hiddenItems.length} calculated bundle-only parts (${hiddenItems.map(h => `${h.name} ${round2(h.defaultVariant.n.calories)} cal`).join(", ")}).`,
  `- Ingredient edits on ${editItems} item (${ingredientRecords.length} ingredient records), ${lightSent} Easy portions, ${extraSent} Extra portions.`, "",
  `## Checks`, "",
  `- Ordering site vs PDF calories: ${agreements.length} sizes equal, ${adjusted.length} differ within 10% and 50 cal (site kept), ${conflicts.length} conflicts (below), ${siteOnly.length} on the site only.`,
  `- Combo food total (no drink) vs Cane's: ${bundleChecks.filter(c => c.pdf !== null).map(c => `${c.name} ${c.food} vs PDF ${c.pdf} (${c.vsPdf}) and site ${dash(c.site)} (${c.vsSite})`).join("; ")}.`,
  `- Calculated parts agree across combos: ${derivedChecks.map(c => `${c.name} from ${c.from} ${c.calories} vs from ${c.check} ${c.checkCalories} (${c.result}; protein ${c.protein.join("/")}, carbs ${c.carbs.join("/")}, fat ${c.totalFat.join("/")})`).join("; ")}.`,
  `- Easy ~ half of Regular: none published, none offered. Extra >= Regular: ${portion.extra.published} as published (Cane's Sauce: one more 190-cal sauce), ${portion.extra.held.length} held.`,
  `- Easy/Extra in the app = Cane's numbers: ${builtIn.some(b => /Light|Extra/.test(b)) ? "FAIL" : "all " + ingredientRecords.filter(g => g.nutritionDeltaByCount[0.5] || g.nutritionDeltaByCount[2]).length}.`,
  `- Bundle card total = picker total: ${builtIn.some(b => b.includes("picker")) ? "FAIL" : "all " + bundles.length}. Bundles resolve: ${errors.some(e => /combo|slot|option|variant/.test(e)) ? "FAIL" : "all"}.`,
  `- Parts fit inside the Chicken Sandwich: ${includedOver.length ? includedOver.join("; ") : "yes"}.`,
  `- No ice options: ${builtIn.some(b => /ice/.test(b)) ? "FAIL" : "none emitted"}.`,
  `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Conflicts (over 10% or 50 cal)`, "",
  ...(conflicts.length ? conflicts.map(c => `- **${c.item}**: ordering site ${c.site} vs PDF ${c.pdf} (${c.gap > 0 ? "+" : ""}${c.gap}, ${pct(c.site, c.pdf)}). Kept: ${c.kept === "pdf" ? "PDF" : "ordering site"}.`) : ["None."]),
  ...(conflicts.length ? ["", `Why the PDF: ${cfg.conflictKeep.why}.`] : []), "",
  `## Smaller differences (ordering site kept, PDF nutrients)`, "",
  ...(adjusted.length ? adjusted.map(a => `- ${a.item}: site ${a.site}, PDF ${a.pdf}`) : ["None."]), "",
  `## raisingcanes.com/menu cross-check`, "",
  ...brandChecks.map(b => `- ${b.brand}: menu page ${b.printed}, kept ${b.ours} (${b.what})${b.result === "match" ? "" : ` — ${b.result}`}`), "",
  `## Decisions`, "",
  `- Combos and Tailgates are bundles. Combo drinks: Regular or Large for the Box, 3 Finger and Sandwich Combos (22 oz is Regular), Large only for the Caniac (32 oz), Kids sizes for the Kids Combo. Default drink: ${cfg.combos.defaultDrink} (${cfg.combos.defaultDrinkNote})`,
  ...hiddenItems.map(h => `- ${h.name}: ${h.cfg.why}`),
  ...bundleNotes.map(n => `- ${n}`),
  `- ${cfg.combos.removalNote}`,
  `- ${cfg.combos.tailgateNote}`,
  `- Chicken Sandwich edits: ${ingredientRecords.filter(g => g.id.startsWith(`${cfg.id}-chicken-sandwich--`)).map(g => g.name).join(", ")}. ${items.find(i => i.edits)?.edits.note}`,
  `- Drinks: ${cfg.sizeNote} The half-and-half lemonades are two items (sweet and unsweet tea halves), as the PDF lists them; the site sells one "Half Tea / Half Lemonade" whose printed range runs from the unsweet to the sweet version.`,
  `- Bottled Water is not in the PDF: 0 cal from the site; a zero-calorie drink, so zero macros; sodium unknown, left blank.`, "",
  `## Combos and Tailgates (default picks)`, "",
  ...bundleTotals.map(b => `- **${b.name}**: ${dash(b.calories)} cal (shown ${label.calories(b.calories)}) = ${b.picks.join(" + ")}`), "",
  `## Left out`, "",
  ...pdfOnly.map(p => `- ${p.name} (PDF ${dash(p.calories)} cal): ${p.why}`),
  `- Christmas plush toys and the hidden Fundraiser product: not food.`,
  `- Ice: Cane's drinks are listed excluding ice; no ice options exist or are emitted.`, "",
  `## Known gaps`, "",
  ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  `## Ingredient and part names (for food icons)`, "", ingredientNames.join(", ") + ".", "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${shown.length} (${variantRows.length} sizes; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); combos ${comboCount}; tailgates ${tailgateCount}; hidden ${hiddenItems.length}`);
console.log(`site vs pdf: equal ${agreements.length}, site kept ${adjusted.length}, conflict ${conflicts.length}, site only ${siteOnly.length}; pdf rows left out ${pdfOnly.length}`);
console.log(`combos: ${bundleChecks.map(c => `${c.name} ${c.food}/${dash(c.pdf)}/${dash(c.site)}`).join("; ")}`);
console.log(`extra ${portion.extra.published}/${portion.extra.held.length}; edits on ${editItems} items, ${ingredientRecords.length} records; built-in ${builtIn.length ? builtIn.join("; ") : "OK"}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
