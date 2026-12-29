// Panda Express reader for the trial import engine. Usage: node scripts/pipeline/trial/panda-import.mjs [--stage]
// Reads staging/panda-express/import.config.json + saved evidence (capture-panda.mjs). Writes staging/panda-express/trial/.
// With --stage it adds Panda Express to the dev-only staged preview. Publishes nothing.
//
// Sources:
//   L1 nutrition table  pandaexpress.com/nutritioninformation: every base, entrée, appetizer, soup, sauce, the Panda Cub
//                       meals part by part and fountain drinks by cup size, each at Panda's standard portion.
//   order page          the ordering site's Plate page for one store: the steps (base or half and half, then entrées),
//                       the options and their printed calories. A cross-check, and the list of what a plate offers.
//
// Shape: Bowl, Plate and Bigger Plate are bundles: a base (two halves: the same twice is a full base, two different is
// Panda's Half and Half) plus 1, 2 or 3 entrées (any mix, repeats allowed). Each base and entrée is also its own item.
// Panda Cub Meals are bundles of their published kids-size parts. Drinks by cup size.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, scale, sumPanels, bundleTotalErrors, scoreOf, cellNumber } from "./import-core.mjs";
import { packagedDrink } from "./packaged-drinks.mjs";

const dir = resolve("data/restaurants/staging/panda-express");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const nutEv = read("nutrition"), orderEv = read("order"), popups = read("popups");
const SITE = cfg.app.storeUrl;
const clean = (s) => s.replace(/[®™]/g, "").replace(/\*+/g, "").trim();
const key = (s) => norm(clean(String(s)).replace(/['’]/g, ""));
// Entrées and bases are Panda's bowl/plate portion; the section name says so (à la carte sizes are not published).
const [ENTREES, BASES] = cfg.portionSections;
const display = (raw) => cfg.names[clean(raw)] ?? clean(raw);

// ---- 0. Table rows. A '<1' cell counts as 0 (cellNumber); anything else unprinted is null.
const used = new Set();
const panelOf = (r) => Object.fromEntries(NUTRIENTS.map(k => [k, cellNumber(r.values[k])]));
const rowsIn = (section) => nutEv.rows.filter(r => r.section === section);
const row = (section, name) => {
  const r = nutEv.rows.find(r => r.section === section && key(r.name) === key(name));
  if (!r) throw new Error(`nutrition table has no "${name}" in ${section}`);
  return r;
};
const take = (r) => { used.add(r.id); return { n: panelOf(r), from: `nutrition table "${r.section} / ${clean(r.name)}" (${r.values.portion}${/^[\d.]+$/.test(r.values.portion) ? " oz" : ""})`, row: r }; };

// ---- 1. Items from the table.
const items = [];
const add = (it) => { items.push(it); return it; };
const single = (name, category, t, extra = {}) => add({ name, category, variants: [{ label: name, ...t }], ...extra });
const entrees = cfg.entreeSections.flatMap(s => rowsIn(s)).map(r => single(display(r.name), ENTREES, take(r), { portion: r.values.portion }));
const bases = rowsIn("Base").map(r => single(display(r.name), BASES, take(r), { portion: r.values.portion }));
const byKey = new Map();
for (const it of items) byKey.set(key(it.name), it);
// Half of a base (Half and Half): calculated, never sold alone.
const halves = bases.map(b => add({ name: `${b.name} (half)`, category: BASES, hidden: true, of: b,
  variants: [{ label: `${b.name} (half)`, n: scale(b.variants[0].n, 0.5), from: `calculated: half of ${b.variants[0].from}` }] }));
for (const r of rowsIn("Appetizers")) single(display(r.name), "Appetizers", take(r), { portion: r.values.portion });
// Soup: one item, Cup and Bowl.
{ const soup = rowsIn("Soup"); add({ name: "Hot & Sour Soup", category: "Soup", variants: soup.map(r => ({ label: /Cup/.test(r.name) ? "Cup" : "Bowl", ...take(r) })) }); }
for (const r of rowsIn("Sauces & More")) single(display(r.name), "Sauces & More", take(r), { portion: r.values.portion });
// Fountain drinks: the rows of one drink are its cup sizes.
const drinkRows = rowsIn("Fountain & Panda Crafted Beverages");
for (const name of [...new Set(drinkRows.map(r => r.name))]) {
  const rows = drinkRows.filter(r => r.name === name);
  if (rows.some(r => cfg.leftOut[r.id] !== undefined || cfg.leftOut[`${r.section} / ${r.name}`] !== undefined)) continue;
  const it = add({ name: display(name), category: "Drinks", drink: true, variants: rows.map(r => ({ label: `${r.values.portion} oz`, ...take(r) })) });
  it.defaultVariant = it.variants.find(v => v.label === `${cfg.drinkDefaultSize} oz`);
}
// Panda Crafted Beverages: calories and carbs per drink from the store menu, the zeros from the table's combined row.
for (const name of cfg.craftedDrinks.list) {
  const p = popups.items.find(i => i.name === name), t = take(rowsIn("Fountain & Panda Crafted Beverages").find(r => r.name === cfg.craftedDrinks.row));
  if (!p) throw new Error(`no store popup for "${name}"`);
  const { calories: [lo, hi], carbs: [cLo, cHi] } = Object.fromEntries(["calories", "carbs"].map(k => [k, t.row.values[k].raw.split("-").map(Number)]));
  if (p.calories < lo || p.calories > hi || p.carbs < cLo || p.carbs > cHi) throw new Error(`${name}: outside the table's range`);
  add({ name, category: "Drinks", drink: true, portion: `${p.servingOz} oz`, variants: [{ label: `${p.servingOz} oz`,
    n: { ...t.n, calories: p.calories, carbs: p.carbs, sugars: cfg.craftedDrinks.sugars[name] ?? null },
    from: `Panda's store menu (${popups.store}): ${p.calories} cal, ${p.carbs} g carbs; zeros and sugars from the ${t.from}`,
    url: p.page, retrievedAt: popups.retrievedAt, matchedBy: "store menu item popup" }] });
}
// Bottles the store sells (config.bottles, from the store's Drinks page): the maker's label from data/packaged-drinks.json,
// scaled to the bottle when the label is for another size. A bottle of a fountain drink is one more version of it.
const bottleOf = (b) => { const d = packagedDrink(b.ref, b.container); return { label: d.container.label, n: d.n, url: d.url, retrievedAt: d.retrievedAt,
  from: `${d.method === "calculated" ? "calculated: " : ""}${d.from}` }; };
for (const b of cfg.bottles) {
  const v = bottleOf(b);
  const fountain = b.fountain && items.find(i => i.category === "Drinks" && key(i.name) === key(b.fountain));
  if (fountain) fountain.variants.push(v);
  else add({ name: b.name, category: "Drinks", drink: true, variants: [v] });
}
// Panda Cub Meal parts (kids sizes), bundle-only. Apple Crisps reuse the item from Sauces & More (same printed row).
const cubParts = new Map();
const cubPart = (section, name) => {
  const r = row(section, name), k = `${key(name)}|${r.values.portion}|${r.values.calories.raw}`;
  if (key(name) === key(cfg.cubMeals.fruit)) { used.add(r.id); return byKey.get(key(display(cfg.cubMeals.fruit))) ?? items.find(i => key(i.name) === key(display(cfg.cubMeals.fruit))); }
  if (!cubParts.has(k)) {
    const drink = cfg.cubMeals.drinks.some(d => key(d) === key(name));
    cubParts.set(k, add({ name: drink ? display(name) : `${display(name)} (kids size)`, category: "Panda Cub Meal", hidden: true, drink,
      variants: [{ label: display(name), ...take(r) }] }));
  } else used.add(r.id);
  return cubParts.get(k);
};
for (const it of items) it.defaultVariant ??= it.variants[0];
for (const it of items) if (it.drink) for (const v of it.variants) if (v.n.calories === 0) for (const k of NUTRIENTS) if (!known(v.n[k]) && k !== "sodium") v.n[k] = 0;
for (const it of items) byKey.set(key(it.name), it);

// ---- 2. Cross-check: the Plate page's printed calories against the table.
const orderChecks = [], orderOnly = [];
for (const [i, s] of orderEv.steps.entries()) for (const o of s.options) {
  const it = i === 0 ? bases.find(b => key(b.name) === key(o.name)) : entrees.find(e => key(e.name) === key(o.name) || (key(o.name) === key("Super Greens") && e.name === "Super Greens (Entrée)"));
  if (!it) { orderOnly.push({ ...o, step: s.title, why: cfg.orderOnly[o.name] }); continue; }
  const ours = it.variants[0].n.calories;
  orderChecks.push({ name: it.name, printed: o.calories, table: ours, result: compareCalories(o.calories, ours) });
}
// New entrées on the Plate page that Panda's table does not have yet: shown with the printed calories only (Tef's rule:
// calories-only items are published, the other numbers stay blank, never 0). Once an entrée's calories and macros are all
// known (config.pressReported) it is also an option inside Bowls and Plates, as on Panda's order page; until then it is
// left out of them, so those totals stay complete.
for (const o of orderOnly) {
  const n = Object.fromEntries(NUTRIENTS.map(k => [k, null])); n.calories = o.calories;
  // Press-reported launch numbers (config.pressReported, approved by Tef): merged in and flagged with the app's Estimated note.
  const pr = cfg.pressReported?.[o.name];
  if (pr) Object.assign(n, pr.values);
  const it = add({ name: display(o.name), category: ENTREES, caloriesOnly: !pr, press: pr, portion: pr?.portion, variants: [{ label: display(o.name), n,
    from: pr ? `Plate page, ${orderEv.store}: ${o.calories} cal; ${pr.basis ?? "store menu and press-reported figures"}: ${Object.entries(pr.values).map(([k, v]) => `${k} ${v}`).join(", ")} (${pr.sources.map(s => s.url).join(" ; ")})`
      : `Plate page, ${orderEv.store}: "${o.name}" printed ${o.calories} cal (calories only)`,
    url: pr ? pr.sources[0].url : cfg.app.storeUrl, retrievedAt: pr ? `${pr.checkedAt}T00:00:00Z` : orderEv.retrievedAt,
    matchedBy: pr ? pr.basis ?? "store menu and press-reported figures" : "ordering site printed calories", method: pr ? pr.method ?? "press-reported" : undefined }] });
  it.defaultVariant = it.variants[0];
  if (["calories", "protein", "carbs", "totalFat"].every(k => known(n[k]))) entrees.push(it);
}

// ---- 3. Bundles.
const bundles = [];
const find = (name) => { const it = byKey.get(key(display(name))); if (!it) throw new Error(`no item "${name}"`); return it; };
const half = (name) => halves.find(h => h.of === find(name));
for (const m of cfg.meals.list) {
  const slots = [
    { label: "Base half", kind: "mix", quantity: 2, options: halves, def: [half(cfg.meals.defaultBase), half(cfg.meals.defaultBase)] },
    m.entrees === 1
      ? { label: "Entrée", kind: "choice", quantity: 1, options: entrees, def: [find(cfg.meals.defaultEntree)] }
      : { label: "Entrée", kind: "mix", quantity: m.entrees, options: entrees, def: Array(m.entrees).fill(find(cfg.meals.defaultEntree)) },
  ];
  bundles.push({ name: m.name, category: "Bowls & Plates", slots });
}
for (const c of cfg.cubMeals.list) {
  const baseOpts = c.bases.map(b => cubPart(c.section, b));
  const drinkOpts = cfg.cubMeals.drinks.map(d => cubPart(c.section, d));
  bundles.push({ name: c.name, category: "Panda Cub Meal", slots: [
    { label: "Base", kind: "choice", quantity: 1, options: baseOpts, def: [baseOpts[0]] },
    { label: "Entrée", kind: "fixed", quantity: 1, options: [cubPart(c.section, c.entree)], def: null },
    { label: "Fruit side", kind: "fixed", quantity: 1, options: [cubPart(c.section, cfg.cubMeals.fruit)], def: null },
    { label: "Drink", kind: "choice", quantity: 1, options: drinkOpts, def: [drinkOpts.find(o => key(o.name) === key(display(cfg.cubMeals.defaultDrink)))] },
  ] });
}
// Balanced Protein Meals: Panda's preset plates, each part a published portion (halves as above), Teriyaki Sauce optional.
for (const pp of cfg.presetPlates.list) {
  const part = (name) => /\(half\)$/.test(name) ? half(name.replace(/ \(half\)$/, "")) : find(name);
  bundles.push({ name: pp.name, category: cfg.presetPlates.category, printed: pp.printed, slots: [
    ...pp.parts.map(([name, q, lbl]) => ({ label: lbl, kind: "fixed", quantity: q, options: [part(name)], def: null })),
    { label: "Sauce", kind: "addon", options: [find(pp.sauce)], def: null },
  ] });
}
for (const it of items) it.defaultVariant ??= it.variants[0];
for (const b of bundles) {
  const picks = b.slots.flatMap(s => s.kind === "fixed" ? Array(s.quantity).fill(s.options[0]) : s.def ?? []);
  b.total = sumPanels(picks.map(p => p.defaultVariant.n));
  b.picks = picks;
}

// Rangoon Nachos: two orders of rangoons + one entrée portion, sauces optional (config.rangoonNachos).
for (const m of cfg.rangoonNachos.list) {
  const part = (name) => items.find(i => !i.hidden && key(i.name) === key(display(name))) ?? (() => { throw new Error(`no item "${name}"`); })();
  const b = { name: m.name, category: cfg.rangoonNachos.category, listed: m.listed, slots: [
    { label: "Rangoons", kind: "fixed", quantity: 2, options: [part(cfg.rangoonNachos.rangoon)], def: null },
    { label: "Topping", kind: "fixed", quantity: 1, options: [part(m.entree)], def: null },
    { label: "Sauces", kind: "addon", options: cfg.rangoonNachos.sauces.map(part), def: null },
  ] };
  b.picks = b.slots.filter(s => s.kind === "fixed").flatMap(s => Array(s.quantity).fill(s.options[0]));
  b.total = sumPanels(b.picks.map(p => p.defaultVariant.n));
  bundles.push(b);
}
const notOnPlatePage = [...entrees, ...bases].filter(it => !it.press && !orderChecks.some(c => c.name === it.name)).map(it => it.name);

// ---- 4. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE, ...extra }, nutrition, image } });
const nsOf = (v) => ({ method: v.method ?? (/calculated/.test(v.from) ? "calculated" : "published"), url: v.url ?? nutEv.url, retrievedAt: v.retrievedAt ?? nutEv.retrievedAt, provider: v.from, panel: v.from, matchedBy: v.matchedBy ?? (v.url ? "packaged drinks reference" : "nutrition table row") });
const menuItems = [], entries = [], resultItems = [];
const idOf = new Map(), vidOf = (it, v) => it.variants.length > 1 ? `${idOf.get(it)}-${slug(v.label)}` : null;
for (const it of items) idOf.set(it, `${cfg.id}-${slug(it.name)}`);
for (const it of items) {
  const itemId = idOf.get(it), first = it.defaultVariant, position = order.indexOf(it.category);
  const record = { id: itemId, name: it.name, image: "/logo.svg", category: it.category, categories: [it.category], servingType: "single",
    navigationCategories: [{ label: it.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuItems.length, source: source([it.name], it.hidden ? { trialKind: "bundle-only part" } : {}, nsOf(first)) };
  if (it.hidden) record.sourceOnly = true;
  entries.push({ id: itemId, kind: "item", keys: [`src:${slug(it.name)}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  if (it.press) {
    const v = first, vid = `${itemId}-plate-portion`; entries.push({ id: vid, kind: "variant", keys: [`${itemId}/variant:${norm("Plate portion")}`] });
    record.variants = [{ id: vid, label: "Plate portion", image: "/logo.svg", categories: [it.category], nutrition: panel(v.n), nutritionEstimated: true, estimateNote: it.press.note, source: source([it.name], {}, nsOf(v)) }];
    record.defaultVariantId = vid;
  }
  if (it.variants.length > 1) {
    record.variants = it.variants.map(v => { const vid = vidOf(it, v); entries.push({ id: vid, kind: "variant", keys: [`${itemId}/variant:${norm(v.label)}`] });
      return { id: vid, label: v.label, image: "/logo.svg", categories: [it.category], nutrition: panel(v.n), source: source([`${it.name} ${v.label}`], {}, nsOf(v)) }; });
    record.defaultVariantId = vidOf(it, first);
  }
  menuItems.push(record);
  resultItems.push({ name: it.name, category: it.category, hidden: Boolean(it.hidden), portion: it.portion,
    variants: it.variants.map(v => ({ label: it.variants.length > 1 ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: "L1", method: /calculated/.test(v.from) ? "calculated" : "published", source: v.from }])) })) });
}
const bundleTotals = [];
for (const b of bundles) {
  const itemId = `${cfg.id}-${slug(b.name)}`, position = order.indexOf(b.category);
  const opt = (o) => { const vid = o.variants.length > 1 ? vidOf(o, o.defaultVariant) : null; return { itemId: idOf.get(o), ...(vid ? { variantId: vid } : {}) }; };
  const slots = b.slots.map((s, i) => {
    const base = { id: `s${i + 1}`, label: s.label, kind: s.kind, options: s.options.map(opt) };
    if (s.kind === "addon") return base;
    if (s.kind === "fixed") return { ...base, quantity: s.quantity };
    if (s.kind === "mix") return { ...base, quantity: s.quantity, defaultItemIds: s.def.map(d => idOf.get(d)) };
    return { ...base, defaultItemIds: [idOf.get(s.def[0])] };
  });
  bundleTotals.push({ name: b.name, calories: round2(b.total.calories), shown: label.calories(b.total.calories), picks: b.picks.map(p => `${p.name} ${round2(p.defaultVariant.n.calories)}`) });
  menuItems.push({ id: itemId, name: b.name, image: "/logo.svg", category: b.category, categories: [b.category], servingType: "single", portionScope: "individual",
    navigationCategories: [{ label: b.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(b.total), defaultOrder: menuItems.length, bundle: { slots },
    source: source([b.name], { trialKind: "bundle" }, { method: "calculated", url: nutEv.url, retrievedAt: nutEv.retrievedAt, panel: "sum of default contents", matchedBy: "bundle slots" }) });
  entries.push({ id: itemId, kind: "item", keys: [`src:${slug(b.name)}`, `name:${norm(b.category)}/${norm(b.name)}`] });
  resultItems.push({ name: b.name, category: b.category, bundle: true, total: { calories: round2(b.total.calories), rounded: label.calories(b.total.calories), method: "calculated: sum of default picks" },
    slots: b.slots.map(s => ({ label: s.label, kind: s.kind, quantity: s.quantity, options: s.options.map(o => o.name), default: s.def ? s.def.map(d => d.name).join(" + ") : "included" })) });
}

// ---- 5. Built-in checks every run.
const builtIn = [];
// bundleTotalErrors reads only the first default of a slot; Panda's mix slots default to one item repeated, so check here.
for (const b of bundles) for (const s of b.slots.filter(s => s.kind === "mix")) if (new Set(s.def).size !== 1) builtIn.push(`${b.name} ${s.label}: mixed defaults`);
builtIn.push(...bundleTotalErrors(menuItems.map(i => i.bundle ? { ...i, bundle: { slots: i.bundle.slots.map(s => s.kind === "mix" ? { ...s, kind: "group" } : s) } } : i)));
if (menuItems.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n)))) builtIn.push("an ice option was emitted");
for (const h of halves) if (Math.abs(h.variants[0].n.calories * 2 - h.of.variants[0].n.calories) > 0.011) builtIn.push(`${h.name}: not half of the base`);
const unused = nutEv.rows.filter(r => !used.has(r.id) && cfg.leftOut[r.id] === undefined && !Object.keys(cfg.leftOut).some(k => r.id.startsWith(k)));
if (unused.length) builtIn.push(`table rows neither used nor explained: ${unused.map(r => r.id).join(", ")}`);
for (const o of orderOnly) if (!o.why) builtIn.push(`Plate page option not in the table and not explained: ${o.name}`);
// Preset plates: our sum must land on Panda's printed calories and protein (store page, config.presetPlates).
const presetChecks = bundles.filter(b => b.printed).map(b => ({ name: b.name, printed: b.printed, ours: { calories: round2(b.total.calories), protein: round2(b.total.protein) },
  result: compareCalories(b.printed.calories, label.calories(b.total.calories)), proteinOk: Math.abs(b.total.protein - b.printed.protein) <= 1 }));
for (const c of presetChecks) if (c.result !== "match" || !c.proteinOk) builtIn.push(`${c.name}: sum ${c.ours.calories} cal / ${c.ours.protein} g vs Panda ${c.printed.calories} / ${c.printed.protein}`);
const nachoChecks = bundles.filter(b => b.listed).map(b => ({ name: b.name, listed: b.listed, ours: { calories: round2(b.total.calories), protein: round2(b.total.protein) },
  result: compareCalories(b.listed.calories, b.total.calories), proteinOk: Math.abs(b.total.protein - b.listed.protein) <= 1 }));
for (const c of nachoChecks) if (c.result !== "match" || !c.proteinOk) builtIn.push(`${c.name}: sum ${c.ours.calories} cal / ${c.ours.protein} g vs listed ${c.listed.calories} / ${c.listed.protein}`);
const conflicts = orderChecks.filter(c => c.result === "conflict");
if (conflicts.length) builtIn.push(`Plate page vs table conflicts: ${conflicts.map(c => `${c.name} ${c.printed}/${c.table}`).join(", ")}`);

// ---- 6. Known gaps.
const gaps = [];
for (const o of orderOnly) gaps.push({ name: o.name, reasons: [o.why], level: 2 });
for (const c of orderChecks.filter(c => c.result === "close")) gaps.push({ name: c.name, reasons: [`ordering site prints ${c.printed} cal, the nutrition table ${c.table}: within the conflict rule, the table's full panel is kept`], level: 1 });
gaps.push({ name: "Half and Half", reasons: [cfg.meals.halfRule], level: 1 });
gaps.push({ name: "A La Carte sizes", reasons: ["Panda sells entrées and bases à la carte in sizes it publishes no nutrition for; each is shown at Panda's standard (bowl/plate) portion only"], level: 3 });
gaps.push({ name: "Family Meal and catering", reasons: ["no nutrition published for the shareable sizes: left out"], level: 3 });
for (const b of cfg.bottles) gaps.push({ name: `${b.name} (${packagedDrink(b.ref, b.container).container.label})`, reasons: [`not in Panda's table: the maker's label from the shared drinks reference${packagedDrink(b.ref, b.container).method === "calculated" ? ", scaled to the bottle" : ""}`], level: 1 });
for (const [id, why] of Object.entries(cfg.leftOut)) gaps.push({ name: id.split(" / ").at(-1), reasons: [why], level: 3 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `${cfg.name} nutrition table (pandaexpress.com/nutritioninformation, saved ${nutEv.retrievedAt.slice(0, 10)}); bowls and plates summed from it. Trial import, not published.`,
    lastUpdated: nutEv.retrievedAt, description: "Trial import: bowls, plates and Bigger Plates built from Panda's published base and entrée portions (half and half included), Cub Meals, appetizers, soup, sauces and fountain drinks. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: [], addonGroups: {}, customizationRules: { ingredientCategories: {} }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: SITE },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 7. Result + review.
const variantRows = resultItems.filter(i => !i.bundle).flatMap(i => i.variants);
const shown = resultItems.filter(i => !i.hidden && !i.bundle);
const score = scoreOf(shown.flatMap(i => i.variants));
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: { nutrition: nutEv.retrievedAt, order: orderEv.retrievedAt },
  sources: [{ id: "panda-nutrition-table", level: "L1", what: "Panda Express nutrition table", url: nutEv.url, sha256: nutEv.sha256 },
    { id: "panda-order-plate", level: "cross-check", what: `Plate page, ${orderEv.store}`, url: orderEv.url, sha256: orderEv.sha256 }],
  score: { ...score, items: shown.length, sizes: shown.flatMap(i => i.variants).length, bundles: bundles.length, hiddenParts: resultItems.filter(i => i.hidden).length },
  checks: { orderPage: orderChecks, presetPlates: presetChecks, rangoonNachos: nachoChecks, notOnPlatePage, builtIn, appErrors: errors }, bundleTotals, orderOnly, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const off = orderChecks.filter(c => c.result !== "match");
const md = [
  `# Panda Express trial import`, "",
  `Nutrition from Panda's own table at pandaexpress.com/nutritioninformation (saved ${nutEv.retrievedAt.slice(0, 10)}; the site's human check blocks automated reads, so the saved copy is the evidence). Plate steps and printed calories from the ordering site's Plate page (${orderEv.store}).`, "",
  `## Score`, "",
  `- ${shown.length} menu items (${score.full + score.partial + score["calories-only"] + score.none} sizes): ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  `- ${bundles.length} bundles: Bowl, Plate, Bigger Plate, 3 Panda Cub Meals, 2 Balanced Protein Meals and 2 Rangoon Nachos; ${resultItems.filter(i => i.hidden).length} bundle-only parts (base halves, kids sizes, kids drinks).`, "",
  `## Checks`, "",
  `- Plate page vs table: ${orderChecks.length - off.length} of ${orderChecks.length} match.${off.length ? " Differ:" : ""}`,
  ...off.map(c => `  - ${c.name}: page ${c.printed}, table ${c.table} — ${c.result}`),
  `- Not on the sampled store's Plate page (kept: they are in Panda's brand-wide table): ${notOnPlatePage.join(", ")}.`,
  `- Preset plates vs Panda's printed numbers: ${presetChecks.map(c => `${c.name} ${c.ours.calories} cal / ${c.ours.protein} g vs ${c.printed.calories} / ${c.printed.protein} g (${c.result})`).join("; ")}. The Double Protein Plate's half rice + half Super Greens confirms a half is half of the base.`,
  `- Rangoon Nachos, parts vs the totals on Panda's store menu: ${nachoChecks.map(c => `${c.name} ${c.ours.calories} cal / ${c.ours.protein} g vs ${c.listed.calories} / ${c.listed.protein} g (${c.result})`).join("; ")}.`,
  `- Every table row used or explained: ${unused.length ? "NO" : "yes"}. Halves are exactly half: ${builtIn.some(b => /half/.test(b)) ? "NO" : "yes"}. No ice: ${builtIn.some(b => /ice/.test(b)) ? "FAIL" : "yes"}.`,
  `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Decisions`, "",
  `- ${cfg.meals.about}`,
  `- ${cfg.meals.halfRule}`,
  `- Default picks (for the card number only): ${cfg.meals.defaultBase} and ${cfg.meals.defaultEntree}. ${bundleTotals.map(b => `${b.name} ${b.shown}`).join(", ")}.`,
  `- ${cfg.cubMeals.about} Default drink: water.`,
  `- Drinks by cup size in ounces, as Panda prints them; default ${cfg.drinkDefaultSize} oz.`,
  `- ${cfg.markers}`, "",
  `## Left out`, "",
  ...orderOnly.map(o => `- ${o.name}: ${o.why}`),
  ...Object.entries(cfg.leftOut).map(([id, why]) => `- ${id.split(" / ").at(-1)}: ${why}`), "",
  `## Known gaps`, "",
  ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  `## Item names (for food icons)`, "", shown.map(i => i.name).sort().join(", ") + ".", "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${shown.length} (full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}); bundles ${bundles.length}: ${bundleTotals.map(b => `${b.name} ${b.shown}`).join(", ")}`);
console.log(`plate page: ${orderChecks.length - off.length}/${orderChecks.length} match; differ: ${off.map(c => `${c.name} ${c.printed}/${c.table}`).join("; ")}; order-only: ${orderOnly.map(o => o.name).join(", ")}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
