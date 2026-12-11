// Wingstop reader for the trial import engine. Usage: node scripts/pipeline/trial/wingstop-import.mjs [--stage]
// Reads staging/wingstop/import.config.json + saved evidence (capture-wingstop.mjs). Writes staging/wingstop/trial/.
// With --stage it adds Wingstop to the dev-only staged preview. Publishes nothing.
//
// Sources:
//   L1 guide   Wingstop's Nutritional Guide PDF (wingstop.com/nutrition): a full panel per piece for every flavor of
//              Classic (bone-in) wings, Boneless wings and Crispy Tenders, per Chicken Sandwich flavor, sides, 3.25 oz dips,
//              the brownie, and fountain drinks per 20/32 oz cup.
//   L2 site    wingstop.com ordering site (store #947, Dallas TX): every product, its piece count, how many flavors,
//              its sides, dips, drinks and add-ons. Calories it prints are a cross-check (config.sourceRule).
//
// Shape: each flavor of each piece (wing, boneless wing, tender, sandwich) is a hidden record with the guide's panel.
// Every wing, tender and sandwich product is a bundle built from the site's own option groups: the pieces as a mix
// (any split across flavors), sides and dips as choices, drinks and extras as add-ons that start empty.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, scale, sumPanels, scoreOf, blank, cellNumber } from "./import-core.mjs";
import { packagedDrinks } from "./packaged-drinks.mjs";

const dir = resolve("data/restaurants/staging/wingstop");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const pdfEv = read("pdf"), siteEv = read("site");
const SITE = cfg.sources.site.url, PDF = cfg.sources.pdf.url;
const clean = (s) => String(s ?? "").replace(/[®™]/g, "").replace(/\s+/g, " ").trim();

// ---- 0. Evidence lookups.
const rows = new Map(pdfEv.rows.map(r => [`${r.table}/${r.name}`, r]));
const used = new Set();
const fromPdf = (k) => {
  const r = rows.get(k);
  if (!r) throw new Error(`guide has no row "${k}"`);
  used.add(k);
  return Object.fromEntries(NUTRIENTS.map(x => [x, cellNumber(r.values[x])]));
};
const siteItems = Object.values(siteEv.items);
const siteItem = (name) => siteItems.find(i => clean(i.name) === clean(name));
const siteCal = (name) => { const i = siteItem(name); if (!i || !known(i.minCalories)) throw new Error(`site has no calories for "${name}"`); return i.minCalories; };

const records = [];          // { name, category, hidden, variants: [{ label, n, from, method, siteName }], note }
const byName = new Map();
const add = (r) => { if (byName.has(r.name)) throw new Error(`duplicate item ${r.name}`); r.id = `${cfg.id}-${slug(r.name)}`; records.push(r); byName.set(r.name, r); return r; };
const caloriesOnly = [], estimated = [], calculated = [], siteChecks = [];

// ---- 1a. Pieces: one hidden record per flavor of each piece.
const pieceOf = {};
for (const [kind, p] of Object.entries(cfg.pieces)) {
  pieceOf[kind] = {};
  for (const flavor of cfg.flavors.guide) {
    const k = `${p.table}/${flavor}`;
    const r = add({ name: `${flavor} ${p.name}`, category: p.category, hidden: true, piece: kind, flavor,
      variants: [{ label: `${flavor} ${p.name}`, n: fromPdf(k), from: `guide row "${k}" (${rows.get(k).serving})`, method: "published", row: k }] });
    pieceOf[kind][flavor] = r;
  }
}

