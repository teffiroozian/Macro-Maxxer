// Dave's Hot Chicken reader for the trial import engine. Usage: node scripts/pipeline/trial/daves-import.mjs [--stage]
// Reads staging/daves-hot-chicken/import.config.json + saved evidence (capture-daves.mjs). Writes staging/daves-hot-chicken/trial/.
// With --stage it adds Dave's to the dev-only staged preview. Publishes nothing.
//
// Sources:
//   L1 guide   Dave's Hot Chicken Nutrition Information PDF (Revised 3/16/26): full panels in two heat tiers
//              (Not Hot & Lite Mild; Mild-Reaper) for combos, single sliders and tenders, bites, Hot Mozz, sides, sauces.
//   L1 drinks  Dave's drinks sheet (Revised 3/12/26) from the same site: shakes, shake toppings, fountain cups, frozen drinks.
//   L2 site    daveshotchicken.com ordering site (Olo menu 129981, store #1001 Hollywood): products, heat picks per piece,
//              side swaps and add-ons. Its calories are a cross-check only (config.sourceRule).
//
// Shape: every chicken, cauli and mozz product carries the site's 7 heat levels as versions, each with its tier's panel.
// Combos are bundles: one heat pick per piece (pieces sized from the guide's own combo rows), a side, and add-ons.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, scale, sumPanels, scoreOf, blank, cellNumber } from "./import-core.mjs";
import { packagedDrink } from "./packaged-drinks.mjs";

