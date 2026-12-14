// MOD Pizza reader for the trial import engine. Usage: node scripts/pipeline/trial/mod-import.mjs [--stage]
// Reads staging/mod/import.config.json + saved evidence (capture-mod.mjs). Writes staging/mod/trial/.
// With --stage it adds MOD to the dev-only staged preview. Publishes nothing.
//
// Sources (config.sourceRule):
//   table    modpizza.com/nutrition/, "Updated August, 2026": calories only (items, crusts, parts per serving)
//   store    orders.modpizza.com/store/4080: menu, sizes, each item's default build, every part's calories per size
//            (Light / Regular / Extra), add-on lists
//   archive  modpizza.com/nutrition/ as the Internet Archive saved it on 2026-06-13 ("Updated August 22, 2025"):
//            MOD's last full panels (protein, carbs, fat, ...) per serving
//   fresh    modpizza.com/mod-fresh-nutrition/, "Updated July 31, 2023" (still live): full panels on some rows
// Calories are always MOD's current numbers; the other nutrients are MOD's own panels scaled to them.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { packagedDrink } from "./packaged-drinks.mjs";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, isConflict, scale, minus, sumPanels, bundleTotalErrors, portionErrors, scoreOf, cellNumber, calorieStep } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/mod");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const EV = { table: read("table"), archive: read("archive"), fresh: read("fresh"), store: read("store"), store2: read("store2") };
const SITE = cfg.app.storeUrl;
// Store 4080 first; store 4168 adds what 4080 doesn't sell (The Honor Roll, two desserts, cake pops).
const products = [EV.store, EV.store2].flatMap(st => st.categories.flatMap(c => c.products.map(p => ({ ...p, category: c.name, store: st.store }))))
  .filter((p, i, all) => all.findIndex(x => x.name === p.name) === i);
const product = (name) => { const p = products.find(x => x.name === name); if (!p) throw new Error(`store has no product "${name}"`); return p; };

// ---- 0. Evidence rows. A ref is "src|Section|name" or "src|Section|group|name"; "#n" is the n-th unnamed row.
const used = { table: new Set(), archive: new Set(), fresh: new Set() };
const secTitle = (s) => s.title.replace(/\s*\(.*\)\s*$/, "").trim();
function row(ref) {
  const [src, sec, a, b] = ref.split("|"), group = b !== undefined ? a : null, name = b ?? a;
  const s = EV[src].sections.find(x => secTitle(x) === sec);
  if (!s) throw new Error(`${src}: no section "${sec}"`);
  const r = name.startsWith("#") ? s.rows.filter(x => !x.name)[Number(name.slice(1))] : s.rows.find(x => x.name === name && (!group || x.group === group));
  if (!r) throw new Error(`${src}: no row "${ref}"`);
  used[src].add(r); return { ...r, src, ref };
}
const DASH = /^[–-]$/;
// One printed cell; "a / b" cells (fountain drinks) take the side'th number. "Bread: 1340" reads 1340.
const cellOf = (c, side) => {
  if (!c) return { raw: "" };
  const raw = side === undefined ? c.raw : (c.raw.split("/")[side] ?? "").trim();
  const m = /^(?:[A-Za-z ]+:\s*)?(<)?\s*([\d.,]+)$/.exec(raw);
  return !m ? { raw } : m[1] ? { raw, lessThan: Number(m[2]) } : { raw, value: Number(m[2].replace(/,/g, "")) };
};
// A row's panel. A dash in the fat column is 0 when protein and carbs already account for the calories (4 cal/g);
// any other unprinted number stays null.
const fatZero = [];
function panelOf(r, side) {
  const n = Object.fromEntries(NUTRIENTS.map(k => [k, cellNumber(cellOf(r.values[k], side))]));
  const fat = cellOf(r.values.totalFat, side).raw;
  if (n.totalFat === null && DASH.test(fat) && known(n.calories) && known(n.protein) && known(n.carbs) && 4 * (n.protein + n.carbs) >= n.calories - calorieStep(n.calories)) {
    n.totalFat = 0; fatZero.push(r.ref ?? r.name);
  }
  return n;
}
const calOf = (ref, side) => panelOf(row(ref), side).calories;
// MOD's panel for one serving, scaled to `cal` (MOD's current calories for this amount). A 0-calorie row keeps its
// grams (all 0 or 1 g) and takes `cal` as its calories.
function scaledTo(n, cal) {
  if (!known(cal)) return Object.fromEntries(NUTRIENTS.map(k => [k, null]));
  const out = known(n.calories) && n.calories > 0 ? scale(n, cal / n.calories) : { ...n };
  out.calories = cal;
  return out;
}