// ---- 1b. Sides, dips, dessert (config.items). A version is a guide row, the site's calories, or a guide row scaled.
const siteNameOf = new Map(); // site option name -> { record, variant label }
for (const c of cfg.items) {
  const r = add({ name: c.name, category: c.category, variants: [] });
  for (const [lbl, src, siteName] of c.versions) {
    let v;
    if (typeof src === "string") v = { label: lbl, n: fromPdf(src), from: `guide row "${src}" (${rows.get(src).serving})`, method: "published", row: src };
    else if (src.site) {
      const n = blank(); n.calories = siteCal(src.site);
      v = { label: lbl, n, from: `ordering site "${src.site}" (calories only)`, method: "published", level: "L2" };
      caloriesOnly.push({ name: `${c.name} (${lbl})`, calories: n.calories, note: src.why });
    } else if (src.scale) {
      const k = src.k ?? siteCal(src.siteCalories) / fromPdf(src.scale).calories;
      const n = scale(fromPdf(src.scale), k);
      if (src.siteCalories) n.calories = siteCal(src.siteCalories);
      v = { label: lbl, n, from: `calculated: guide row "${src.scale}" x ${round2(k)}${src.siteCalories ? ` (to the site's ${n.calories} cal)` : ""}`, method: "calculated", estimated: true, row: src.scale };
      estimated.push({ name: `${c.name} (${lbl})`, calories: n.calories, note: src.why });
    }
    v.siteName = siteName;
    r.variants.push(v);
    siteNameOf.set(clean(siteName), { record: r, variant: lbl });
    if (typeof src === "string") {
      const sc = siteItem(siteName)?.minCalories;
      if (known(sc)) siteChecks.push({ item: `${c.name} (${lbl})`, site: sc, ours: label.calories(v.n.calories), result: compareCalories(sc, label.calories(v.n.calories)) });
    }
  }
  if (c.dip) for (const v of r.variants) if (v.label === "Regular") siteNameOf.set(clean(c.name), { record: r, variant: "Regular" }); // the included dip modifier
}
// Names the site uses for the same thing inside packs and combos.
for (const [alias, name, variant] of [["All Carrots", "Veggie Sticks", "Carrots Only"], ["All Celery", "Veggie Sticks", "Celery Only"], ["Large Ranch", "Ranch", "Large"]])
  siteNameOf.set(clean(alias), { record: byName.get(name), variant });

const noDip = add({ name: cfg.noDip.name, category: "Dips & Flavors", hidden: true, variants: [{ label: cfg.noDip.name, n: Object.fromEntries(NUTRIENTS.map(k => [k, 0])), from: cfg.noDip.why, method: "published" }] });
siteNameOf.set(clean("No Dip"), { record: noDip, variant: cfg.noDip.name });

// ---- 1c. Side of Flavor: a cup of each wing flavor, calories only from the site.
{
  const it = siteItem(cfg.sideOfFlavor.site), r = add({ name: cfg.sideOfFlavor.name, category: cfg.sideOfFlavor.category, variants: [] });
  for (const gid of it.modifierGroups) for (const e of siteEv.modifierGroups[gid].elements) {
    const f = clean(e.modifier.name);
    if (!known(e.modifier.minCalories)) continue; // Sizzlin Sichuan: no number
    // The sandwich is one fillet with the flavor on it, so sandwich minus Plain sandwich is the sauce
    // on it; the site's side cup prints the same calories for most flavors. That sauce panel, scaled to
    // the site's calories, is the side (Estimated). A flavor the guide doesn't have stays calories only.
    const site = e.modifier.minCalories, T = cfg.sideOfFlavor.sauceTable, fk = `${T}/${f}`;
    if (rows.has(fk)) {
      const a = fromPdf(fk), p = fromPdf(`${T}/Plain`);
      const d = Object.fromEntries(NUTRIENTS.map(x => [x, known(a[x]) && known(p[x]) ? Math.max(0, a[x] - p[x]) : null]));
      const k = d.calories > 0 ? site / d.calories : 1;
      const n = scale(d, k); n.calories = site;
      r.variants.push({ label: f, n, from: `calculated: guide "${fk}" minus "${T}/Plain" (the sauce on the sandwich, ${d.calories} cal) x ${round2(k)} to the site's ${site} cal`, method: "calculated", estimated: true });
      estimated.push({ name: `Side of Flavor (${f})`, calories: site, note: `${cfg.sideOfFlavor.why} Sauce on the sandwich: ${d.calories} cal, scaled x ${round2(k)}.` });
    } else {
      const n = blank(); n.calories = site;
      r.variants.push({ label: f, n, from: `ordering site "Side of Flavor: ${f}" (calories only)`, method: "published", level: "L2" });
      caloriesOnly.push({ name: `Side of Flavor (${f})`, calories: n.calories, note: cfg.sideOfFlavor.why });
    }
    siteNameOf.set(clean(`Side of ${f}`), { record: r, variant: f });
  }
}

// ---- 1d. Fountain drinks per cup, and bottles.
const labels = packagedDrinks();
const drinkRows = new Map();
for (const d of cfg.fountain.drinks) {
  const r = add({ name: d.name, category: "Drinks", fountain: true, variants: [] });
  for (const [lbl, oz, code] of cfg.fountain.sizes) {
    let v;
    const maker = d.label ? labels.products[d.label] : null;
    if (d.guide) {
      const k = `Beverages/${d.guide} ${code}`;
      const n = fromPdf(k);
      if (maker && maker.nutrition.protein === 0) n.protein = 0;
      if (n.calories === 0) for (const x of ["protein", "totalFat", "carbs", "sugars"]) if (!known(n[x])) n[x] = 0;
      v = { label: lbl, n, from: `guide row "${k}"${maker?.nutrition.protein === 0 ? `; protein 0 from ${maker.maker}'s ${maker.name} label` : ""}`, method: "published", row: k };
    } else if (maker) {
      const k2 = oz / maker.serving.flOz;
      const n = Object.fromEntries(NUTRIENTS.map(x => [x, known(maker.nutrition[x]) ? round2(maker.nutrition[x] * k2) : null]));
      v = { label: lbl, n, from: `calculated: ${maker.maker} ${maker.name} label (${maker.serving.text}) x ${round2(k2)} for a ${oz} oz cup`, method: "calculated", url: maker.source.url };
      calculated.push({ name: `${d.name} (${lbl})`, calories: n.calories, how: v.from });
    } else continue;
    r.variants.push(v);
  }
  if (!r.variants.length) { records.splice(records.indexOf(r), 1); byName.delete(r.name); drinkRows.set(d.name, null); continue; }
  drinkRows.set(d.name, r);
}
for (const b of cfg.bottles) {
  const maker = labels.products[b.label], k = b.flOz / maker.serving.flOz;
  const n = Object.fromEntries(NUTRIENTS.map(x => [x, known(maker.nutrition[x]) ? round2(maker.nutrition[x] * k) : null]));
  const r = add({ name: b.name, category: "Drinks", variants: [{ label: b.size, n, from: `calculated: ${maker.maker} ${maker.name} label (${maker.serving.text}) x ${round2(k)} for the ${b.size}`, method: "calculated", url: maker.source.url }] });
  siteNameOf.set(clean(b.site), { record: r, variant: b.size });
}
const fountainOptions = (code) => [...drinkRows.values()].filter(Boolean).map(r => ({ record: r, variant: cfg.fountain.sizes.find(s => s[3] === code)[0] }));

// ---- 2. Bundles from the site's products.
const skipCats = cfg.siteSkip.categories, skipProducts = cfg.siteSkip.products, skipGroups = cfg.siteSkip.groups;
const products = new Map(); // site item id -> { item, category }
for (const cat of siteEv.categories) {
  if (skipCats[cat.slug]) continue;
  for (const p of cat.products) for (const ref of p.item ? [p.item] : p.itemGroup.items) {
    const it = siteEv.items[ref.id];
    if (skipProducts[`${cat.slug}/${clean(it.name)}`]) continue;
    // The same product can be listed twice under different ids (Deals and its home category): one per name.
    const key = clean(it.name).toLowerCase(), prev = products.get(key);
    // A product listed under Deals and a home category lives in its home category.
    if (!cfg.categoryOf[cat.slug]) continue;
    if (!prev || prev.category === "Deals") products.set(key, { item: it, category: cfg.categoryOf[cat.slug] });
  }
}
const bundleProducts = [...products.values()].filter(p => p.category).filter(p => (p.item.modifierGroups ?? []).some(g => /Flavor/.test(siteEv.modifierGroups[g].name)) || /Bundle|Deal/.test(p.item.name));
const pieceKinds = (it) => {
  const s = `${it.name} ${it.description ?? ""}`;
  return /Mix & Match/i.test(s) ? ["classic", "boneless"] : /Tender/i.test(s) ? ["tender"] : /Sandwich/i.test(s) ? ["sandwich"] : /Boneless/i.test(s) ? ["boneless"] : /Classic/i.test(s) ? ["classic"] : null;
};
const unmapped = new Map(), skippedGroups = new Map();
// A site option as app options: [{ record, variant }] (an empty list is skipped, with the reason kept).
const mapOption = (e) => {
  const m = e.modifier ?? siteEv.items[e.itemRef], name = clean(m.name);
  if (/^No Drink$/.test(name)) return [];
  if (/^20 oz Soft Drink$/.test(name)) return fountainOptions("20 oz Soft Drink");
  if (/^32 oz Soft Drink$/.test(name)) return fountainOptions("32 oz Soft Drink");
  const hit = siteNameOf.get(name);
  if (hit) return [hit];
  unmapped.set(name, (unmapped.get(name) ?? 0) + 1);
  return [];
};
const toSlotOptions = (opts) => {
  const groups = new Map();
  for (const o of opts) { if (!groups.has(o.record.id)) groups.set(o.record.id, { record: o.record, variants: [] }); const g = groups.get(o.record.id); if (!g.variants.includes(o.variant)) g.variants.push(o.variant); }
  return [...groups.values()];
};
const bundles = [];
for (const { item: it, category } of bundleProducts) {
  const name = clean(it.name).replace(/\bPc\b/, "pc");
  const kinds = pieceKinds(it);
  if (!kinds) throw new Error(`${name}: can't tell which pieces it holds`);
  const slots = [];
  for (const gid of it.modifierGroups ?? []) {
    const g = siteEv.modifierGroups[gid], gname = clean(g.name);
    if (skipGroups[gname]) { skippedGroups.set(gname, skipGroups[gname]); continue; }
    if (/Flavor/.test(gname) && !/Extra Dips/.test(gname)) {
      const q = g.aggregateQuantity || 1;
      // Mix & Match lists each flavor twice: "Lemon Pepper (Boneless)", "Lemon Pepper (Classic)".
      const options = g.elements.flatMap(e => { const m = /^(.*?)(?: \((Boneless|Classic)\))?$/.exec(clean(e.modifier.name));
        return cfg.flavors.guide.includes(m[1]) ? [{ record: pieceOf[m[2] ? m[2].toLowerCase() : kinds[0]][m[1]], variants: [] }] : []; });
      const label = kinds[0] === "sandwich" ? "Sandwich" : kinds.length > 1 ? "Wings" : kinds[0] === "tender" ? "Tenders" : "Wings";
      const def = cfg.flavors.default;
      const defaults = kinds.length > 1 ? Array.from({ length: q }, (_, i) => pieceOf[i < Math.ceil(q / 2) ? "classic" : "boneless"][def]) : Array(q).fill(pieceOf[kinds[0]][def]);
      const kind = q === 1 ? "choice" : g.max === 1 ? "group" : "mix";
      slots.push({ label: kind === "mix" ? `${label} (up to ${g.max} flavors)` : label, kind, quantity: q, options, defaults: kind === "group" ? [defaults[0]] : defaults, site: gname });
      continue;
    }
    const opts = g.elements.flatMap(mapOption);
    if (!opts.length) { skippedGroups.set(gname, "no option with published nutrition"); continue; }
    const options = toSlotOptions(opts);
    const paid = g.elements.some(e => e.itemRef) && g.elements.some(e => e.modifier && clean(e.modifier.name) === "No Dip");
    if (/^Add |^Choose (1st |2nd |a )?Drink/.test(gname) || paid) {
      // Optional: starts empty. A drink, brownie or paid dip is at most one; extras are capped as the site caps them.
      const cap = /Drink|Brownie|Choose a Dip/.test(gname) ? 1 : g.max || undefined;
      slots.push({ label: gname.replace(/^Choose (a )?/, ""), kind: "addon", quantity: cap, options: paid ? options.filter(o => o.record !== noDip) : options, site: gname });
      continue;
    }
    // Required choice(s): sides, veggie sticks, included dips. "Choose 4 Dips" is a mix of 4.
    const q = g.aggregateQuantity > 1 ? g.maxQ || g.aggregateQuantity : 1;
    const firstMod = g.elements.find(e => e.modifier?.isDefault) ?? g.elements.find(e => mapOption(e).length);
    const def = mapOption(firstMod)[0];
    const kind = options.length === 1 && options[0].variants.length === 1 && q === 1 ? "fixed" : q > 1 ? "mix" : "choice";
    slots.push({ label: gname.replace(/^Choose (a )?/, ""), kind, quantity: q, options, defaults: Array(q).fill(def), site: gname });
  }
  bundles.push({ name, category, site: it, slots });
}
if (unmapped.size) {
  const known_ = new Set();
  const bad = [...unmapped.keys()].filter(n => !known_.has(n));
  if (bad.length) throw new Error(`site options with no record: ${bad.join(", ")}`);
}

// ---- 3. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE, ...extra }, nutrition, image } });
const nsOf = (v) => ({ method: v.method, url: v.level === "L2" ? SITE : v.url ?? PDF, linkedFrom: v.level === "L2" ? undefined : cfg.sources.pdf.linkedFrom,
  retrievedAt: v.level === "L2" ? siteEv.retrievedAt : cfg.sources.pdf.retrievedAt, provider: v.from, panel: v.row ? `guide row "${v.row}"` : v.from, matchedBy: "config name map" });
const menuRecords = [], entries = [], resultItems = [];
const vid = (r, lbl) => `${r.id}-${slug(lbl)}`;
for (const r of records) {
  const position = order.indexOf(r.category), first = r.variants[0];
  const rec = { id: r.id, name: r.name, image: "/logo.svg", category: r.category, categories: [r.category], servingType: "single",
    navigationCategories: [{ label: r.category, order: position, itemOrder: menuRecords.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuRecords.length, source: source([r.name], {}, nsOf(first)) };
  if (r.hidden) rec.sourceOnly = true;
  if (r.variants.length > 1 || r.fountain) {
    rec.variants = r.variants.map(v => { entries.push({ id: vid(r, v.label), kind: "variant", keys: [`${r.id}/variant:${norm(v.label)}`] });
      return { id: vid(r, v.label), label: v.label, image: "/logo.svg", categories: [r.category], nutrition: panel(v.n), ...(v.estimated ? { nutritionEstimated: true, estimateNote: `Estimated: ${v.from.replace(/^calculated: /, "")}` } : {}), source: source([`${r.name} ${v.label}`], {}, nsOf(v)) }; });
    rec.defaultVariantId = vid(r, first.label);
  }
  // The app shows "Estimated" from each version's own flag (an item-wide estimate rule is for edits, not versions).
  if (!(r.variants.length > 1 || r.fountain) && first.estimated) Object.assign(rec, { nutritionEstimated: true, estimateNote: `Estimated: ${first.from.replace(/^calculated: /, "")}` });
  entries.push({ id: r.id, kind: "item", keys: [`src:${slug(r.name)}`, `name:${norm(r.category)}/${norm(r.name)}`] });
  menuRecords.push(rec);
  resultItems.push({ name: r.name, category: r.category, hidden: r.hidden || undefined,
    variants: r.variants.map(v => ({ label: r.variants.length > 1 || r.fountain ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from, estimated: v.estimated || undefined,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: v.level ?? "L1", method: v.method, source: v.from }])) })) });
}
const panelOf = (record, variant) => { const r = records.find(x => x.id === record.id); return (variant ? r.variants.find(v => v.label === variant) : r.variants[0]).n; };
const hasVersions = (r) => r.variants.length > 1 || r.fountain;
const optOf = (o) => o.variants.length === 0 || !hasVersions(o.record) ? { itemId: o.record.id } : o.variants.length === 1 ? { itemId: o.record.id, variantId: vid(o.record, o.variants[0]) } : { itemId: o.record.id, variantIds: o.variants.map(l => vid(o.record, l)) };
const keyOf = (slotOpts, d) => { const o = slotOpts.find(x => x.record.id === d.record.id); if (!o) throw new Error(`default ${d.record.name} not among ${slotOpts.map(x => x.record.name).join(", ")}`); return o.variants.length > 1 && hasVersions(o.record) ? `${d.record.id}::${vid(d.record, d.variant)}` : d.record.id; };
const bundleTotals = [];
for (const b of bundles) {
  const itemId = `${cfg.id}-${slug(b.name)}`, position = order.indexOf(b.category);
  const picks = [];
  const slots = b.slots.map((s, i) => {
    const base = { id: `s${i + 1}`, label: s.label, kind: s.kind, options: s.options.map(optOf) };
    if (s.kind === "addon") return s.quantity ? { ...base, quantity: s.quantity } : base;
    const defs = s.defaults.map(d => d.record ? d : { record: d, variant: null });
    for (const d of s.kind === "group" ? Array(s.quantity).fill(defs[0]) : defs) picks.push(d);
    if (s.kind === "fixed") return { ...base, quantity: s.quantity };
    return { ...base, ...(s.kind === "choice" ? {} : { quantity: s.quantity }), defaultItemIds: defs.map(d => keyOf(s.options, d)) };
  });
  const total = sumPanels(picks.map(d => panelOf(d.record, d.variant)));
  const shown = label.calories(total.calories);
  const range = [b.site.minCalories, b.site.maxCalories];
  const inRange = known(range[0]) && known(range[1]) ? (shown >= range[0] - 50 && shown <= range[1] + 50 ? "inside" : "outside") : "no range printed";
  bundleTotals.push({ name: b.name, calories: round2(total.calories), shown, site: known(range[0]) ? `${range[0]}-${range[1] ?? range[0]}` : "none", inRange,
    picks: picks.map(d => `${d.record.name}${d.variant && d.variant !== d.record.name ? ` (${d.variant})` : ""}`) });
  menuRecords.push({ id: itemId, name: b.name, image: "/logo.svg", category: b.category, categories: [b.category], servingType: "single",
    portionScope: /Meal for 2|Pack|Bundle|Deal|\b(15|20|30|50|75|100) (Crispy Tenders|Wings|Boneless|Classic|Mix)|30 for/.test(b.name) ? "shareable" : "individual",
    navigationCategories: [{ label: b.category, order: position, itemOrder: menuRecords.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(total), defaultOrder: menuRecords.length, bundle: { slots },
    ...(slots.some(s => s.options.some(o => records.find(r => r.id === o.itemId)?.variants.some(v => v.estimated))) ? {} : {}),
    source: source([b.name], { trialKind: "bundle", description: clean(b.site.description) }, { method: "calculated", url: PDF, retrievedAt: cfg.sources.pdf.retrievedAt, panel: "sum of default contents", matchedBy: "site option groups" }) });
  entries.push({ id: itemId, kind: "item", keys: [`src:${slug(b.name)}`, `name:${norm(b.category)}/${norm(b.name)}`] });
  resultItems.push({ name: b.name, category: b.category, bundle: true, total: { calories: round2(total.calories), rounded: shown, method: "calculated: sum of default picks" },
    slots: b.slots.map(s => ({ label: s.label, kind: s.kind, quantity: s.quantity, site: s.site, options: s.options.map(o => o.record.name + (o.variants.length ? ` [${o.variants.join(", ")}]` : "")) })) });
}

// ---- 4. Checks every run.
const builtIn = [];
// Card total equals the picker's total for the default picks (resolving item::variant keys).
const byId = new Map(menuRecords.map(i => [i.id, i]));
for (const r of menuRecords.filter(i => i.bundle)) {
  let sum = 0;
  for (const s of r.bundle.slots) {
    if (s.kind === "addon") continue;
    const ids = s.kind === "fixed" ? Array(s.quantity ?? 1).fill(s.options[0].itemId) : s.kind === "group" ? Array(s.quantity).fill(s.defaultItemIds[0]) : s.defaultItemIds;
    for (const key of ids) {
      const [itemId, variantId] = key.split("::"), opt = s.options.find(o => o.itemId === itemId), t = byId.get(itemId);
      if (!opt || !t) { builtIn.push(`${r.name} ${s.label}: default ${key} is not an option`); continue; }
      const v = variantId ?? opt.variantId ?? t.defaultVariantId;
      if (variantId && !opt.variantIds?.includes(variantId)) builtIn.push(`${r.name} ${s.label}: default ${key} is not a listed version`);
      sum += (v ? t.variants.find(x => x.id === v).nutrition : t.nutrition).calories;
    }
  }
  if (round2(sum) !== r.nutrition.calories) builtIn.push(`${r.name}: card ${r.nutrition.calories} vs picker ${round2(sum)}`);
}
if (menuRecords.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n)))) builtIn.push("an ice option was emitted");
// Per piece: the site's wings-by-the-piece ranges divided by the count, against the guide's lowest and highest flavor.
const perPiece = [];
for (const [kind, rx] of [["classic", /^(\d+) Classic Wings$/], ["boneless", /^(\d+) Boneless Wings$/], ["tender", /^(\d+) Crispy Tenders$/]]) {
  const guide = cfg.flavors.guide.map(f => fromPdf(`${cfg.pieces[kind].table}/${f}`).calories);
  for (const it of siteItems) { const m = rx.exec(clean(it.name)); if (!m || !known(it.minCalories)) continue;
    if (it.price < 4 && kind !== "tender") continue; // add-on copies are checked through their own products
    // Tender products include dips: take off the site's own lowest (Ranch 310) and highest (Honey Mustard 360) included dip.
    const dips = (it.modifierGroups ?? []).map(id => siteEv.modifierGroups[id]).find(g => /Dips?$/.test(g.name) && g.elements.some(e => e.modifier?.isDefault))?.maxQ ?? 0;
    const q = Number(m[1]); perPiece.push({ product: clean(it.name) + (dips ? ` (less ${dips} included dips)` : ""), siteLow: round2((it.minCalories - dips * 310) / q), siteHigh: round2((it.maxCalories - dips * 360) / q), guideLow: Math.min(...guide), guideHigh: Math.max(...guide) }); }
}
const unusedRows = pdfEv.rows.filter(r => !used.has(`${r.table}/${r.name}`)).map(r => `${r.table}/${r.name}`);
const explainedDrink = (k) => Object.keys(cfg.notInGuideDrinks)[0].split(", ").some(n => k.startsWith(`Beverages/${n} `));
const unexplained = unusedRows.filter(k => !explainedDrink(k));
if (unexplained.length) builtIn.push(`guide rows neither used nor explained: ${unexplained.join(", ")}`);
const conflicts = siteChecks.filter(c => c.result === "conflict");
const gaps = [];
for (const p of caloriesOnly) gaps.push({ name: p.name, reasons: [`calories only (${p.calories}): ${p.note}`], level: 2 });
for (const p of estimated) gaps.push({ name: p.name, reasons: [`Estimated: ${p.note}`], level: 2 });
for (const it of resultItems.filter(i => !i.bundle)) for (const v of it.variants) if (v.completeness === "partial")
  gaps.push({ name: it.name + (v.label ? ` (${v.label})` : ""), reasons: [`${v.missing.join(", ")} blank: not printed in the guide`], level: 1 });