const dir = resolve("data/restaurants/staging/daves-hot-chicken");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const pdfEv = read("pdf"), drinkEv = read("drinks"), siteEv = read("site");
const SITE = cfg.sources.site.url, PDF = cfg.sources.pdf.url, DRINKS = cfg.sources.drinks.url;
const clean = (s) => String(s ?? "").replace(/[®™]/g, "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();

// ---- 0. Evidence lookups.
const rows = new Map(pdfEv.rows.map(r => [r.name, r]));
const drinkRows = new Map(drinkEv.rows.map(r => [r.name, r]));
const used = new Set(), usedDrinks = new Set();
const fromPdf = (k) => {
  const r = rows.get(k);
  if (!r) throw new Error(`guide has no row "${k}"`);
  used.add(k);
  return Object.fromEntries(NUTRIENTS.map(x => [x, cellNumber(r.values[x])]));
};
const fromDrinks = (k) => {
  const r = drinkRows.get(k);
  if (!r) throw new Error(`drinks sheet has no row "${k}"`);
  usedDrinks.add(k);
  return Object.fromEntries(NUTRIENTS.map(x => [x, cellNumber(r.values[x])]));
};
const sub = (a, b) => Object.fromEntries(NUTRIENTS.map(x => [x, known(a[x]) && known(b[x]) ? Math.max(0, round2(a[x] - b[x])) : null]));
const siteProducts = Object.values(siteEv.details);
const siteItem = (name) => siteProducts.find(p => clean(p.name) === clean(name));
const siteRange = (name) => { const p = siteEv.menu.categories.flatMap(c => c.products).find(x => clean(x.name) === clean(name)); return p ? [p.nutrition?.calories?.base ?? null, p.nutrition?.calories?.max ?? null] : [null, null]; };

const records = [];
const byName = new Map();
const add = (r) => { if (byName.has(r.name)) throw new Error(`duplicate item ${r.name}`); r.id = `${cfg.id}-${slug(r.name)}`; records.push(r); byName.set(r.name, r); return r; };
const caloriesOnly = [], estimated = [], calculated = [], siteChecks = [];
const LEVELS = cfg.heat.levels, LOW = new Set(cfg.heat.low);
const tierOf = (level) => (LOW.has(level) ? 0 : 1);
const fries = () => fromPdf(cfg.fries);

// ---- 1a. Heat units: one record per product, the 7 heat levels as versions.
const unit = {};
for (const [key, u] of Object.entries(cfg.units)) {
  let tiers, how, method = "published";
  if (u.rows) { tiers = u.rows.map(fromPdf); how = (t) => `guide row "${u.rows[t]}"`; }
  else if (u.half) { tiers = u.half.map(k => scale(sub(fromPdf(k), fries()), 0.5)); how = (t) => `calculated: (guide "${u.half[t]}" - "${cfg.fries}") / 2`; method = "calculated"; }
  else if (u.minusFries) { tiers = u.minusFries.map(k => sub(fromPdf(k), fries())); how = (t) => `calculated: guide "${u.minusFries[t]}" - "${cfg.fries}"`; method = "calculated"; }
  const r = add({ name: u.name, category: u.hidden ? "Dave's Meals" : u.category, hidden: !!u.hidden, heat: true, site: u.site,
    variants: LEVELS.map(level => ({ label: level, n: { ...tiers[tierOf(level)] }, from: how(tierOf(level)), method, row: u.rows?.[tierOf(level)] })) });
  if (method === "calculated") calculated.push({ name: u.name, calories: `${round2(tiers[0].calories)} / ${round2(tiers[1].calories)}`, how: `${u.why} (${how(0)})` });
  unit[key] = r;
}

// ---- 1b. Sides, sauces, single rows.
for (const s of cfg.singles) {
  if (s.versions) {
    add({ name: s.name, category: s.category, note: s.note, variants: s.versions.map(([lbl, row, site]) => ({ label: lbl, n: fromPdf(row), from: `guide row "${row}"`, method: "published", row, site })) });
    continue;
  }
  let v;
  if (s.row) v = { n: fromPdf(s.row), from: `guide row "${s.row}"`, method: "published", row: s.row };
  else if (s.times) { const [row, k] = s.times; v = { n: scale(fromPdf(row), k), from: `calculated: guide row "${row}" x ${k}`, method: "calculated" }; calculated.push({ name: s.name, calories: round2(v.n.calories), how: s.why }); }
  else if (s.siteOnly) { const n = blank(); n.calories = siteRange(s.site)[0]; v = { n, from: `ordering site "${s.site}" (calories only)`, method: "published", level: "L2" }; caloriesOnly.push({ name: s.name, calories: n.calories, note: s.why }); }
  add({ name: s.name, category: s.category, site: s.site, extra: s.extra, variants: [{ label: s.name, ...v }] });
}

// ---- 1c. Drinks sheet: fountain cups (flavor versions), shakes, top-loaded shakes, frozen drinks, water.
const D = cfg.drinks, dv = (row, extra = {}) => ({ n: fromDrinks(row), from: `drinks sheet row "${row}"`, method: "published", row, url: DRINKS, ...extra });
for (const [name, size] of D.fountain.sizes)
  add({ name, category: "Drinks", site: name, defaultLabel: D.fountain.default, variants: D.fountain.flavors.map(f => ({ label: f, ...dv(`${f}, ${size}`) })) });
for (const [name, flavor] of D.shakes)
  add({ name, category: "Shakes & Frozen Drinks", site: name, variants: ["Small", "Regular", "Large"].map(sz => ({ label: sz, ...dv(`Milkshake, ${flavor} (${sz})`) })) });
for (const [top, inc] of D.topLoaded.toppings) for (const sz of ["Small", "Regular", "Large"]) {
  const incRow = `Milkshake Inclusion, ${inc} for ${sz === "Large" ? "Large" : "Small/Reg"} Shakes`;
  const name = `${sz} ${top} Top Loaded Shake`;
  add({ name, category: "Shakes & Frozen Drinks", site: name, variants: D.topLoaded.flavors.map(f => {
    const shakeRow = `Milkshake, ${f} (${sz})`;
    return { label: f, n: sumPanels([fromDrinks(shakeRow), fromDrinks(incRow)]), from: `calculated: drinks sheet "${shakeRow}" + "${incRow}"`, method: "calculated", url: DRINKS };
  }) });
  calculated.push({ name, calories: label.calories(byName.get(name).variants[0].n.calories), how: `${D.topLoaded.why} (${incRow})` });
}
for (const [name, row, est] of D.frozen) {
  const v = dv(row, est ? { estimated: true, note: `Estimated: ${est}.` } : {});
  add({ name, category: "Shakes & Frozen Drinks", site: name, variants: [{ label: name, ...v }] });
  if (est) estimated.push({ name, calories: v.n.calories, note: est });
}
{ const n = Object.fromEntries(NUTRIENTS.map(k => [k, 0]));
  add({ name: D.water, category: "Drinks", site: D.water, variants: [{ label: D.water, n, from: "plain bottled water: 0 for every nutrient", method: "published", url: SITE }] }); }

// ---- 1d. Bottled drinks: the maker's label for the 20 oz bottle.
for (const b of cfg.bottles) {
  const d = packagedDrink(b.label, b.container);
  add({ name: b.name, category: "Drinks", site: b.site, variants: [{ label: b.name, n: d.n, from: d.from, method: d.method, url: d.url }] });
  if (d.method === "calculated") calculated.push({ name: b.name, calories: d.n.calories, how: d.from });
}

// ---- 1e. Site cross-check for every visible record the site lists, by heat tier.
for (const r of records.filter(r => !r.hidden)) {
  if (r.defaultLabel) { // a fountain cup: the site prints one range for every flavor
    const [lo, hi] = siteRange(r.site), cals = r.variants.map(v => label.calories(v.n.calories)), ours = [Math.min(...cals), Math.max(...cals)];
    if (known(lo)) siteChecks.push({ item: `${r.name} (all flavors)`, site: `${lo}-${hi ?? lo}`, ours: ours.join("-"), result: lo === ours[0] && (hi ?? lo) === ours[1] ? "match" : "conflict" });
    continue;
  }
  for (const v of r.heat ? [r.variants[0], r.variants.at(-1)] : r.variants) {
    const siteName = v.site ?? r.site;
    if (!siteName || v.level === "L2") continue;
    const [lo, hi] = siteRange(siteName);
    const site = r.heat ? (v === r.variants[0] ? lo : hi ?? lo) : lo;
    if (!known(site)) continue;
    siteChecks.push({ item: `${r.name}${r.heat || r.variants.length > 1 ? ` (${v.label})` : ""}`, site, ours: label.calories(v.n.calories), result: compareCalories(site, label.calories(v.n.calories)) });
  }
}

// ---- 2. Bundles.
const heatDefault = cfg.heat.default;
const sideOptions = cfg.sides.options.map(n => byName.get(n));
const dipperOptions = cfg.dippers.map(n => byName.get(n));
const cheese = byName.get("Sliced Cheese");
const bundles = [];
for (const b of cfg.bundles) {
  const slots = [];
  const heatSlot = (lbl, u, kind = "choice", quantity, def = heatDefault) => ({ label: `${lbl} heat`, kind, quantity, unit: u, options: [{ record: u, variants: LEVELS }], defaults: [{ record: u, variant: def }] });
  for (const [lbl, key] of b.pieces ?? []) slots.push(heatSlot(lbl, unit[key]));
  if (b.halves) { const [key, q] = b.halves; slots.push(heatSlot("First half", unit[key], "group", q), heatSlot("Second half", unit[key], "group", q)); }
  if (b.fixedHeat) { const [key, parts] = b.fixedHeat; for (const [lvl, q] of parts) slots.push({ label: `${q} ${lvl}`, kind: "fixed", quantity: q, options: [{ record: unit[key], variants: [lvl] }], defaults: [{ record: unit[key], variant: lvl }] }); }
  for (const [lbl, name, q] of b.fixed ?? []) slots.push({ label: lbl, kind: "fixed", quantity: q, options: [{ record: byName.get(name), variants: [] }], defaults: [{ record: byName.get(name) }] });
  if (b.side) slots.push({ label: cfg.sides.label, kind: "choice", options: sideOptions.map(r => ({ record: r, variants: [] })), defaults: [{ record: byName.get(cfg.sides.default) }] });
  if (b.cheese) slots.push({ label: "Add Cheese", kind: "addon", quantity: b.cheese, options: [{ record: cheese, variants: [] }] });
  if (b.drinks) { const [name, q] = b.drinks, r = byName.get(name); slots.push({ label: "Drinks", kind: "group", quantity: q, options: [{ record: r, variants: r.variants.map(v => v.label) }], defaults: [{ record: r, variant: r.defaultLabel }] }); }
  if (b.dippers) slots.push({ label: "Extra Dipper Sauces", kind: "addon", options: dipperOptions.map(r => ({ record: r, variants: [] })) });
  const site = siteItem(b.site);
  if (!site) throw new Error(`site has no product "${b.site}"`);
  bundles.push({ ...b, slots, siteItem: site });
  if (b.estimated) estimated.push({ name: b.name, calories: null, note: b.estimated });
}

// ---- 3. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE, ...extra }, nutrition, image } });
const nsOf = (v) => ({ method: v.method, url: v.level === "L2" ? SITE : v.url ?? PDF, linkedFrom: v.url === DRINKS ? cfg.sources.drinks.linkedFrom : v.level === "L2" || v.url ? undefined : cfg.sources.pdf.linkedFrom,
  retrievedAt: v.level === "L2" ? siteEv.retrievedAt : cfg.sources.pdf.retrievedAt, provider: v.from, panel: v.row ? `guide row "${v.row}"` : v.from, matchedBy: "config name map" });
const menuRecords = [], entries = [], resultItems = [];
const vid = (r, lbl) => `${r.id}-${slug(lbl)}`;
const hasVersions = (r) => r.variants.length > 1;
for (const r of records) {
  const position = order.indexOf(r.category);
  const first = r.heat ? r.variants.find(v => v.label === heatDefault) : r.defaultLabel ? r.variants.find(v => v.label === r.defaultLabel) : r.variants[0];
  const rec = { id: r.id, name: r.name, image: "/logo.svg", category: r.category, categories: [r.category], servingType: "single",
    navigationCategories: [{ label: r.category, order: position, itemOrder: menuRecords.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuRecords.length, source: source([r.name], {}, nsOf(first)) };
  if (r.hidden) rec.sourceOnly = true;
  if (!hasVersions(r) && first.estimated) Object.assign(rec, { nutritionEstimated: true, estimateNote: first.note });
  if (hasVersions(r)) {
    rec.variants = r.variants.map(v => { entries.push({ id: vid(r, v.label), kind: "variant", keys: [`${r.id}/variant:${norm(v.label)}`] });
      return { id: vid(r, v.label), label: v.label, image: "/logo.svg", categories: [r.category], nutrition: panel(v.n), ...(v.estimated ? { nutritionEstimated: true, estimateNote: v.note } : {}), source: source([`${r.name} ${v.label}`], {}, nsOf(v)) }; });
    rec.defaultVariantId = vid(r, first.label);
  }
  entries.push({ id: r.id, kind: "item", keys: [`src:${slug(r.name)}`, `name:${norm(r.category)}/${norm(r.name)}`] });
  menuRecords.push(rec);
  resultItems.push({ name: r.name, category: r.category, hidden: r.hidden || undefined, note: r.note,
    variants: r.variants.map(v => ({ label: hasVersions(r) ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: v.level ?? "L1", method: v.method, source: v.from }])) })) });
}
const panelOf = (record, variant) => (variant ? record.variants.find(v => v.label === variant) : record.variants[0]).n;
const optOf = (o) => !hasVersions(o.record) ? { itemId: o.record.id } : o.variants.length === 1 ? { itemId: o.record.id, variantId: vid(o.record, o.variants[0]) } : { itemId: o.record.id, variantIds: o.variants.map(l => vid(o.record, l)) };
const keyOf = (o, d) => (hasVersions(d.record) && o.variants.length > 1 ? `${d.record.id}::${vid(d.record, d.variant)}` : d.record.id);
const bundleTotals = [];
for (const b of bundles) {
  const itemId = `${cfg.id}-${slug(b.name)}`, position = order.indexOf(b.category);
  const picks = [];
  const slots = b.slots.map((s, i) => {
    const base = { id: `s${i + 1}`, label: s.label, kind: s.kind, options: s.options.map(optOf) };
    if (s.kind === "addon") return s.quantity ? { ...base, quantity: s.quantity } : base;
    const d = s.defaults[0];
    for (let k = 0; k < (s.kind === "choice" ? 1 : s.quantity); k++) picks.push(d);
    if (s.kind === "fixed") return { ...base, quantity: s.quantity };
    return { ...base, ...(s.kind === "choice" ? {} : { quantity: s.quantity }), defaultItemIds: [keyOf(s.options.find(o => o.record === d.record), d)] };
  });
  const total = sumPanels(picks.map(d => panelOf(d.record, d.variant)));
  const shown = label.calories(total.calories);
  // Against the guide's own combo row: the default heat (Medium) is the Mild-Reaper tier; the low tier is summed too.
  let guide;
  if (b.check) {
    const lowPicks = picks.map(d => d.record.heat ? { ...d, variant: LEVELS[0] } : d);
    const lowTotal = label.calories(sumPanels(lowPicks.map(d => panelOf(d.record, d.variant))).calories);
    const hi = rows.get(`${b.check}, Mild-Reaper Spice`), lo = rows.get(`${b.check}, Not Hot & Lite Mild Spice`);
    used.add(hi.name); used.add(lo.name);
    guide = { mildReaper: { ours: shown, guide: hi.values.calories.value }, notHot: { ours: lowTotal, guide: lo.values.calories.value } };
  }
  const [slo, shi] = [b.siteItem.nutrition?.calories?.base, b.siteItem.nutrition?.calories?.max];
  bundleTotals.push({ name: b.name, calories: round2(total.calories), shown, guide, site: known(slo) ? `${slo}-${shi ?? slo}` : "none",
    picks: picks.map(d => `${d.record.name}${d.variant && d.variant !== d.record.name ? ` (${d.variant})` : ""}`) });
  const est = estimated.find(e => e.name === b.name);
  if (est) est.calories = shown;
  menuRecords.push({ id: itemId, name: b.name, image: "/logo.svg", category: b.category, categories: [b.category], servingType: "single",
    portionScope: /Hot Box|2 for/.test(b.name) ? "shareable" : "individual",
    navigationCategories: [{ label: b.category, order: position, itemOrder: menuRecords.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(total), defaultOrder: menuRecords.length, bundle: { slots },
    ...(b.estimated ? { nutritionEstimated: true, estimateNote: `Estimated: ${b.estimated}` } : {}),
    source: source([b.name], { trialKind: "bundle", description: clean(b.siteItem.description), note: b.note }, { method: "calculated", url: PDF, retrievedAt: cfg.sources.pdf.retrievedAt, panel: "sum of default contents", matchedBy: "config bundle" }) });
  entries.push({ id: itemId, kind: "item", keys: [`src:${slug(b.name)}`, `name:${norm(b.category)}/${norm(b.name)}`] });
  resultItems.push({ name: b.name, category: b.category, bundle: true, note: b.note, estimated: b.estimated, total: { calories: round2(total.calories), rounded: shown, method: "calculated: sum of default picks" },
    slots: b.slots.map(s => ({ label: s.label, kind: s.kind, quantity: s.quantity, options: s.options.map(o => o.record.name + (o.variants.length > 1 ? ` [${o.variants.length} heat levels]` : o.variants.length ? ` [${o.variants[0]}]` : "")) })) });
}

// ---- 4. Checks every run.
const builtIn = [];
const byId = new Map(menuRecords.map(i => [i.id, i]));
for (const r of menuRecords.filter(i => i.bundle)) {
  let sum = 0;
  for (const s of r.bundle.slots) {
    if (s.kind === "addon") continue;
    const ids = s.kind === "fixed" ? Array(s.quantity ?? 1).fill(s.options[0].itemId + (s.options[0].variantId ? `::${s.options[0].variantId}` : "")) : s.kind === "group" ? Array(s.quantity).fill(s.defaultItemIds[0]) : s.defaultItemIds;
    for (const key of ids) {
      const [itemId, variantId] = key.split("::"), opt = s.options.find(o => o.itemId === itemId), t = byId.get(itemId);
      if (!opt || !t) { builtIn.push(`${r.name} ${s.label}: default ${key} is not an option`); continue; }
      const v = variantId ?? opt.variantId ?? t.defaultVariantId;
      if (variantId && !(opt.variantIds ?? [opt.variantId]).includes(variantId)) builtIn.push(`${r.name} ${s.label}: default ${key} is not a listed version`);
      sum += (v ? t.variants.find(x => x.id === v).nutrition : t.nutrition).calories;
    }
  }
  if (round2(sum) !== r.nutrition.calories) builtIn.push(`${r.name}: card ${r.nutrition.calories} vs picker ${round2(sum)}`);
}
if (menuRecords.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n)))) builtIn.push("an ice option was emitted");
// Combo vs guide row: within 10 cal (the guide rounds each row to 10).
for (const b of bundleTotals.filter(b => b.guide)) for (const [tier, g] of Object.entries(b.guide))
  if (Math.abs(g.ours - g.guide) > 10) builtIn.push(`${b.name} (${tier}): ours ${g.ours} vs guide ${g.guide}`);