// ---- 1. Parts (sauces, cheeses, toppings, dressings) at MOD's per-size amounts.
const BUFFALO = new Set(["Buffalo Sauce", "Frank’s RedHot Buffalo Sauce", "Buffalo Sauce Drizzle"]);
const nameOf = (o) => cfg.partRenames[o] ?? o.trim();
const macroRowOf = (o) => { if (!(o in cfg.parts)) throw new Error(`no part map for "${o}"`); const ref = cfg.parts[o]; return ref && ref !== "seasoning" ? row(ref) : ref; };
const amountsOf = (opt) => {
  const g = (opt.groups ?? []).find(x => /Amount|On the Side/i.test(x.name));
  if (!g) return { regular: opt.calories ?? null };
  const by = (re) => g.options.find(x => re.test(x.name))?.calories ?? null;
  return { light: by(/^Light/), regular: by(/^Regular|^On Top/), extra: by(/^Extra/), hasLight: g.options.some(x => /^Light/.test(x.name)), hasExtra: g.options.some(x => /^Extra/.test(x.name)) };
};
function part(opt, where) {
  const o = opt.name.trim(), r = macroRowOf(o), a = amountsOf(opt);
  const rowN = r && typeof r === "object" ? panelOf(r) : null;
  if (r === "seasoning") return { label: nameOf(o), code: slug(nameOf(o)), seasoning: true };
  // Calories: MOD's per-size amount; buffalo is 0 (config.buffalo); unprinted (basil, oregano, sea salt & pepper) = MOD's row.
  const calAt = (c) => BUFFALO.has(o) ? 0 : known(c) ? c : rowN?.calories ?? null;
  const reg = calAt(a.regular);
  const build = (c) => rowN ? scaledTo(rowN, c) : { ...Object.fromEntries(NUTRIENTS.map(k => [k, null])), calories: c };
  const from = `${where} ${o} ${reg} cal${r ? `; other nutrients: ${r.ref} (${rowN.calories} cal) x ${rowN.calories > 0 ? round2(reg / rowN.calories) : 1}` : "; no panel (calories only)"}`;
  const p = { label: nameOf(o), code: slug(nameOf(o)), n: build(reg), from, ordering: o };
  if (a.hasLight && known(calAt(a.light)) && calAt(a.light) < reg) p.light = { n: build(calAt(a.light)), how: `MOD Light ${calAt(a.light)}` };
  if (a.hasExtra && known(calAt(a.extra)) && calAt(a.extra) > reg) p.extra = { n: build(calAt(a.extra)), how: `MOD Extra ${calAt(a.extra)}` };
  return p;
}

// ---- 2. Crusts: MOD's current calories; the 2025 (thin, thick) or 2023 (cauliflower, gluten-friendly) panel scaled to them.
const crustOf = (sizeName) => {
  const c = cfg.crusts[sizeName]; if (!c) throw new Error(`no crust "${sizeName}"`);
  const cal = calOf(`table|${c.table}`), r = row(c.macros), n0 = panelOf(r), n = scaledTo(n0, cal);
  return { label: c.label, n, estimated: n0.calories !== cal, from: `MOD table crust ${cal} cal; other nutrients: ${c.macros} (${n0.calories} cal)${n0.calories !== cal ? ` x ${round2(cal / n0.calories)}` : ""}` };
};

// Which tab a part belongs on, from The MOD's own groups.
const TABS = { "Sauces": "Sauce", "Sauces ": "Sauce", "Cheeses": "Cheese", "Meats": "Meats", "Veggies, Herbs & Good Stuff": "Veggies & Herbs", "Finishing Sauces": "Finishing Sauces",
  "Seasoning, Herbs & Extras": "Veggies & Herbs", "Meats, Veggies & Good Stuff ": "Topping", "Greens": "Greens", "Dressings (On the side)": "Dressing" };
const TAB_ORDER = ["Sauce", "Cheese", "Topping", "Meats", "Veggies & Herbs", "Greens", "Dressing", "Finishing Sauces", "Toppings"];
const byoRegular = product("The MOD").groups[0].options.find(o => o.name === cfg.defaultCrust);
const roleOf = new Map();
for (const g of byoRegular.groups) for (const o of g.options) if (TABS[g.name] && !roleOf.has(o.name.trim())) roleOf.set(o.name.trim(), TABS[g.name]);
const tabFor = (opt) => (opt.groups ?? []).some(g => /On the Side/i.test(g.name)) ? "Finishing Sauces"
  : /Base$/.test(opt.name) ? "Sauce" : /Drizzle|Swirl|Dollops/.test(opt.name) ? "Finishing Sauces" : roleOf.get(opt.name.trim()) ?? roleOf.get(nameOf(opt.name.trim())) ?? "Veggies & Herbs";
const NONE = /^No (Sauce|Cheese|Dressing)$/;
const calOnlyLeftOut = new Set();

// The add-on groups a size offers: top-level groups and "Additional Toppings > Add More > ...".
function addOnGroups(size) {
  const out = [];
  for (const g of size.groups ?? []) {
    if (/remove or modify|Cooking Instructions/i.test(g.name)) continue;
    if (/^Additional Toppings/.test(g.name)) { for (const o of g.options) for (const sg of o.groups ?? []) out.push(sg); continue; }
    out.push(g);
  }
  return out;
}
// Tabs for one version: defaults (removable or not) in their role tab, then add-ons not already included.
function tabsFor(size, defaults, { removable, single = [] }) {
  const tabs = new Map(), tab = (name) => { if (!tabs.has(name)) tabs.set(name, { name, parts: [] }); return tabs.get(name); };
  const have = new Set(defaults.map(d => d.p.label)); // one row per name: a part already on it isn't offered again on another tab
  for (const d of defaults) if (!d.p.seasoning && removable) tab(d.tab).parts.push({ ...d.p, kind: "default" });
  for (const g of addOnGroups(size)) {
    const t = TABS[g.name] ?? (/Finishing/.test(g.name) ? "Finishing Sauces" : null);
    if (!t) throw new Error(`unknown add-on group "${g.name}"`);
    if (single.includes(g.name)) { // one of: a choice tab with MOD's pick
      const picked = defaults.find(d => d.group === g.name);
      const tt = tab(t); tt.choice = true;
      tt.parts = g.options.filter(o => !NONE.test(o.name) && macroRowOf(o.name.trim()) !== "seasoning").map(o => { const p = part(o, "store"); return { ...p, light: undefined, extra: undefined, kind: "choice", picked: picked?.p.ordering === o.name.trim() }; });
      continue;
    }
    for (const o of g.options) {
      if (NONE.test(o.name) || macroRowOf(o.name.trim()) === "seasoning") continue;
      if (macroRowOf(o.name.trim()) === null) { calOnlyLeftOut.add(o.name.trim()); continue; } // no panel: adding it would leave macros uncounted
      const p = part(o, "store");
      if (have.has(p.label) || [...tabs.values()].some(x => x.parts.some(y => y.label === p.label || y.ordering === p.ordering))) continue;
      tab(t).parts.push({ ...p, kind: "add-on" });
    }
  }
  // Same label on two tabs (BBQ Sauce as a base and as a finish): the finish says so.
  const list = TAB_ORDER.filter(n => tabs.has(n)).map(n => tabs.get(n)).filter(t => t.parts.length);
  for (const t of list) if (t.name === "Finishing Sauces") for (const p of t.parts) if (list.some(o => o !== t && o.parts.some(x => x.label === p.label))) p.label = `${p.label} (Finishing)`;
  return list;
}