for (const d of cfg.fountain.drinks.filter(d => drinkRows.get(d.name) === null)) gaps.push({ name: d.name, reasons: [d.why ?? "On the ordering site's fountain list, but not in Wingstop's guide and no maker's label on file: left out"], level: 2 });
for (const [g, why] of skippedGroups) gaps.push({ name: `Site option "${g}"`, reasons: [why], level: 3 });
for (const [f, why] of Object.entries(cfg.flavors.notInGuide)) gaps.push({ name: `${f} flavor`, reasons: [why], level: 2 });
gaps.push({ name: "Flavor count", reasons: ["Wingstop caps how many flavors a product can have (2 on a 10 pc, 6 on a 100 pc) and asks for at least 2 pieces of a flavor; the app's picker allows any split. The cap is in each slot's label."], level: 3 });
for (const l of cfg.leftOut) gaps.push({ name: l.split(":")[0], reasons: [l.split(": ").slice(1).join(": ") || "left out"], level: 3 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `Wingstop Nutritional Guide (wingstop.com/nutrition); menu from the wingstop.com ordering site. Trial import, not published.`,
    lastUpdated: siteEv.retrievedAt, description: "Trial import: wing combos, group packs, wings by the piece, Crispy Tenders and the Chicken Sandwich built from Wingstop's per-piece guide numbers for every flavor, plus sides, dips, drinks and the brownie. Isolated staged preview; not published." },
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
  sources: [{ id: "wingstop-guide", level: "L1", what: pdfEv.title, url: PDF, lastModified: pdfEv.lastModified }, { id: "wingstop-site", level: "L2", what: cfg.sources.site.what, url: SITE }],
  score: { ...score, items: visible.length, hiddenPieces: singles.length - visible.length, bundles: bundles.length, versions: variantRows.length },
  bundleTotals, checks: { site: siteChecks, perPiece, calculated, builtIn, appErrors: errors }, caloriesOnly, estimated, unusedRows, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const outside = bundleTotals.filter(b => b.inRange === "outside");
const md = [
  `# Wingstop trial import`, "",
  `Nutrition from Wingstop's Nutritional Guide (${PDF.split("/").pop()}, last modified ${pdfEv.lastModified}), linked from wingstop.com/nutrition. Menu, piece counts, flavor limits, sides, dips and drinks from the wingstop.com ordering site (${siteEv.store.name}), read ${siteEv.retrievedAt.slice(0, 10)}.`, "",
  `## Score`, "",
  `- ${visible.length} menu items and ${bundles.length} bundles; ${singles.length - visible.length} hidden per-piece records (13 flavors each of Classic Wing, Boneless Wing, Crispy Tender, Chicken Sandwich, plus No Dip).`,
  `- Versions: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`, "",
  `## Checks`, "",
  `- Guide vs site for sides, dips and brownie: ${siteChecks.filter(c => c.result === "match").length} of ${siteChecks.length} match; ${conflicts.length} conflict${siteChecks.filter(c => c.result !== "match").map(c => `; ${c.item}: site ${c.site}, guide ${c.ours} (${c.result})`).join("")}.`,
  `- Per piece (site range ÷ count vs guide's lowest and highest flavor):`,
  ...perPiece.map(p => `  - ${p.product}: site ${p.siteLow}–${p.siteHigh} per piece, guide ${p.guideLow}–${p.guideHigh}`),
  `- Bundle default totals inside the site's printed range (±50): ${bundleTotals.filter(b => b.inRange === "inside").length} of ${bundleTotals.filter(b => b.inRange !== "no range printed").length}${outside.length ? `; outside: ${outside.map(b => `${b.name} ${b.shown} vs ${b.site}`).join("; ")}` : ""}.`,
  `- No ice options: ${builtIn.some(b => /ice/.test(b)) ? "FAIL" : "none emitted"}. Every guide row used or explained: ${unexplained.length ? "NO" : "yes"}. App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Decisions`, "",
  `- Source rule: ${cfg.sourceRule}`,
  `- Default flavor: ${cfg.flavors.default}. ${cfg.flavors["default why"]} Mix & Match defaults to half Classic, half Boneless.`,
  `- Fountain drinks: ${cfg.fountain.rule}`, "",
  `## Bundles`, "",
  ...bundleTotals.map(b => `- ${b.name}: ${b.shown} cal by default (site ${b.site})`), "",
  `## Calculated and Estimated`, "",
  ...calculated.map(c => `- ${c.name}: ${c.calories} cal, ${c.how}`),
  ...estimated.map(c => `- ${c.name}: ${c.calories} cal, ${c.note}`), "",
  `## Calories only`, "",
  ...caloriesOnly.map(p => `- ${p.name}: ${p.calories} cal`), "",
  `## Left out`, "",
  ...Object.entries(cfg.notInGuideDrinks).map(([k, v]) => `- ${k}: ${v}`),
  ...Object.entries(cfg.siteSkip.categories).map(([k, v]) => `- Site category ${k}: ${v}`),
  ...Object.entries(cfg.siteSkip.products).map(([k, v]) => `- ${k}: ${v}`),
  ...cfg.leftOut.map(l => `- ${l}`), "",
  `## Known gaps`, "",
  ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${visible.length} + ${bundles.length} bundles + ${singles.length - visible.length} hidden pieces (${variantRows.length} versions; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none})`);
console.log(`site checks: ${siteChecks.length - conflicts.length}/${siteChecks.length} ok; bundles outside site range: ${outside.length}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
