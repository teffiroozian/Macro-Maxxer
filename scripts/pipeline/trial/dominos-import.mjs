// Domino's reader for the trial import engine. Usage: node scripts/pipeline/trial/dominos-import.mjs [--stage]
// Reads staging/dominos/import.config.json + saved evidence (capture-dominos.mjs). Writes staging/dominos/trial/.
// With --stage it adds Domino's to the dev-only staged preview. Publishes nothing.
//
// Sources:
//   L1 PDF        "Domino's Nutrition Guide", October 2026, the "Nutrition details (PDF)" link on dominos.com/content/nutrition.
//                 Pizzas per part (crust, seasoning, each sauce, cheese, each topping) per serving, one table per size and
//                 crust; specialty pizzas per serving (Hand Tossed only); sides per serving ("4 pieces", "1 cup").
//   store menu    order.dominos.com, store #1100 (Ann Arbor): which sizes, crusts and products the store sells, each
//                 version's default build (the specialty recipes), the toppings, sauces and dipping cups offered.
//
// Shape: one item = one whole pizza (servings x their denominator); sizes and crusts are versions (config.servingModel).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { drinkVersions } from "./packaged-drinks.mjs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, isConflict, scale, minus, sumPanels, bundleTotalErrors, portionErrors, scoreOf, cellNumber } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/dominos");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const pdfEv = read("pdf"), storeEv = read("store"), M = storeEv.menu;
// Products only other stores sell (config.sources.otherStores): added when the sampled store lacks them.
for (const o of Object.values(read("otherStores").stores)) {
  for (const [k, v] of Object.entries(o.products)) M.Products[k] ??= v;
  for (const [k, v] of Object.entries(o.variants)) M.Variants[k] ??= v;
}
const SITE = cfg.app.storeUrl, PZ = cfg.pizza;
const SIDES = "Sandwiches, Pasta, Chicken & Sides";