// ---- 3. Pizzas.
const items = [], checks = { signature: [], salads: [], builtIn: [] }, notes = [];
const tableItem = (name) => row(`table|Pizza|${name}`);
for (const [pname, pc] of Object.entries(cfg.pizzas)) {
  const p = product(pname), name = pc.name ?? pname;
  const sizes = p.groups[0].options;
  const defaultsAt = (size) => {
    if (pc.kind === "byo") return pc.defaults.map(([gname, oname]) => { const g = size.groups.find(x => x.name === gname); const o = g?.options.find(x => x.name.trim() === oname);
      if (!o) throw new Error(`${pname}: no default ${gname}/${oname}`); return { p: part(o, `store ${size.name}`), tab: TABS[gname], group: gname }; });
    const g = size.groups.find(x => /remove or modify/i.test(x.name));
    return g.options.filter(o => o.default).map(o => ({ p: part(o, `store ${size.name}`), tab: tabFor(o), group: g.name }));
  };
  const built = sizes.map(size => { const crust = crustOf(size.name), defaults = defaultsAt(size);
    const parts = defaults.filter(d => !d.p.seasoning);
    return { size, crust, defaults, sum: sumPanels([crust.n, ...parts.map(d => d.p.n)]), toppings: sumPanels(parts.map(d => d.p.n)) }; });
  // Signature pizzas: MOD's printed Regular 11" total vs crust + parts.
  let rule = { kind: "sum" };
  if (pc.kind === "signature") {
    const reg = built.find(b => b.size.name === cfg.defaultCrust), printed = pc.table ? calOf(`table|Pizza|${pc.table}`) : null;
    const sum = reg.sum.calories, conflict = known(printed) && isConflict(sum, printed);
    rule = conflict ? { kind: sum < printed ? "printed-fits" : "printed-over", k: (printed - reg.crust.n.calories) / reg.toppings.calories, printed } : { kind: "sum", printed };
    checks.signature.push({ name, printed: printed ?? "not printed", sum: round2(sum), result: known(printed) ? compareCalories(printed, label.calories(sum)) : "no table row", kept: conflict ? "printed" : "sum", ...(conflict ? { k: round2(rule.k) } : {}) });
  }
  const versions = built.map(b => {
    let n = b.sum, from = `calculated: crust (${b.crust.from}) + ${b.defaults.filter(d => !d.p.seasoning).map(d => `${d.p.label} ${d.p.n.calories}`).join(" + ")}`;
    const estimated = [];
    if (b.crust.estimated) estimated.push(cfg.crustEstimateNote);
    if (rule.kind !== "sum") {
      n = sumPanels([b.crust.n, scale(b.toppings, rule.k)]);
      from = `calculated: MOD prints ${rule.printed} cal for the Regular 11" pizza; crust + listed parts x ${round2(rule.k)} (the printed share)`;
      if (b.size.name !== cfg.defaultCrust || NUTRIENTS.some(k => k !== "calories" && known(n[k]))) estimated.unshift(cfg.partsRule.note);
      if (b.size.name === cfg.defaultCrust) n.calories = rule.printed;
    }
    const tabs = tabsFor(b.size, b.defaults, { removable: rule.kind !== "printed-over", single: pc.single ?? [] });
    return { label: b.crust.label, code: b.size.id, n, from, method: "calculated", estimated, tabs, defaults: b.defaults,
      informational: b.defaults.filter(d => d.p.seasoning || rule.kind === "printed-over").map(d => d.p) };
  });
  items.push({ name, category: "Pizza", key: p.globalId, defaultCode: sizes.find(s => s.name === cfg.defaultCrust).id, versions, pizza: true,
    reduceEstimate: rule.kind === "printed-fits", why: pc.why });
}