const explained = (k) => Object.keys(cfg.unusedRows).some(p => k.startsWith(p));
const unusedRows = pdfEv.rows.map(r => r.name).filter(k => !used.has(k));
const unexplained = unusedRows.filter(k => !explained(k));
if (unexplained.length) builtIn.push(`guide rows neither used nor explained: ${unexplained.join(", ")}`);
const unusedDrinks = drinkEv.rows.map(r => r.name).filter(k => !usedDrinks.has(k) && !D.unusedRows[k]);
if (unusedDrinks.length) builtIn.push(`drinks rows neither used nor explained: ${unusedDrinks.join(", ")}`);
// Every site product is built or listed as left out.
const built = new Set([...records.flatMap(r => [r.site, ...r.variants.map(v => v.site)]), ...bundles.map(b => b.site), ...Object.keys(cfg.siteAliases)].filter(Boolean).map(clean));
const unbuilt = [...new Set(siteEv.menu.categories.flatMap(c => c.products.map(p => clean(p.name))))].filter(n => !built.has(n));
const conflicts = siteChecks.filter(c => c.result === "conflict");
const gaps = [];
for (const p of caloriesOnly) gaps.push({ name: p.name, reasons: [`calories only (${p.calories}): ${p.note}`], level: 2 });
for (const p of estimated) gaps.push({ name: p.name, reasons: [`Estimated: ${p.note}`], level: 2 });
for (const it of resultItems.filter(i => !i.bundle && !i.hidden)) {
  const partial = it.variants.filter(v => v.completeness === "partial");
  if (partial.length) gaps.push({ name: it.name, reasons: [`${[...new Set(partial.flatMap(v => v.missing))].join(", ")} blank: not printed in the guide`], level: 1 });
}
for (const c of conflicts) gaps.push({ name: `Site calories: ${c.item}`, reasons: [`site ${c.site}, guide ${c.ours}; the guide is kept`], level: 3 });
for (const l of cfg.leftOut) gaps.push({ name: l.split(":")[0], reasons: [l.split(": ").slice(1).join(": ") || "left out"], level: 3 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `Dave's Hot Chicken Nutrition Information (revised ${cfg.sources.pdf.revised}); menu from the daveshotchicken.com ordering site. Trial import, not published.`,
    lastUpdated: siteEv.retrievedAt, description: "Trial import: Dave's combos, sliders, tenders, Bites, Hot Mozz and NOT Chicken in all 7 heat levels from Dave's own two-tier guide, plus sides, dipper sauces and bottled drinks. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuRecords, ingredients: [], addonGroups: {}, customizationRules: { ingredientCategories: {} }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: SITE },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 5. Result + review.
const singles = resultItems.filter(i => !i.bundle), visible = singles.filter(i => !i.hidden), variantRows = singles.flatMap(i => i.variants);
const score = scoreOf(variantRows);
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: { pdf: cfg.sources.pdf.retrievedAt, site: siteEv.retrievedAt },
  sources: [{ id: "daves-guide", level: "L1", what: cfg.sources.pdf.what, url: PDF, lastModified: cfg.sources.pdf.lastModified }, { id: "daves-site", level: "L2", what: cfg.sources.site.what, url: SITE }],
  score: { ...score, items: visible.length, hiddenPieces: singles.length - visible.length, bundles: bundles.length, versions: variantRows.length },
  bundleTotals, checks: { site: siteChecks, calculated, builtIn, appErrors: errors, siteProductsNotBuilt: unbuilt }, caloriesOnly, estimated, unusedRows, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const md = [
  `# Dave's Hot Chicken trial import`, "",
  `Nutrition from Dave's Hot Chicken Nutrition Information (revised ${cfg.sources.pdf.revised}, ${PDF.split("/").pop()}), linked from the site's Allergen Info page, and its drinks sheet (revised ${cfg.sources.drinks.revised}, ${DRINKS.split("/").pop()}) from the same site. Menu, heat picks, swaps and add-ons from the daveshotchicken.com ordering site (${siteEv.location.name}, store #${siteEv.location.store_no}), read ${siteEv.retrievedAt.slice(0, 10)}.`, "",
  `## Score`, "",
  `- ${visible.length} menu items and ${bundles.length} bundles; ${singles.length - visible.length} hidden combo pieces.`,
  `- Versions: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`, "",
  `## Checks`, "",
  `- Combos vs the guide's own combo rows (both heat tiers): ${bundleTotals.filter(b => b.guide).map(b => `${b.name} ${b.guide.notHot.ours}/${b.guide.mildReaper.ours} vs ${b.guide.notHot.guide}/${b.guide.mildReaper.guide}`).join("; ")}.`,
  `- Guide vs site calories: ${siteChecks.filter(c => c.result === "match").length} of ${siteChecks.length} match${conflicts.length ? `; conflicts (guide kept): ${conflicts.map(c => `${c.item} site ${c.site} vs ${c.ours}`).join("; ")}` : ""}.`,
  `- Site products not built: ${unbuilt.length ? unbuilt.join(", ") : "none"} (see Left out).`,
  `- No ice options: ${builtIn.some(b => /ice/.test(b)) ? "FAIL" : "none emitted"}. Every guide row used or explained: ${unexplained.length ? "NO" : "yes"}. App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Decisions`, "",
  `- Source rule: ${cfg.sourceRule}`,
  `- Default heat: ${heatDefault}. ${cfg.heat.defaultWhy}`,
  `- Side swaps: ${cfg.sides.why}`, "",
  `## Bundles`, "",
  ...bundleTotals.map(b => `- ${b.name}: ${b.shown} cal by default (site ${b.site})${bundles.find(x => x.name === b.name).note ? `. ${bundles.find(x => x.name === b.name).note}` : ""}`), "",
  `## Calculated and Estimated`, "",
  ...calculated.map(c => `- ${c.name}: ${c.calories} cal, ${c.how}`),
  ...estimated.map(c => `- ${c.name}: ${c.calories} cal, Estimated: ${c.note}`), "",
  `## Calories only`, "",
  ...caloriesOnly.map(p => `- ${p.name}: ${p.calories} cal`), "",
  `## Guide rows not shown`, "",
  ...Object.entries(cfg.unusedRows).map(([k, v]) => `- ${k.replace(/, $/, "")}: ${v}`), "",
  `## Left out`, "",
  ...cfg.leftOut.map(l => `- ${l}`), "",
  `## Known gaps`, "",
  ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${visible.length} + ${bundles.length} bundles + ${singles.length - visible.length} hidden pieces (${variantRows.length} versions; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none})`);
console.log(`site checks: ${siteChecks.length - conflicts.length}/${siteChecks.length} ok; site products not built: ${unbuilt.length}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