// ---- 0. Evidence lookups. A '<1' cell counts as 0 (cellNumber); any other unprinted number is null.
const clean = (s) => norm(String(s).replace(/\(Serving Size is [^)]*\)|\(Hand Tossed Only\)/g, "").replace(/[*™'’]/g, ""));
const pdfUsed = new Set();
const nOf = (r) => Object.fromEntries(NUTRIENTS.map(k => [k, cellNumber(r.values[k])]));
function findRow(table, section, name) {
  const hits = pdfEv.rows.filter(r => r.table === table && (!section || (r.section ?? "").startsWith(section)) && clean(r.name) === clean(name));
  if (hits.length > 1) throw new Error(`PDF: "${name}" is ambiguous in ${table} / ${section}`);
  return hits[0] ?? null;
}
const use = (r) => { pdfUsed.add(r.id); return nOf(r); };
const den = (table) => Number(/1\/(\d)/.exec(pdfEv.tables.find(t => t.title === table).serving)[1]);
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
const codes = (s) => String(s ?? "").split(",").filter(Boolean).map(x => { const [c, q] = x.split("="); return [c, q === undefined ? 1 : Number(q)]; });
const product = (code) => { const p = M.Products[code]; if (!p) throw new Error(`store menu has no product ${code}`); return p; };
const flavorOrder = (f) => f === "DOMINO" ? 0 : Number(M.Flavors.Pizza[f]?.SortSeq ?? 99);
const sizeOrder = ["PERS", "10", "12", "14", "16"];
const versionsOf = (code) => product(code).Variants.map(id => { const v = M.Variants[id];
  return { code: id, crust: v.FlavorCode, size: v.SizeCode, recipe: codes(v.Tags.DefaultToppings), available: new Set(codes(v.AvailableToppings ?? product(code).AvailableToppings).map(([c]) => c)),
    label: v.FlavorCode === "DOMINO" ? "Personal" : `${PZ.crusts[v.FlavorCode].label} · ${PZ.sizes[v.SizeCode]}` }; })
  .sort((a, b) => flavorOrder(a.crust) - flavorOrder(b.crust) || sizeOrder.indexOf(a.size) - sizeOrder.indexOf(b.size));

// ---- 1. Pizza parts for one version: crust, seasonings, sauce, cheese, toppings, each a whole-pizza panel.
const SAUCES = new Set(Object.keys(PZ.sauces)), SEASON = new Set(Object.keys(PZ.seasonings));
const tableOf = (crust, size) => { const t = PZ.tables[`${crust}|${size}`]; if (!t) throw new Error(`no PDF table for ${crust} ${size}`); return t; };
function partRow(table, role, code, cheeseSection) {
  if (role === "crust") return findRow(table, "CRUST", PZ.crusts[code].row);
  if (role === "seasoning") { for (const s of PZ.seasonings[code].rows) { const [sec, name] = s.split("|"); const r = findRow(table, sec, name); if (r) return r; } return null; }
  if (role === "sauce") return findRow(table, "SAUCE", PZ.sauces[code].row);
  if (role === "cheese") { for (const n of PZ.cheese.regular) { const r = findRow(table, cheeseSection, n); if (r) return r; } return null; }
  for (const sec of [PZ.toppingSection, ...PZ.toppingSectionsAlso]) { const r = findRow(table, sec, PZ.toppings[code]); if (r) return r; }
  return null;
}
const roleOf = (c) => c === "C" ? "cheese" : SAUCES.has(c) ? "sauce" : SEASON.has(c) ? "seasoning" : PZ.toppings[c] ? "topping" : null;
const labelOf = (role, c) => role === "cheese" ? PZ.cheese.label : role === "sauce" ? PZ.sauces[c].label : role === "seasoning" ? PZ.seasonings[c].label : M.Toppings.Pizza[c]?.Name ?? PZ.toppings[c].replace("*", "");
const hasToppings = (recipe) => recipe.some(([c]) => roleOf(c) === "topping");
// cheeseMode: "only" (a cheese-only pizza) or "with" (a pizza with other toppings): Domino's prints the two amounts apart.
function buildParts(crust, size, recipe, cheeseMode) {
  const table = tableOf(crust, size), k = den(table), W = (r) => scale(use(r), k);
  const cheeseSection = cheeseMode === "only" ? PZ.cheese.only : PZ.cheese.with;
  const crustRow = partRow(table, "crust", crust);
  const parts = [{ role: "crust", code: crust, label: `${PZ.crusts[crust].label} crust`, n: W(crustRow), from: `PDF "${table}" ${crustRow.name} x ${k}` }];
  const missing = [];
  for (const [c, q] of recipe) {
    const role = roleOf(c);
    if (!role) { missing.push(`${c} (not a known option)`); continue; }
    const r = partRow(table, role, c, cheeseSection);
    if (!r) { missing.push(`${labelOf(role, c)} (no row in "${table}")`); continue; }
    let n = W(r), from = `PDF "${table}" ${r.section.split(" (")[0]} ${r.name} x ${k}`, calculated = false;
    if (role === "cheese" && q !== 1) { // Extra cheese: the cheese table's own Extra row, or (Domino™) regular + the Extra Cheese topping row
      const x = findRow(table, cheeseSection, PZ.cheese.extra) ?? findRow(table, PZ.toppingSection, PZ.cheese.extraTopping);
      if (!x) { missing.push(`Extra cheese (no row in "${table}")`); continue; }
      n = x.section.startsWith(PZ.toppingSection) ? sumPanels([n, W(x)]) : W(x); from = `PDF "${table}" ${x.section.split(" (")[0]} ${x.name} x ${k}`;
    } else if (q !== 1) { n = scale(n, q); from += ` x ${q}`; calculated = true; } // "1.5" (extra) in a store recipe: 1.5 servings
    parts.push({ role, code: c, label: labelOf(role, c), quantity: q, n, from, calculated, row: r });
  }
  return { table, k, parts, missing, n: sumPanels(parts.map(p => p.n)) };
}
// The cheese table's Light / Regular / Extra for a version, as whole-pizza panels (for the Cheese edit).
function cheesePortions(table, cheeseMode) {
  const k = den(table), sec = cheeseMode === "only" ? PZ.cheese.only : PZ.cheese.with;
  const reg = PZ.cheese.regular.map(n => findRow(table, sec, n)).find(Boolean);
  const light = findRow(table, sec, PZ.cheese.light), extra = findRow(table, sec, PZ.cheese.extra);
  const extraTop = !extra ? findRow(table, PZ.toppingSection, PZ.cheese.extraTopping) : null;
  return { 1: scale(use(reg), k), 0.5: light ? scale(use(light), k) : null,
    2: extra ? scale(use(extra), k) : extraTop ? sumPanels([scale(nOf(reg), k), scale(use(extraTop), k)]) : null,
    notes: { light: light ? `${light.section.split(" (")[0]} ${light.name}` : null, extra: extra ? `${extra.section.split(" (")[0]} ${extra.name}` : extraTop ? `regular + ${extraTop.name} (1-topping row)` : null } };
}

// ---- 2. Items. Each has versions; each version a card panel, its source line and its edits.
const scaledNotes = [];
const items = [], checks = { specialty: [], builtIn: [], noEdits: [] }, calculatedNotes = [], conflicts = [], versionGaps = [];
const pizzaVersions = versionsOf(PZ.pizzaProduct);
function editsFor(v, built, cheeseMode, { toppingAddOns, minToppings, sauceSwap, cheesePortion }) {
  const tabs = [];
  const seasonings = built.parts.filter(p => p.role === "seasoning");
  if (seasonings.length) tabs.push({ name: "Crust", parts: seasonings.map(p => ({ ...p, kind: "default" })) });
  const cheese = built.parts.find(p => p.role === "cheese");
  if (cheese) {
    const portions = cheesePortion ? cheesePortions(built.table, cheeseMode) : null;
    tabs.push({ name: "Cheese", parts: [{ ...cheese, kind: "default", portions: portions && cheese.quantity === 1 ? portions : null }] });
  }
  const sauce = built.parts.find(p => p.role === "sauce");
  if (sauceSwap) {
    const opts = Object.keys(PZ.sauces).filter(c => v.available.has(c)).map(c => { const r = partRow(built.table, "sauce", c); return r ? { role: "sauce", code: c, label: PZ.sauces[c].label, n: scale(use(r), built.k), from: `PDF "${built.table}" SAUCE ${r.name} x ${built.k}`, picked: sauce?.code === c } : null; }).filter(Boolean);
    tabs.push({ name: "Sauce", choice: true, parts: opts.map(o => ({ ...o, kind: "choice" })) });
  } else if (sauce) tabs.push({ name: "Sauce", parts: [{ ...sauce, kind: "default" }] });
  const defaults = built.parts.filter(p => p.role === "topping").map(p => ({ ...p, kind: "default" }));
  const addOns = toppingAddOns ? Object.keys(PZ.toppings).filter(c => v.available.has(c) && !defaults.some(d => d.code === c)).map(c => {
    const r = partRow(built.table, "topping", c); if (!r) { versionGaps.push(`${built.table}: ${labelOf("topping", c)} offered by the store but not printed`); return null; }
    return { role: "topping", code: c, label: labelOf("topping", c), n: scale(use(r), built.k), from: `PDF "${built.table}" ${r.name} x ${built.k}`, kind: "add-on" }; }).filter(Boolean) : [];
  if (defaults.length || addOns.length) tabs.push({ name: "Toppings", min: minToppings ?? 0, parts: [...defaults, ...addOns] });
  return tabs;
}
const pizzaVersion = (v, cheeseMode, recipe, opts) => {
  const built = buildParts(v.crust, v.size, recipe, cheeseMode);
  if (built.missing.length) throw new Error(`${v.label}: ${built.missing.join(", ")}`);
  return { label: v.label, code: v.code, n: built.n, from: `calculated: sum of PDF parts (${built.parts.map(p => p.label).join(", ")}), each serving x ${built.k}`, method: "calculated",
    parts: built.parts, table: built.table, crust: v.crust, tabs: editsFor(v, built, cheeseMode, opts) };
};

// Slices: the guide's serving for the crust and size table, when it's a real cut (1/8, 1/6); otherwise none.
const sliceCount = (table, crust) => { if (PZ.slices.noSliceCrusts.includes(crust)) return null; const d = table ? den(table) : null; return d && PZ.slices.cuts.includes(d) ? d : null; };
// Estimate rules the app applies: a custom pizza from N toppings up (each topping counts its 1-topping amount),
// a specialty pizza once edited (its toppings share Domino's printed total), a specialty on a non-Hand Tossed crust always.
const customEstimate = { minToppings: PZ.estimate.customMinToppings, toppingTab: "Toppings", note: PZ.estimate.customNote };
const specialtyEstimate = { whenEdited: true, note: PZ.estimate.specialtyNote };
// 2a. Cheese Pizza and Pizza (Build Your Pizza), Domino™.
const cheeseModeOf = (recipe) => hasToppings(recipe) ? "with" : "only";
items.push({ name: "Cheese Pizza", category: "Build Your Pizza", key: `${PZ.pizzaProduct}/cheese`, defaultCode: PZ.defaultVersion,
  versions: pizzaVersions.map(v => pizzaVersion(v, cheeseModeOf(v.recipe), v.recipe, { sauceSwap: true, cheesePortion: true, toppingAddOns: false })) });
items.push({ name: "Pizza", category: "Build Your Pizza", key: PZ.pizzaProduct, defaultCode: PZ.defaultVersion,
  versions: pizzaVersions.map(v => pizzaVersion(v, "with", [...v.recipe, [PZ.byoDefaultTopping, 1]], { sauceSwap: true, cheesePortion: true, toppingAddOns: true, minToppings: 1 })), estimate: customEstimate });
const domino = versionsOf(PZ.dominoProduct);
items.push({ name: product(PZ.dominoProduct).Name, category: "Build Your Own Domino™", key: PZ.dominoProduct,
  versions: domino.map(v => ({ ...pizzaVersion(v, cheeseModeOf(v.recipe), v.recipe, { sauceSwap: true, cheesePortion: true, toppingAddOns: true, minToppings: 1 }), label: "Personal" })), estimate: customEstimate });

// 2b. Specialty pizzas: printed Hand Tossed totals, checked against the build; other crusts adjusted part by part.
const htRecipe = (code, size) => (versionsOf(code).find(v => v.crust === "HANDTOSS" && v.size === size) ?? versionsOf(code).find(v => v.crust === "HANDTOSS" && v.size === "14")).recipe;
for (const s of cfg.specialty) {
  const vs = versionsOf(s.code), name = product(s.code).Name;
  const printed = {}, htBuilt = {};
  for (const [size, sz] of Object.entries(cfg.specialtySizes)) {
    const r = pdfEv.rows.find(x => x.page === cfg.pdf.specialtyPage && clean(x.name) === clean(s.pdf) && x.servingSize.split(" ")[0] === sz);
    if (!r) throw new Error(`PDF: no specialty row ${s.pdf} ${sz}`);
    const k = Number(/1\/(\d)/.exec(r.servingSize)[1]);
    htBuilt[size] = buildParts("HANDTOSS", size, htRecipe(s.code, size), "with");
    printed[size] = { n: scale(nOf(r), k), k, row: r, serving: r.servingSize };
    const sum = htBuilt[size].n.calories, p = printed[size].n.calories;
    printed[size].keep = isConflict(sum, p) ? "printed" : "sum";
    if (vs.some(v => v.size === size)) pdfUsed.add(r.id);
    checks.specialty.push({ name, size: PZ.sizes[size], printed: p, perServing: r.values.calories.value, serving: r.servingSize, sum: round2(sum), result: compareCalories(p, label.calories(sum)), kept: printed[size].keep });
  }
  const versions = vs.map(v => {
    const built = buildParts(v.crust, v.size, v.recipe, "with");
    if (built.missing.length) throw new Error(`${name} ${v.label}: ${built.missing.join(", ")}`);
    const pr = printed[v.size];
    let n, from, method;
    if (v.crust === "HANDTOSS") {
      if (pr.keep === "sum") { n = built.n; from = `calculated: sum of PDF parts, agrees with the printed ${pr.n.calories} (${pr.serving} x ${pr.k})`; method = "calculated"; }
      else { n = pr.n; from = `PDF specialty table: ${pr.row.values.calories.value} cal per ${pr.serving.replace(/^\w+ /, "")} x ${pr.k}`; method = "published"; }
    } else {
      const base = pr.keep === "sum" ? null : pr.n;
      n = base ? Object.fromEntries(NUTRIENTS.map(x => [x, known(base[x]) && known(built.n[x]) && known(htBuilt[v.size].n[x]) ? round2(base[x] + built.n[x] - htBuilt[v.size].n[x]) : null])) : built.n;
      from = base ? `calculated: printed Hand Tossed ${PZ.sizes[v.size]} ${round2(base.calories)}, adjusted part by part for ${PZ.crusts[v.crust].label} (${round2(built.n.calories - htBuilt[v.size].n.calories)} cal)` : "calculated: sum of PDF parts";
      method = "calculated";
    }
    // Edits: every part can come off; cheese and toppings share what the card leaves after crust, seasoning and sauce.
    const fixed = built.parts.filter(p => ["crust", "seasoning", "sauce"].includes(p.role)), shared = built.parts.filter(p => ["cheese", "topping"].includes(p.role));
    // Each nutrient on its own: k = (card - crust - seasoning - sauce) / (sum of cheese and toppings), never below 0.
    const fixedSum = sumPanels(fixed.map(p => p.n)), sharedSum = sumPanels(shared.map(p => p.n));
    const kOf = Object.fromEntries(NUTRIENTS.map(x => [x, known(n[x]) && known(fixedSum[x]) && sharedSum[x] > 0 ? Math.max(0, (n[x] - fixedSum[x]) / sharedSum[x]) : 0]));
    const kShare = kOf.calories;
    const scaled = shared.map(p => ({ ...p, n: Object.fromEntries(NUTRIENTS.map(x => [x, known(p.n[x]) ? round2(p.n[x] * kOf[x]) : null])), from: `${p.from}, x ${round2(kShare)} (share of the card)`, calculated: true }));
    const left = minus(n, sumPanels([...fixed.filter(p => p.role !== "crust"), ...scaled].map(p => p.n)));
    const bad = NUTRIENTS.filter(x => known(left[x]) && left[x] < -0.5);
    let tabs = [];
    if (kShare > 0 && !bad.length) {
      const seasonings = fixed.filter(p => p.role === "seasoning"), sauce = fixed.filter(p => p.role === "sauce");
      if (seasonings.length) tabs.push({ name: "Crust", parts: seasonings.map(p => ({ ...p, kind: "default" })) });
      if (scaled.some(p => p.role === "cheese")) tabs.push({ name: "Cheese", parts: scaled.filter(p => p.role === "cheese").map(p => ({ ...p, kind: "default" })) });
      if (sauce.length) tabs.push({ name: "Sauce", parts: sauce.map(p => ({ ...p, kind: "default" })) });
      tabs.push({ name: "Toppings", parts: scaled.filter(p => p.role === "topping").map(p => ({ ...p, kind: "default" })) });
    } else checks.noEdits.push(`${name} ${v.label}: removing every part would leave ${bad.join(", ") || "a negative share"} below zero; no edits`);
    calculatedNotes.push({ name, version: v.label, kShare: round2(kShare) });
    return { label: v.label, code: v.code, n, from, method, estimated: v.crust !== "HANDTOSS", crust: v.crust, parts: built.parts, table: built.table, tabs, crustPart: built.parts[0], editTotal: sumPanels([built.parts[0], ...fixed.filter(p => p.role !== "crust"), ...scaled].map(p => p.n)) };
  });
  items.push({ name, category: "Specialty Pizzas", key: s.code, defaultCode: product(s.code).Tags.DefaultVariant, versions, specialty: true, estimate: specialtyEstimate });
}

// 2c. Sides, chicken, desserts, pasta, sandwiches, salads.
const cupRow = (code) => { const r = findRow(SIDES, "DIPPING CUPS", cfg.cups[code]); if (!r) throw new Error(`PDF: no dipping cup ${cfg.cups[code]}`); return r; };
const dressing = (code) => { const d = cfg.dressings[code]; const rs = d.rows.map(n => findRow(SIDES, "SALAD DRESSINGS", n));
  const best = rs.reduce((a, b) => (nOf(b).calories > nOf(a).calories ? b : a)); return { label: d.label, n: use(best), from: `PDF "${best.name}" (higher of ${rs.map(r => `${r.name} ${r.values.calories.value}`).join(" / ")})`, row: best, rows: rs }; };
const supplierNotes = Object.keys(cfg.dressings).filter(k => k !== "rule").map(k => { const d = dressing(k); return `${d.label}: ${d.row.name} (${d.n.calories} cal) over ${d.rows.filter(r => r !== d.row).map(r => `${r.name} (${r.values.calories.value} cal)`).join(", ")}`; });
for (const s of cfg.sides) {
  const p = product(s.code), name = s.name ?? p.Name;
  const cups = s.cups ? (p.AvailableSides ?? "").split(",").filter(c => cfg.cups[c]).map(c => { const r = cupRow(c); return { role: "cup", code: c, label: `${cfg.cups[c]} Dipping Cup`, n: use(r), from: `PDF DIPPING CUPS ${r.name} (1 cup)`, kind: "add-on" }; }) : [];
  const tabs = [];
  if (s.included) for (const [cup] of s.included) { const code = Object.keys(cfg.cups).find(c => cfg.cups[c] === cup); const r = cupRow(code);
    tabs.push({ name: "Included", parts: [{ role: "cup", code, label: `${cup} Dipping Cup`, n: use(r), from: `PDF DIPPING CUPS ${r.name} (1 cup, included)`, kind: "default" }] }); }
  if (s.dressing) tabs.push({ name: "Dressing", choice: true, parts: Object.keys(cfg.dressings).filter(k => k !== "rule").map(k => { const d = dressing(k); return { role: "dressing", code: k, label: d.label, n: d.n, from: d.from, kind: "choice", picked: k === s.dressing }; }) });
  if (cups.length) tabs.push({ name: "Dipping Cups", parts: cups });
  const included = tabs.flatMap(t => t.parts.filter(x => x.kind === "default" || x.picked));
  let versions;
  if (s.parts) {
    const ps = s.parts.map(([n, q]) => { const r = findRow(SIDES, "DESSERTS", n); return { label: r.name, quantity: q, n: scale(use(r), q), from: `${q} x PDF "${r.name}" (${r.servingSize})` }; });
    versions = [{ label: name, code: p.Variants[0], n: sumPanels(ps.map(x => x.n)), from: `calculated: ${ps.map(x => x.from).join(" + ")}`, method: "calculated", tabs }];
  } else {
    const r = findRow(SIDES, s.section, s.pdf); if (!r) throw new Error(`PDF: no row ${s.pdf}`);
    versions = p.Variants.map(code => {
      const count = s.counts[code]; if (count === undefined) throw new Error(`${name}: no count for ${code}`);
      const k = count / s.per, base = scale(use(r), k);
      const n = sumPanels([base, ...included.map(x => x.n)]);
      const vLabel = p.Variants.length > 1 ? M.Sizes[p.ProductType === "Wings" ? "Wings" : p.ProductType === "Bread" ? "Bread" : "Dessert"]?.[M.Variants[code].SizeCode]?.Name ?? `${count}` : name;
      const exact = Number.isInteger(k) && s.per !== 0.5 ? `${k} x ` : "";
      const from = `PDF "${r.name}" (${r.servingSize}) x ${round2(k)}${included.length ? ` + ${included.map(x => x.label).join(" + ")}` : ""}`;
      if (!Number.isInteger(k)) scaledNotes.push(`${name}${p.Variants.length > 1 ? ` (${vLabel})` : ""}: the guide prints ${r.servingSize}, Domino's sells ${count} pieces: ${round2(k)} x the serving`);
      return { label: vLabel, code, n, base, from: (exact || included.length || k !== 1) ? `calculated: ${from}` : `PDF "${r.name}" (${r.servingSize})`, method: k === 1 && !included.length ? "published" : "calculated", tabs };
    });
  }
  items.push({ name, category: s.category, key: s.code, versions, defaultCode: p.Variants[0] });
}
// 2d. Extras: dipping cups and dressings sold alone.
for (const [pc, cup] of Object.entries(cfg.cupProducts)) { const r = cupRow(cup); items.push({ name: product(pc).Name, category: "Extras", key: pc, versions: [{ label: product(pc).Name, code: product(pc).Variants[0], n: use(r), from: `PDF DIPPING CUPS "${r.name}" (1 cup)`, method: "published", tabs: [] }] }); }
for (const k of Object.keys(cfg.dressings).filter(k => k !== "rule")) { const d = dressing(k), pc = cfg.dressings[k].product;
  items.push({ name: product(pc).Name, category: "Extras", key: pc, versions: [{ label: product(pc).Name, code: product(pc).Variants[0], n: d.n, from: d.from, method: "published", tabs: [] }] }); }

// 2d. Drinks: Domino's prints none (its guide points to the label), so the maker's label from the shared
// packaged-drinks reference, sized to the bottle the store sells (the whole bottle).
const drinkNotes = [];
for (const d of cfg.packagedDrinks ?? []) {
  const p = product(d.code);
  const versions = drinkVersions(d, p.Variants, (code) => M.Variants[code].SizeCode, (code, x) => x.container.label);
  items.push({ name: p.Name, category: "Drinks", key: d.code, defaultCode: p.Variants[0], versions });
  for (const v of versions) drinkNotes.push(`${p.Name} ${v.label}: ${round2(v.n.calories)} cal (${v.method}; ${v.from}; ${v.url}, read ${v.retrievedAt})`);
}

// ---- 3. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE, ...extra }, nutrition, image } });
const nsOf = (v) => ({ method: v.method, url: v.url ?? pdfEv.url, linkedFrom: v.url ? "packaged-drinks reference (maker's label)" : pdfEv.linkedFrom, retrievedAt: v.retrievedAt ?? pdfEv.retrievedAt, provider: v.from, panel: v.from, matchedBy: "store menu product code + config row map" });
const menuItems = [], ingredientRecords = [], ingredientIds = new Set(), entries = [], editRules = {}, resultItems = [];
const expected = new Map();
let editItems = 0;
function record(ownerId, tab, p) {
  const id = `${ownerId}--${slug(tab.name)}-${slug(p.label)}${p.kind === "add-on" ? "-add-on" : ""}`;
  if (ingredientIds.has(id)) throw new Error(`duplicate ingredient ${id}`);
  const byCount = {};
  if (p.kind === "default") { byCount[0] = D(scale(p.n, -1)); if (p.portions) { if (p.portions[0.5]) byCount[0.5] = D(minus(p.portions[0.5], p.n)); if (p.portions[2]) byCount[2] = D(minus(p.portions[2], p.n)); } }
  else byCount[1] = D(p.n);
  const max = byCount[2] ? 2 : 1;
  ingredientRecords.push({ id, name: p.label, categories: [tab.name], nutrition: D(p.n), maxQuantity: max, defaultOrder: ingredientRecords.length, nutritionDeltaByCount: byCount,
    source: { trial: { level: "L1", calories: `${p.from}: ${round2(p.n.calories)} cal`, ...(byCount[0.5] ? { light: `${p.portions.notes.light}: ${round2(p.portions[0.5].calories)} cal` } : {}),
      ...(byCount[2] ? { extra: `${p.portions.notes.extra}: ${round2(p.portions[2].calories)} cal` } : {}), ...(p.calculated ? { method: "calculated" } : {}) } } });
  if (p.portions) expected.set(id, { light: p.portions[0.5] ? round2(p.portions[0.5].calories - p.n.calories) : null, extra: p.portions[2] ? round2(p.portions[2].calories - p.n.calories) : null });
  ingredientIds.add(id); entries.push({ id, kind: "ingredient", keys: [`${ownerId}/ingredient:${slug(tab.name)}:${p.code ?? slug(p.label)}${p.kind === "add-on" ? ":add-on" : ""}`] });
  return id;
}
function customization(ownerId, tabs) {
  const out = [], defaults = [];
  for (const t of tabs) {
    if (!t.parts.length) continue;
    const ruleId = `${cfg.id}-edits-${slug(t.name)}${t.choice ? "-choice" : ""}${t.min ? `-min-${t.min}` : ""}`;
    editRules[ruleId] = t.choice ? { maxQuantity: 1, allowNone: true } : t.min ? { minQuantity: t.min, maxQuantity: 30, allowNone: false } : { maxQuantity: 30, allowNone: true };
    const ids = t.parts.map(p => { const id = record(ownerId, t, p); if (p.kind === "default" || p.picked) defaults.push(id); return id; });
    out.push({ name: t.name, id: ruleId, ingredients: ids, allowNone: !t.min });
  }
  return out.length ? { customization: { ingredientCategories: out }, defaults } : null;
}
for (const it of items) {
  const itemId = `${cfg.id}-${slug(it.name)}`, position = order.indexOf(it.category);
  const first = it.versions.find(v => v.code === it.defaultCode) ?? it.versions[0];
  it.first = first;
  const rec = { id: itemId, name: it.name, image: "/logo.svg", category: it.category, categories: [it.category], servingType: "single",
    navigationCategories: [{ label: it.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuItems.length, source: source([it.key], {}, nsOf(first)) };
  entries.push({ id: itemId, kind: "item", keys: [`src:${it.key}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  const multi = it.versions.length > 1, vid = (v) => `${itemId}-${slug(v.label)}`;
  if (multi) {
    rec.variants = it.versions.map(v => { entries.push({ id: vid(v), kind: "variant", keys: [`${itemId}/variant-source:${v.code}`, `${itemId}/variant:${norm(v.label)}`] });
      const slices = sliceCount(v.table, v.crust);
      return { id: vid(v), label: v.label, image: "/logo.svg", categories: [it.category], nutrition: panel(v.n), ...(slices ? { slices } : {}), ...(v.estimated ? { nutritionEstimated: true, estimateNote: PZ.estimate.crustNote } : {}), source: source([v.code], {}, nsOf(v)) }; });
    rec.defaultVariantId = vid(first);
  }
  if (it.estimate) rec.estimate = it.estimate;
  if (cfg.app.ingredientEdits) {
    const shared = !multi || it.versions.every(v => v.tabs === it.versions[0].tabs);
    const per = shared ? [{ v: first, c: customization(itemId, first.tabs) }] : it.versions.map(v => ({ v, c: customization(vid(v), v.tabs) }));
    for (const x of per) x.v.defaults = x.c?.defaults ?? [];
    if (per.some(x => x.c)) {
      editItems++;
      if (!shared) { rec.customizationByVariantId = {}; rec.ingredientsByVariantId = {};
        for (const { v, c } of per) { rec.customizationByVariantId[vid(v)] = c?.customization ?? { ingredientCategories: [] }; rec.ingredientsByVariantId[vid(v)] = c?.defaults ?? []; } }
      const c0 = per.find(x => x.v === first)?.c ?? per[0].c;
      if (c0) { rec.customization = c0.customization; if (c0.defaults.length) rec.ingredients = c0.defaults; }
      if (shared) for (const v of it.versions) v.defaults = c0?.defaults ?? [];
    }
  }
  menuItems.push(rec);
  resultItems.push({ name: it.name, category: it.category,
    variants: it.versions.map(v => ({ label: multi ? v.label : undefined, storeCode: v.code, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: "L1", method: v.method, source: v.from }])) })),
    edits: it.versions[0].tabs?.length ? Object.fromEntries(it.versions[0].tabs.map(t => [t.name, t.parts.map(p => p.label)])) : undefined });
}

// ---- 4. Built-in checks every run.
const builtIn = [...checks.builtIn, ...bundleTotalErrors(menuItems), ...portionErrors(ingredientRecords, (g) => expected.get(g.id) ?? null)];
if (menuItems.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");
// The card equals the crust (pizzas) plus every default ingredient: what the item page shows before any edit is the card.
const recById = new Map(ingredientRecords.map(g => [g.id, g]));
for (const it of items) for (const v of it.versions) {
  if (!v.defaults?.length) continue;
  const fixed = v.parts?.[0]?.role === "crust" ? v.parts[0].n.calories : v.base?.calories;
  const sum = round2(fixed + v.defaults.reduce((a, id) => a + recById.get(id).nutrition.calories, 0));
  if (Math.abs(sum - round2(v.n.calories)) > 0.05) builtIn.push(`${it.name} ${v.label}: crust + defaults ${sum} vs card ${round2(v.n.calories)}`);
}
// Every topping the store offers on a pizza version is offered here (or reported).
for (const g of [...new Set(versionGaps)]) builtIn.push(`topping not printed: ${g}`);

// ---- 5. PDF rows not used, store products not used.
const notUsedWhy = (r) => cfg.pdfNotUsed.find(x => new RegExp(x.match).test(r.id))?.why ?? null;
const pdfOnly = pdfEv.rows.filter(r => !pdfUsed.has(r.id)).map(r => ({ id: r.id, name: r.name, table: r.table, calories: r.values.calories?.value ?? null, why: notUsedWhy(r) }));
const unexplained = pdfOnly.filter(p => !p.why);
if (unexplained.length) builtIn.push(`PDF rows neither used nor explained: ${unexplained.map(p => p.id).join(", ")}`);
const usedProducts = new Set(items.map(i => i.key.split("/")[0]));
const storeLeftOut = Object.keys(M.Products).filter(c => !usedProducts.has(c)).map(c => ({ code: c, name: M.Products[c].Name, why: cfg.leftOutProducts[c] ?? null }));
if (storeLeftOut.some(x => !x.why)) builtIn.push(`store products neither imported nor explained: ${storeLeftOut.filter(x => !x.why).map(x => x.code).join(", ")}`);

const gaps = [];
gaps.push({ name: "Specialty pizzas on crusts other than Hand Tossed", reasons: ["calculated: Domino's prints specialty totals for Hand Tossed only; other crusts are the printed Hand Tossed total adjusted part by part"], level: 1 });
gaps.push({ name: "Specialty pizza edits", reasons: [cfg.pizza.specialtyEdits], level: 1 });
gaps.push({ name: "Toppings beyond the first", reasons: ["Domino's prints each topping as on a 1-topping pizza and says more toppings change the numbers: each added topping uses its 1-topping number (can read a little high)"], level: 1 });
gaps.push({ name: "Light / Extra toppings and sauce", reasons: ["Domino's prints Light and Extra for cheese only: no Light/Extra for toppings or sauce"], level: 3 });
gaps.push({ name: "Drinks", reasons: ["Domino's publishes no drink numbers (the guide points to the package label): the maker's label from the shared packaged-drinks reference; 2-liter bottles are the label scaled to the whole bottle (calculated)"], level: 1 });
gaps.push({ name: "Slices", reasons: ["slice counts come from the guide serving (1/8, or 1/6 for New York Style); Small, Gluten Free, Personal and Crunchy Thin are not cut into countable slices, so they log whole only"], level: 1 });
gaps.push({ name: "Pieces not a multiple of the printed serving", reasons: scaledNotes, level: 1 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `${cfg.name} Nutrition Guide (October 2026), pizzas summed from its per-part tables; menu from Domino's ordering site, store #${cfg.sources.store.id}. Trial import, not published.`,
    lastUpdated: pdfEv.retrievedAt, description: "Trial import: whole pizzas by crust and size built from Domino's per-part tables, specialty pizzas, chicken, breads, desserts, pasta, sandwiches, salads and dipping cups. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: cfg.sources.store.menuUrl },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 6. Result + review.
const variantRows = resultItems.flatMap(i => i.variants);
const score = scoreOf(variantRows);
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: { pdf: pdfEv.retrievedAt, store: storeEv.retrievedAt },
  sources: [{ id: "dominos-nutrition-guide-2026-10", level: "L1", what: pdfEv.title, url: pdfEv.url, linkedFrom: pdfEv.linkedFrom, lastModified: pdfEv.lastModified },
    { id: `dominos-store-${cfg.sources.store.id}`, level: "menu", what: `order.dominos.com store menu, ${cfg.sources.store.label}`, url: cfg.sources.store.menuUrl }],
  score: { ...score, items: resultItems.length, sizes: variantRows.length, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems },
  checks: { specialty: checks.specialty, specialtyWithoutEdits: checks.noEdits, suppliers: supplierNotes, conflicts, builtIn, appErrors: errors }, pdfOnly, storeLeftOut, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const dash = (v) => known(v) ? v : "–";
const cat = (c) => resultItems.filter(i => i.category === c);
const kept = (k) => checks.specialty.filter(x => x.kept === k);
const shown = (i, v) => label.calories(items.find(x => x.name === i).versions.find(x => x.label === v).n.calories);
const md = [
  `# Domino's trial import`, "",
  `Nutrition from "${pdfEv.title}" (${pdfEv.contentDisposition?.match(/filename="([^"]+)"/)?.[1] ?? "PDF"}, last modified ${pdfEv.lastModified}), the "Nutrition details (PDF)" link on dominos.com/content/nutrition (the old Cal-O-Meter address redirects there; there is no Cal-O-Meter tool any more). Read ${pdfEv.retrievedAt.slice(0, 10)}. Menu, sizes, crusts and every version's default build from Domino's ordering backend for ${cfg.sources.store.label} (store id ${cfg.sources.store.id}), read ${storeEv.retrievedAt.slice(0, 10)}. Section order from dominos.com/menu.`, "",
  `## Score`, "",
  `- ${resultItems.length} menu items in ${variantRows.length} versions (sizes and crusts): ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  ...order.map(c => `  - ${c}: ${cat(c).length} items, ${cat(c).reduce((a, i) => a + i.variants.length, 0)} versions`),
  `- Edits on ${editItems} items (${ingredientRecords.length} ingredient records). No bundles (Domino's sells no combo meals; deals are coupons).`, "",
  `## Serving model`, "", cfg.servingModel, "",
  `Pizza versions at store ${cfg.sources.store.id}: ${pizzaVersions.map(v => v.label).join(", ")}. Serving in the guide: ${[...new Set(pizzaVersions.map(v => `${v.label} 1/${den(tableOf(v.crust, v.size))}`))].join(", ")}.`, "",
  `## Slices`, "", cfg.pizza.slices.rule, "",
  `Slice counts by version: ${[...new Set(pizzaVersions.map(v => `${v.label} ${sliceCount(tableOf(v.crust, v.size), v.crust) ?? "none"}`))].join(", ")}. A slice is that fraction of the pizza as built, edits included.`, "",
  `## Estimates the app marks`, "",
  `- Pizza and Domino™ (custom): each topping counts Domino's 1-topping amount; from ${customEstimate.minToppings} toppings up the app marks the total Estimated: "${customEstimate.note}" A custom build is never matched to a specialty pizza's printed total.`,
  `- Specialty pizzas: Domino's printed total is exact as built; once a topping is edited the app marks it Estimated: "${specialtyEstimate.note}"`,
  `- Specialty pizzas on crusts other than Hand Tossed: always Estimated: "${PZ.estimate.crustNote}"`, "",
  `## Pizza shape`, "", cfg.pizza.byoNote, "",
  `- Each version: crust + seasoning (Hand Tossed and Parmesan Stuffed come with Garlic Crust Seasoning, Parmesan Stuffed also Parmesan) + sauce + cheese + toppings, each the guide's serving times the denominator.`,
  `- Sauce: a choice of the five sauces Domino's prints, or none. Cheese: Light / Regular / Extra from the guide's own cheese rows. Toppings: every topping the store offers, at the guide's 1-topping number.`, "",
  `## Checks`, "",
  `- Specialty pizzas, Hand Tossed, sum of parts vs Domino's printed total (whole pizza = printed serving x denominator): ${kept("sum").length} of ${checks.specialty.length} agree under the conflict rule; the printed total is kept for the other ${kept("printed").length}.`,
  ...checks.specialty.map(x => `  - ${x.name} ${x.size}: printed ${x.perServing} per ${x.serving.replace(/^\w+ /, "")} = ${x.printed}; parts ${x.sum} — ${x.result}, kept ${x.kept}`),
  `- Built-in: card = crust + default parts for every version: ${builtIn.some(b => /vs card/.test(b)) ? "FAIL" : "yes"}. Light/Extra cheese = the guide's rows: ${builtIn.some(b => /Light|Extra/.test(b)) ? "FAIL" : "yes"}. No ice: ${builtIn.some(b => /ice/.test(b)) ? "FAIL" : "yes"}. Every PDF row used or explained: ${unexplained.length ? "NO" : "yes"}. Every store product imported or explained: ${storeLeftOut.some(x => !x.why) ? "NO" : "yes"}.`,
  `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Conflicts and what was kept`, "",
  ...checks.specialty.filter(x => x.kept === "printed").map(x => `- ${x.name} ${x.size} (Hand Tossed): sum of 1-topping parts ${x.sum} vs printed ${x.printed} (${round2(x.sum - x.printed)}, ${round2(100 * (x.sum - x.printed) / x.printed)}%): printed kept.`),
  ...conflicts.map(c => `- ${c.item}: ${c.what}; kept ${c.kept}.`),
  ...checks.noEdits.map(x => `- ${x.replace(/; no edits$/, '')}: this version has no edits (its card, from the printed Hand Tossed total adjusted for the crust, is lower than the crust, seasoning and sauce alone for that nutrient).`),
  `- Dressing suppliers: ${cfg.dressings.rule}`, ...supplierNotes.map(s => `  - ${s}`), "",
  `## Calculated values`, "",
  `- Every pizza card is a sum of the guide's per-part servings times the serving denominator (exact, rounded once at display).`,
  `- ${cfg.pizza.specialtyRule}`,
  `- ${cfg.pizza.specialtyEdits} Share factor per version ranges ${Math.min(...calculatedNotes.map(c => c.kShare))} to ${Math.max(...calculatedNotes.map(c => c.kShare))}.`,
  `- Ultimate Pepperoni's store recipe is pepperoni x1.5 (Domino's 'extra'): 1.5 x the 1-topping serving. New York Style ExtravaganZZa's store recipe has extra cheese: the cheese table's Extra row.`,
  ...scaledNotes.map(x => `- ${x} (calculated).`),
  `- Pieces: wings per 4, boneless per 3, Loaded Chicken per 8, bread bites per 4, stuffed cheesy bread and brownie per piece, sandwiches per half, all scaled to the pieces sold. Lava cake trios are the sum of the cakes in them.`,
  `- Examples (shown = label rounding): Large Hand Tossed Cheese Pizza ${shown("Cheese Pizza", "Hand Tossed · Large 14\"")}; Large Hand Tossed Pizza with Pepperoni ${shown("Pizza", "Hand Tossed · Large 14\"")}; Medium Hand Tossed Cheese Pizza ${shown("Cheese Pizza", "Hand Tossed · Medium 12\"")}.`, "",
  `## Drinks`, "", `Domino's prints no drink numbers (its guide points to the package label). Each drink is the maker's own label from data/packaged-drinks.json (shared by every restaurant that resells the same bottle), sized to what store ${cfg.sources.store.id} sells: the whole bottle. A label printed for that bottle is used as printed; otherwise it is scaled by volume (calculated).`, "",
  ...drinkNotes.map(x => `- ${x}`), "",
  `## Left out`, "",
  ...storeLeftOut.map(x => `- ${x.name} (${x.code}): ${x.why}`),
  ...Object.entries(pdfOnly.reduce((a, p) => { (a[p.why] ??= []).push(p); return a; }, {})).map(([why, ps]) => `- ${ps.length} guide rows — ${why}: ${[...new Set(ps.map(p => p.table === SIDES ? p.name : p.table))].slice(0, 12).join("; ")}`), "",
  `## Known gaps`, "", ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  `## Ingredient names (for food icons)`, "", [...new Set(ingredientRecords.map(g => g.name))].sort().join(", ") + ".", "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${resultItems.length} (${variantRows.length} versions; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); edits on ${editItems}, ${ingredientRecords.length} records`);
console.log(`specialty: ${kept("sum").length}/${checks.specialty.length} sums agree with the printed total; conflicts ${conflicts.length}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