// ---- 4. Salads.
const S = cfg.salads;
const sideCal = (name) => { for (const p of products) for (const g of p.groups) { const o = g.options.find(x => x.name === name); if (o) return o.calories; } throw new Error(`no side salad "${name}"`); };
function saladCard(spec, partsSum) {
  if (spec.scale) { // MOD's number for Regular x (2025 size / 2025 MOD), panel from the 2025 size row
    const [base, mid, size] = spec.scale, reg = calOf(base), m = panelOf(row(mid)), s = panelOf(row(size));
    const cal = round2(reg * s.calories / m.calories);
    return { n: scaledTo(s, cal), estimated: S.estimateNote, from: `calculated: MOD table ${reg} cal (Regular) x ${s.calories}/${m.calories} (2025 panel, this size vs Regular); other nutrients: ${size}` };
  }
  const [src, ...rest] = spec.cal.split("|");
  const cal = src === "store-side" ? sideCal(rest.join("|")) : calOf(spec.cal);
  if (spec.estimated) { // a whole older panel, kept as printed (Tef, 2026-12-11): see salads.rule
    const m = panelOf(row(spec.macros));
    return { n: scaledTo(m, cal), estimated: S.regularNote, from: `MOD ${spec.cal} ${cal} cal with its own panel (MOD's current table number contradicts its printed macros)` };
  }
  if (spec.macros === "parts") return { n: scaledTo(partsSum, cal), estimated: S.partsNote, from: `MOD ${spec.cal} ${cal} cal; other nutrients: its listed parts scaled to it` };
  const m = panelOf(row(spec.macros));
  return { n: scaledTo(m, cal), estimated: m.calories === cal ? null : S.estimateNote, from: `MOD ${src === "store-side" ? "ordering site side salad" : spec.cal} ${cal} cal; other nutrients: ${spec.macros}${m.calories !== cal ? ` (${m.calories} cal) x ${round2(cal / m.calories)}` : ""}` };
}
for (const [sname, sizesSpec] of Object.entries(S.list)) {
  const p = product(sname);
  const sized = p.groups[0].options.map(size => {
    const g = size.groups.find(x => /remove or modify/i.test(x.name));
    const defaults = g.options.filter(o => o.default).map(o => ({ p: S.greens[o.name.trim()] ? { ...part({ ...o, calories: null }, `store ${size.name}`), n: scaledTo(panelOf(row(S.greens[o.name.trim()])), panelOf(row(S.greens[o.name.trim()])).calories) } : part(o, `store ${size.name}`), tab: S.greens[o.name.trim()] ? "Greens" : tabFor(o), group: g.name }));
    const partsSum = sumPanels(defaults.filter(d => !d.p.seasoning).map(d => d.p.n));
    const card = saladCard(sizesSpec[size.name], partsSum);
    return { size, defaults, partsSum, card, fits: partsSum.calories <= card.n.calories };
  });
  // The app lists a salad's fixed parts once for all sizes, so removals are offered only when every size's parts fit inside MOD's number.
  const fits = sized.every(x => x.fits);
  const versions = sized.map(({ size, defaults, partsSum, card, fits: own }) => {
    checks.salads.push({ name: sname, size: S.sizes[size.name], card: round2(card.n.calories), parts: round2(partsSum.calories), removals: fits ? "estimated" : own ? "skipped (another size's parts exceed its card)" : "skipped (parts exceed the card)" });
    return { label: S.sizes[size.name], code: size.id, n: card.n, from: card.from, method: "calculated", estimated: card.estimated ? [card.estimated] : [],
      tabs: tabsFor(size, defaults, { removable: fits }), defaults, informational: defaults.filter(d => d.p.seasoning || !fits).map(d => d.p), reduce: fits };
  });
  items.push({ name: sname, category: "Salads", key: p.globalId, defaultCode: p.groups[0].options.find(s => s.name === S.defaultSize).id, versions, reduceEstimate: versions.some(v => v.reduce), estimateNote: "Estimated: MOD prints this salad's total, and its listed parts don't add up to it." });
}
{ // The MOD Salad: greens + MOD's per-size parts.
  const p = product(S.byo.name);
  const versions = p.groups[0].options.map(size => {
    const defaults = S.byo.defaults.map(([gname, oname]) => { const g = size.groups.find(x => x.name === gname), o = g.options.find(x => x.name.trim() === oname); return { p: part(o, `store ${size.name}`), tab: TABS[gname], group: gname }; });
    return { label: S.sizes[size.name], code: size.id, n: sumPanels(defaults.map(d => d.p.n)), from: `calculated: ${defaults.map(d => `${d.p.label} ${d.p.n.calories}`).join(" + ")}`, method: "calculated", estimated: [],
      tabs: tabsFor(size, defaults, { removable: true }), defaults, informational: [] };
  });
  items.push({ name: S.byo.name, category: "Salads", key: p.globalId, defaultCode: p.groups[0].options.find(s => s.name === S.defaultSize).id, versions, why: S.byo.why });
}

// ---- 5. Sides, desserts, drinks, extras.
const simple = (name, category, n, from, extra = {}) => items.push({ name, category, key: slug(name), versions: [{ label: name, code: slug(name), n, from, method: extra.method ?? "published", estimated: extra.estimated ? [extra.estimated] : [], tabs: extra.tabs ?? [], defaults: [], informational: [] }] });
{ const G = cfg.garlicBread, cal = calOf(`table|${G.table}`), m = panelOf(row(G.macros));
  const dips = Object.entries(G.dips).map(([lbl, ref]) => { const r = row(ref), n = panelOf(r);
    const store = product("Cheesy Garlic Bread").groups[0].options[0].groups[0].options.find(o => o.name === lbl).calories;
    return { label: `${lbl} Dipping Sauce`, code: slug(lbl), n: scaledTo(n, store), from: `store dipping sauce ${store} cal; other nutrients: ${ref}`, kind: "choice" }; });
  simple("Cheesy Garlic Bread", "Sides", scaledTo(m, cal), `MOD table ${cal} cal; other nutrients: ${G.macros}`, { tabs: [{ name: "Dipping Sauce", choice: true, parts: dips }] }); }
for (const [name, d] of Object.entries(cfg.desserts)) {
  if (d.store) { simple(name, "Desserts", { calories: product(name).calories }, `ordering site ${product(name).calories} cal (calories only)`); continue; }
  const cal = calOf(`table|${d.table}`);
  if (!d.macros) { const store = product(name).calories; checks.builtIn.push(...(compareCalories(cal, store) === "conflict" ? [`${name}: table ${cal} vs store ${store}`] : []));
    if (known(store) && store !== cal) notes.push(`${name}: table ${cal}, ordering site ${store} (match within label rounding; table kept)`);
    simple(name, "Desserts", { calories: cal }, `MOD table ${cal} cal (calories only; ordering site ${store})`); continue; }
  const m = panelOf(row(d.macros));
  simple(name, "Desserts", scaledTo(m, cal), `MOD table ${cal} cal; other nutrients: ${d.macros} (${m.calories} cal)${m.calories !== cal ? ` x ${round2(cal / m.calories)}` : ""}`, m.calories !== cal ? { estimated: "Estimated: MOD's current calories, with protein, carbs and fat from its 2025 panel scaled to them." } : {});
}
// Fountain drinks: one item per flavor, 16 and 24 fl oz. Calories from the current table, the rest from the 2023 page (same order).
{ const F = cfg.fountain, tRows = EV.table.sections.find(s => secTitle(s) === "Beverage").rows, fRows = EV.fresh.sections.find(s => secTitle(s) === "Beverage").rows;
  if (tRows.length !== F.flavors.length || fRows.length !== F.flavors.length) throw new Error(`fountain rows: table ${tRows.length}, 2023 ${fRows.length}, config ${F.flavors.length}`);
  F.flavors.forEach(([tname, label], i) => {
    const t = tRows[i]; if (!t.name.startsWith(tname)) throw new Error(`fountain row ${i}: "${t.name}" is not "${tname}"`);
    used.table.add(t); used.fresh.add(fRows[i]);
    const versions = F.sizes.map(([lbl, side]) => { const cal = panelOf(t, side).calories, f = panelOf({ ...fRows[i], ref: `fresh|Beverage|#${i}` }, side);
      const n = scaledTo(f, cal);
      return { label: lbl, code: `${slug(label)}-${side}`, n, from: `MOD table ${cal} cal (${lbl}); other nutrients: 2023 page row ${i + 1}${f.calories !== cal ? ` (${f.calories} cal)` : ""}`, method: "published", estimated: f.calories !== cal && known(f.protein) ? ["Estimated"] : [], tabs: [], defaults: [], informational: [] }; });
    items.push({ name: label, category: "Drinks", key: slug(label), defaultCode: versions[0].code, versions });
  }); }
for (const d of cfg.packagedDrinks) { const x = packagedDrink(d.ref, d.container), store = product(d.name).calories;
  if (known(store) && compareCalories(store, x.n.calories) === "conflict") checks.builtIn.push(`${d.name}: store ${store} vs label ${x.n.calories}`);
  items.push({ name: d.name, category: "Drinks", key: slug(d.name), versions: [{ label: d.name, code: slug(d.name), n: x.n, from: x.from, method: x.method, url: x.url, retrievedAt: x.retrievedAt, estimated: [], tabs: [], defaults: [], informational: [] }] }); }
for (const name of cfg.storeCaloriesOnly) { if (items.some(i => i.name === name)) continue;
  const p = product(name), cat = p.category === "Extras" ? "Extras" : "Drinks";
  simple(name, cat, { calories: p.calories }, `ordering site ${p.calories} cal (calories only: no other numbers published)`); }

// ---- 6. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE }, nutrition, image } });
const nsOf = (v) => ({ method: v.method, url: v.url ?? cfg.app.nutritionPage, linkedFrom: v.url ? "packaged-drinks reference (maker's label)" : SITE, retrievedAt: v.retrievedAt ?? EV.table.retrievedAt,
  provider: v.from, panel: v.from, matchedBy: "store product + config part map", ...(v.estimated?.length ? { estimated: true } : {}) });
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
const menuItems = [], ingredientRecords = [], byId = new Map(), entries = [], editRules = {}, resultItems = [];
let editItems = 0;
// One record per distinct part (same name, tab, numbers and edits): shared by every item and size that has it.
function record(tab, p) {
  const byCount = {};
  if (p.kind === "default") { byCount[0] = D(scale(p.n, -1)); if (p.light) byCount[0.5] = D(minus(p.light.n, p.n)); if (p.extra) byCount[2] = D(minus(p.extra.n, p.n)); }
  else if (p.kind === "choice") { if (p.picked) byCount[0] = D(scale(p.n, -1)); else byCount[1] = D(p.n); }
  else { byCount[1] = D(p.n); if (p.light) byCount[0.5] = D(p.light.n); if (p.extra) byCount[2] = D(p.extra.n); }
  const trial = { level: "L1", calories: `${p.from}: ${round2(p.n.calories)} cal`, ...(p.light ? { light: `${p.light.how} cal` } : {}), ...(p.extra ? { extra: `${p.extra.how} cal` } : {}) };
  const body = { name: p.label, categories: [tab.name], nutrition: D(p.n), maxQuantity: byCount[2] ? 2 : 1, nutritionDeltaByCount: byCount, source: { trial } };
  const id = `${cfg.id}--${slug(tab.name)}-${slug(p.label)}-${createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 8)}`;
  if (!byId.has(id)) { const rec = { id, ...body, defaultOrder: ingredientRecords.length }; ingredientRecords.push(rec); byId.set(id, rec);
    entries.push({ id, kind: "ingredient", keys: [`ingredient:${slug(tab.name)}:${p.code}:${id.slice(-8)}`] }); }
  return id;
}
function infoRecord(p) {
  const body = { name: p.label, categories: ["Included"], nutrition: p.n ? D(p.n) : { calories: 0 }, maxQuantity: 1, source: { trial: { level: "L1", calories: p.seasoning ? cfg.seasoningNote : `${p.from} (listed, not editable)` } } };
  const id = `${cfg.id}--included-${slug(p.label)}-${createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 8)}`;
  if (!byId.has(id)) { const rec = { id, ...body, defaultOrder: ingredientRecords.length }; ingredientRecords.push(rec); byId.set(id, rec); entries.push({ id, kind: "ingredient", keys: [`ingredient:included:${slug(p.label)}:${id.slice(-8)}`] }); }
  return { id, label: p.label };
}
function customization(tabs) {
  const out = [], defaults = [], reducible = [];
  for (const t of tabs) {
    const ruleId = `${cfg.id}-edits-${slug(t.name)}${t.choice ? "-choice" : ""}`;
    editRules[ruleId] = t.choice ? { maxQuantity: 1, allowNone: true } : { maxQuantity: 30, allowNone: true };
    const ids = t.parts.map(p => { const id = record(t, p); if (p.kind === "default" || p.picked) defaults.push(id); if (p.kind === "default") reducible.push(id); return id; });
    out.push({ name: t.name, id: ruleId, ingredients: ids, allowNone: true });
  }
  return { customization: { ingredientCategories: out }, defaults, reducible };
}
for (const it of items) {
  const itemId = `${cfg.id}-${slug(it.name)}`, position = order.indexOf(it.category);
  const first = it.versions.find(v => v.code === it.defaultCode) ?? it.versions[0];
  const rec = { id: itemId, name: it.name, image: "/logo.svg", category: it.category, categories: [it.category], servingType: "single",
    navigationCategories: [{ label: it.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuItems.length, source: source([it.key], nsOf(first)) };
  entries.push({ id: itemId, kind: "item", keys: [`src:${it.key}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  const multi = it.versions.length > 1, vid = (v) => `${itemId}-${slug(v.label)}`;
  if (multi) {
    rec.variants = it.versions.map(v => { entries.push({ id: vid(v), kind: "variant", keys: [`${itemId}/variant-source:${v.code}`, `${itemId}/variant:${norm(v.label)}`] });
      return { id: vid(v), label: v.label, image: "/logo.svg", categories: [it.category], nutrition: panel(v.n),
        ...(v.estimated.length ? { nutritionEstimated: true, estimateNote: v.estimated[0] } : {}), source: source([v.code], nsOf(v)) }; });
    rec.defaultVariantId = vid(first);
  } else if (first.estimated.length) { rec.nutritionEstimated = true; rec.estimateNote = first.estimated[0]; }
  const per = it.versions.map(v => ({ v, c: v.tabs.length ? customization(v.tabs) : null, info: v.informational.map(infoRecord) }));
  const reducible = new Set();
  if (per.some(x => x.c)) {
    editItems++;
    if (multi) { rec.customizationByVariantId = {}; rec.ingredientsByVariantId = {};
      for (const { v, c } of per) { rec.customizationByVariantId[vid(v)] = c?.customization ?? { ingredientCategories: [] }; rec.ingredientsByVariantId[vid(v)] = c?.defaults ?? [];
        if (it.reduceEstimate && (v.reduce ?? true)) for (const id of c?.reducible ?? []) reducible.add(id); } }
    else if (it.reduceEstimate) for (const id of per[0].c.reducible) reducible.add(id);
    const c0 = per.find(x => x.v === first).c ?? per[0].c;
    if (c0) { rec.customization = c0.customization; if (c0.defaults.length) rec.ingredients = c0.defaults; }
  }
  const info = per.find(x => x.v === first).info;
  if (info.length) rec.informationalIngredients = info;
  if (reducible.size) rec.estimate = { whenReducedIds: [...reducible], note: it.estimateNote ?? cfg.partsRule.note };
  for (const x of per) x.v.defaultIds = x.c?.defaults ?? [];
  menuItems.push(rec);
  resultItems.push({ name: it.name, category: it.category,
    variants: it.versions.map(v => ({ label: multi ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from, estimated: v.estimated[0],
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: "L1", method: v.method, source: v.from }])) })),
    edits: first.tabs.length ? Object.fromEntries(first.tabs.map(t => [t.name, t.parts.map(p => p.label)])) : undefined });
}

// ---- 7. Kids Meal: a small cheese or one-topping pizza + a kids drink.
{ const K = cfg.kidsMeal, rid = (n) => menuItems.find(i => i.name === n);
  const smallOf = (n) => { const r = rid(n); return { itemId: r.id, variantId: r.variants.find(v => /^Small/.test(v.label)).id }; };
  const pizzaOpts = K.pizzas.map(([, n]) => smallOf(n)), drinkOpts = K.drinks.map(n => ({ itemId: rid(n).id }));
  const n = sumPanels([rid(K.pizzas[0][1]).variants.find(v => v.id === pizzaOpts[0].variantId).nutrition, rid(K.drinks[0]).nutrition].map(x => ({ ...Object.fromEntries(NUTRIENTS.map(k => [k, null])), ...x })));
  const itemId = `${cfg.id}-kids-meal`;
  menuItems.push({ id: itemId, name: "Kids Meal", image: "/logo.svg", category: "Kids Meal", categories: ["Kids Meal"], servingType: "single", portionScope: "individual",
    navigationCategories: [{ label: "Kids Meal", order: order.indexOf("Kids Meal"), itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(n), defaultOrder: menuItems.length,
    bundle: { slots: [{ id: "s1", label: "Pizza", kind: "choice", options: pizzaOpts, defaultItemIds: [pizzaOpts[0].itemId] }, { id: "s2", label: "Drink", kind: "choice", options: drinkOpts, defaultItemIds: [drinkOpts[0].itemId] }] },
    source: source(["Kids Meal"], { method: "calculated", url: SITE, retrievedAt: EV.store.retrievedAt, panel: "sum of default contents", matchedBy: "bundle slots" }) });
  entries.push({ id: itemId, kind: "item", keys: ["src:kids-meal", "name:kids meal/kids meal"] });
  resultItems.push({ name: "Kids Meal", category: "Kids Meal", bundle: true, total: { calories: round2(n.calories), rounded: label.calories(n.calories), method: "calculated: small cheese pizza + milk" },
    slots: [{ label: "Pizza", options: K.pizzas.map(x => `${x[0]} (Small ${x[1]})`) }, { label: "Drink", options: K.drinks }] }); }

// ---- 8. Built-in checks every run.
const builtIn = [...checks.builtIn, ...bundleTotalErrors(menuItems), ...portionErrors(ingredientRecords, () => null)];
if (menuItems.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");
// The card equals crust + default parts wherever the card is the sum (pizzas kept as "sum", The MOD Salad).
for (const it of items.filter(i => i.pizza || i.name === S.byo.name)) for (const v of it.versions) {
  if (v.estimated.some(e => e === cfg.partsRule.note)) continue;
  const fixed = it.pizza ? crustOf(it.versions.indexOf(v) >= 0 ? Object.keys(cfg.crusts).find(k => cfg.crusts[k].label === v.label) : null).n.calories : 0;
  const sum = round2(fixed + v.defaultIds.reduce((a, id) => a + byId.get(id).nutrition.calories, 0));
  if (Math.abs(sum - round2(v.n.calories)) > 0.05) builtIn.push(`${it.name} ${v.label}: crust + defaults ${sum} vs card ${round2(v.n.calories)}`);
}
// Every store product is imported or explained.
const imported = new Set(items.map(i => i.name).concat(Object.keys(cfg.pizzas), ["Kids Meal"]));
for (const k of Object.keys(cfg.leftOut)) if (/\(table only\)$/.test(k)) imported.add(k);
const storeLeftOut = [...products.filter(p => !imported.has(p.name)).map(p => ({ name: p.name, why: cfg.leftOut[p.name] ?? null })),
  ...Object.entries(cfg.leftOut).filter(([k]) => /\(table only\)$/.test(k)).map(([name, why]) => ({ name, why }))];
if (storeLeftOut.some(x => !x.why)) builtIn.push(`store products neither imported nor explained: ${storeLeftOut.filter(x => !x.why).map(x => x.name).join(", ")}`);
// Table rows not used (listed in the review).
// (Part rows are per-serving references: parts use the ordering site's per-size numbers, so only whole items are listed.)
const tableOnly = EV.table.sections.filter(s => ["Pizza", "Salad", "More Stuff", "Beverage", "Desserts"].includes(secTitle(s)))
  .flatMap(s => s.rows.filter(r => !used.table.has(r)).map(r => `${secTitle(s)}: ${r.name} ${r.values.calories?.raw}`));

const gaps = [
  { name: "Protein, carbs and fat", reasons: [cfg.sourceRule], level: 1 },
  { name: "Thin and thick crusts", reasons: [cfg.crustEstimateNote], level: 1 },
  { name: "Signature pizzas", reasons: [cfg.partsRule.rule], level: 1 },
  { name: "Salads", reasons: [S.rule], level: 1 },
  { name: "Buffalo sauce", reasons: [cfg.buffalo], level: 1 },
  { name: "Beef with Peppers and Onions", reasons: ["new topping: MOD prints its calories per size (105 on an 11-inch) but no protein, carbs or fat anywhere, so it is not offered as an add-on (it would add calories with no macros)"], level: 2 },
  { name: "Drinks and packets with calories only", reasons: ["Barq's, Boylan's, San Pellegrino, milk, chocolate milk, apple juice, water, Apple CinnaMOD and the parmesan packet: MOD prints calories only and they are not in the packaged-drinks reference yet"], level: 2 },
];
const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `MOD Pizza nutrition (calories, August 2026) and ordering site store ${EV.store.store}; protein, carbs and fat from MOD's own 2025 and 2023 nutrition pages. Trial import, not published.`,
    lastUpdated: EV.table.retrievedAt, description: "Trial import: pizzas by crust built from MOD's per-size parts, signature pizzas, salads, garlic bread, desserts, drinks and the kids meal. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: SITE },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 9. Result + review.
const singles = resultItems.filter(i => !i.bundle), variantRows = singles.flatMap(i => i.variants), score = scoreOf(variantRows);
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(),
  evidenceRetrievedAt: { table: EV.table.retrievedAt, store: EV.store.retrievedAt, archive: EV.archive.retrievedAt, fresh: EV.fresh.retrievedAt },
  sources: [
    { id: "mod-nutrition-2026-08", what: `modpizza.com/nutrition (Updated ${EV.table.updated}): calories`, url: EV.table.url },
    { id: `mod-store-${EV.store.store}`, what: cfg.app.storeLabel, url: EV.store.url },
    { id: "mod-nutrition-2025-08", what: `modpizza.com/nutrition, Updated ${EV.archive.updated}, Internet Archive copy ${EV.archive.archivedAt}`, url: EV.archive.archiveUrl },
    { id: "mod-fresh-2023-07", what: `modpizza.com/mod-fresh-nutrition (Updated ${EV.fresh.updated})`, url: EV.fresh.url }],
  score: { ...score, items: singles.length, bundles: 1, sizes: variantRows.length, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems },
  checks: { signature: checks.signature, salads: checks.salads, fatDashAsZero: [...new Set(fatZero)], builtIn, appErrors: errors }, tableOnly, storeLeftOut, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");
const cat = (c) => resultItems.filter(i => i.category === c);
const shown = (name, v) => { const it = items.find(i => i.name === name), x = v ? it.versions.find(y => y.label === v) : it.versions.find(y => y.code === it.defaultCode) ?? it.versions[0];
  return `${label.calories(x.n.calories)} cal, ${known(x.n.protein) ? label.gram(x.n.protein) : "–"} g protein, ${known(x.n.carbs) ? label.gram(x.n.carbs) : "–"} g carbs, ${known(x.n.totalFat) ? label.fat(x.n.totalFat) : "–"} g fat`; };
const md = [
  `# MOD Pizza trial import`, "",
  `Calories from MOD's nutrition page (${EV.table.url}, "Updated ${EV.table.updated}") and the ordering site, store ${EV.store.store} (${EV.store.url}), read ${EV.store.retrievedAt.slice(0, 10)}. Protein, carbs, fat and the rest from MOD's own last full panels: the nutrition page "Updated ${EV.archive.updated}" (Internet Archive copy ${EV.archive.archivedAt}: ${EV.archive.archiveUrl}) and the MOD Fresh Nutrition page "Updated ${EV.fresh.updated}" (${EV.fresh.url}).`, "",
  `## Score`, "",
  `- ${singles.length} items in ${variantRows.length} versions + 1 bundle (Kids Meal): ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  ...order.map(c => `  - ${c}: ${cat(c).length} items, ${cat(c).reduce((a, i) => a + (i.variants?.length ?? 1), 0)} versions`),
  `- Edits on ${editItems} items (${ingredientRecords.length} ingredient records).`, "",
  `## Rules`, "", `- ${cfg.sourceRule}`, `- Crusts: ${cfg.crustEstimateNote} Cauliflower and gluten-friendly are exact (MOD's 2023 panels at today's calories).`,
  `- Parts: MOD's ordering site prints every part per size as Light / Regular / Extra (Light is half, Extra is 1.5x). Each part's panel is MOD's per-serving panel scaled to that number.`,
  `- ${cfg.partsRule.rule}`, `- ${S.rule}`, `- ${cfg.buffalo}`, `- ${cfg.seasoningNote}`, ...Object.values(cfg.pizzas).filter(p => p.why).map(p => `- ${p.why}`), `- ${S.byo.why}`, `- ${cfg.garlicBread.why}`, `- ${cfg.kidsMeal.why}`, "",
  `## Signature pizzas (Regular 11" thin): MOD's printed total vs crust + parts`, "",
  ...checks.signature.map(x => `- ${x.name}: printed ${x.printed}, parts ${x.sum} (${x.result}); card = ${x.kept}${x.k ? `, parts x ${x.k}; removals ${x.sum < x.printed ? "Estimated" : "skipped"}` : ", removals exact"}`), "",
  `## Salads: card vs listed parts`, "", ...checks.salads.map(x => `- ${x.name} ${x.size}: card ${x.card}, parts ${x.parts}: removals ${x.removals}`), "",
  `## Examples (as shown)`, "", ...["The MOD", "Maddy's Favorite", "OG Pepperoni", "Carnivore", "Caesar", "Cheesy Garlic Bread"].map(n => `- ${n}: ${shown(n)}`), "",
  `## Fat dashes counted as 0`, "", `${[...new Set(fatZero)].join("; ")}.`, "",
  `## Checks`, "", `- Built-in: ${builtIn.length ? builtIn.join("; ") : "all pass"}.`, `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Notes`, "", ...notes.map(x => `- ${x}`), "",
  `## Left out`, "", ...storeLeftOut.map(x => `- ${x.name}: ${x.why}`), `- Add-ons with no panel, not offered: ${[...calOnlyLeftOut].join(", ") || "none"}.`, `- Table rows on neither store's menu (toppings for desserts, or Mega Cookie above): ${tableOnly.join("; ")}.`, "",
  `## Known gaps`, "", ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${singles.length} + 1 bundle (${variantRows.length} versions; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); edits on ${editItems}, ${ingredientRecords.length} records`);
console.log(`signature: ${checks.signature.map(x => `${x.name} ${x.kept}`).join(", ")}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
