// Panera Bread reader for the trial import engine. Usage: node scripts/pipeline/trial/panera-import.mjs [--stage]
// Reads staging/panera/import.config.json + saved evidence (capture-panera.mjs). Writes staging/panera/trial/.
// With --stage it adds Panera to the dev-only staged preview. Publishes nothing.
//
// Sources (config.sourceRule):
//   ordering  panerabread.com ordering data, national menu (cafe 500000): menu, sizes, each size's full panel,
//             default builds, customization groups, You Pick Two and Mix & Match lists
//   catering  catering.panerabread.com, same cafe: catering items, boxed lunches/breakfasts and their panels
//   pdf       Panera Nutrition Guide (Effective 11/4/2026): the cross-check for every card, the part rows used by
//             edits (sandwich-portion sauces, half/whole dressings, spreads, coffee add-ins, with/without pairs)
//             and the PDF-only items (Grab N Go, Salad Stuffers, pickle spear, icing cup)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { packagedDrink } from "./packaged-drinks.mjs";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, scale, minus, sumPanels, portionErrors, scoreOf, cellNumber, blank } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/panera");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const PDF = read("pdf"), ORD = read("ordering"), CAT = read("catering");
const SITE = cfg.app.storeUrl;

// ---- 0. Evidence readers.
const usedPdf = new Set();
function pdfRow(name) { const r = PDF.rows.find(x => x.name === name); if (!r) throw new Error(`pdf: no row "${name}"`); usedPdf.add(r); return r; }
const pdfPanel = (r) => Object.fromEntries(NUTRIENTS.map(k => [k, cellNumber(r.values[k])]));
const pdfN = (name) => pdfPanel(pdfRow(name));
const NMAP = { Calories: "calories", Fat: "totalFat", "Saturated Fat": "satFat", "Trans Fatty Acid": "transFat", Cholesterol: "cholesterol", Sodium: "sodium",
  Carbohydrates: "carbs", "Dietary Fiber": "fiber", "Total Sugars": "sugars", Protein: "protein" };
const ordPanel = (list, key = "name") => { const n = blank(); for (const x of list ?? []) { const k = NMAP[x[key]]; if (k && known(x.value)) n[k] = x.value; } return n; };
const pdp = (plc) => ORD.pdp[String(plc)];
const custOf = (itemId) => ORD.customizations[String(itemId)]?.modGroups ?? [];
const SIZE_ORDER = ["Cup", "Bowl", "Bread Bowl", "Group", "Half", "Whole", "Individual", "Loaf", "Miche", "Regular", "Large", "Can", "Half Gallon", "Two Half Gallons", "Tote"];
const sizeRank = (l) => { const i = SIZE_ORDER.indexOf(l); return i < 0 ? 99 : i; };

// ---- 1. Menu: Panera's navigation, leaf by leaf (config.nav).
const CD = ORD.cats.categoryDict, leaves = [];
(function walk(ids, path) {
  for (const { catId } of [...ids].sort((a, b) => a.sortWeight - b.sortWeight)) {
    const c = CD[catId]; if (!c) continue;
    const p = path ? `${path} > ${c.name}` : c.name;
    if (c.placards?.length) leaves.push({ path: p, placards: c.placards });
    if (c.subCategories) walk(c.subCategories, p);
  }
})(ORD.cats.navigableCategories, "");
const items = [], byName = new Map(), checks = { dupes: [], folds: [], breadBowl: [], combos: [], boxes: [], pairs: [], fits: [], catering: [] }, notes = [], leftOut = [];
const keyOf = (n) => norm(cfg.aliases[n] ?? n);
const findItem = (n) => byName.get(keyOf(n));
const need = (n) => { const it = findItem(n); if (!it) throw new Error(`no item "${n}"`); return it; };
const verOf = (it, l) => { const v = l ? it.versions.find(x => x.label === l) : it.versions.find(x => x.code === it.defaultCode) ?? it.versions[0]; if (!v) throw new Error(`${it.name}: no version "${l}"`); return v; };

function versionsOf(plc, src = "ordering") {
  const p = pdp(plc);
  return p.optSets.map(s => ({ label: s.portionDetails?.name ?? s.name, code: String(s.itemId), itemId: s.itemId, isDefault: s.isDefault, n: ordPanel(s.nutrients),
    from: `Panera ${src} site (${p.name}, ${s.portionDetails?.name ?? s.name}) ${ordPanel(s.nutrients).calories} cal`, method: "published", estimated: [], tabs: [], plc }))
    .sort((a, b) => sizeRank(a.label) - sizeRank(b.label));
}
function addItem(it) {
  const k = keyOf(it.name);
  if (byName.has(k)) { const old = byName.get(k);
    const diff = it.versions.map(v => { const o = old.versions.find(x => x.label === v.label); return `${v.label} ${o ? compareCalories(o.n.calories, v.n.calories) : "new size"}`; });
    checks.dupes.push(`${it.name} (${it.plc}) = ${old.name} (${old.plc}): ${diff.join(", ")}`); return old; }
  byName.set(k, it); items.push(it); return it;
}
function packOf(name, versions, key = name) {
  const pk = cfg.packs.list[key]; if (!pk) return null;
  if (pk.skip) return { skip: pk.skip };
  const v = versions[0], n = pk.printed === "unit" ? scale(v.n, pk.count) : v.n;
  return { name: pk.name ?? name, versions: [{ ...v, label: `${pk.count}-Pack`, n, method: pk.printed === "unit" ? "calculated" : "published",
    from: pk.printed === "unit" ? `calculated: ${pk.count} x Panera's per-piece panel (${v.n.calories} cal each)` : `${v.from} (Panera prints the whole ${pk.count}-pack)` }] };
}
const folds = [];
const whatsNew = [];
for (const leaf of leaves) {
  const top = leaf.path.split(" > ")[0];
  const cat = cfg.nav.leaves[leaf.path];
  const skipped = cfg.nav.skip.some(s => leaf.path === s || leaf.path.startsWith(s + " > ") || leaf.path === s.split(" > ")[0] && s === top);
  for (const plc of leaf.placards) {
    const p = pdp(plc); if (!p) continue;
    if (cfg.fold[p.name]) { folds.push({ plc, ...{ target: cfg.fold[p.name][0], label: cfg.fold[p.name][1] } }); continue; }
    if (p.menuItemType !== "PRODUCT") continue; // You Pick Two, Mix & Match and assortments are bundles (section 4)
    if (leaf.path === "Soups & Mac > Bread Bowl") { checks.breadBowl.push({ plc, name: p.name, cal: versionsOf(plc)[0].n.calories }); continue; }
    if (skipped || top === "Vegetarian") { if (top === "What's New") whatsNew.push(plc); continue; }
    if (!cat) throw new Error(`leaf "${leaf.path}" has no category in config.nav.leaves`);
    let versions = versionsOf(plc), name = p.name;
    const pk = packOf(name, versions); if (pk) { name = pk.name; versions = pk.versions; }
    addItem({ name, category: cat, plc, key: String(plc), versions, defaultCode: (versions.find(v => v.isDefault) ?? versions[0]).code, sides: (p.actionPalette ?? []).some(a => a.group === "sides") });
  }
}
for (const plc of whatsNew) { const p = pdp(plc); if (findItem(cfg.packs.list[p.name]?.name ?? p.name)) continue;
  const cat = cfg.nav.whatsNewOnly[p.name]; if (!cat) throw new Error(`What's New item "${p.name}" is on no other menu and has no category`);
  let versions = versionsOf(plc), name = p.name; const pk = packOf(name, versions); if (pk) { name = pk.name; versions = pk.versions; }
  addItem({ name, category: cat, plc, key: String(plc), versions, defaultCode: (versions.find(v => v.isDefault) ?? versions[0]).code, sides: (p.actionPalette ?? []).some(a => a.group === "sides") }); }
// Group soups, half gallons and totes become sizes of their item.
for (const f of folds) { const it = need(f.target), v = versionsOf(f.plc)[0];
  if (it.versions.some(x => x.label === f.label)) { checks.folds.push(`${pdp(f.plc).name}: already a size`); continue; }
  it.versions.push({ ...v, label: f.label, code: String(v.itemId) }); checks.folds.push(`${pdp(f.plc).name} -> ${it.name} / ${f.label} (${v.n.calories} cal)`); }
for (const b of checks.breadBowl) { const v = need(b.name).versions.find(x => x.label === "Bread Bowl"); b.result = v ? compareCalories(v.n.calories, b.cal) : "no Bread Bowl size"; }
// Tubs: per 2 Tbsp (Panera's serving) and the whole tub (8 servings, Estimated).
for (const [name] of Object.entries(cfg.tubs).filter(([k]) => k.includes("Tub"))) {
  const it = need(name), v = it.versions[0]; v.label = "2 Tbsp";
  it.versions.push({ ...v, label: "Whole tub (8 oz)", code: `${v.code}-tub`, n: scale(v.n, cfg.tubs.servings), method: "calculated", estimated: [cfg.tubs.note],
    from: `calculated: ${cfg.tubs.servings} x Panera's 2 Tbsp panel (${v.n.calories} cal)` }); }
{ const B = cfg.baguetteLoaf, it = need(B.item), v = it.versions[0]; v.label = "2 oz serving";
  const n = pdfN(B.row); it.versions.push({ ...v, label: B.label, code: `${v.code}-loaf`, n, from: `Panera PDF "${B.row}" ${n.calories} cal`, method: "published" }); }
for (const it of items) it.versions.sort((a, b) => sizeRank(a.label) - sizeRank(b.label));

// ---- 2. PDF-only items and catering items.
for (const [cat, list] of Object.entries(cfg.pdfOnly).filter(([k]) => k !== "why"))
  for (const [name, row] of list) { const n = pdfN(row);
    addItem({ name, category: cat, plc: `pdf:${row}`, key: `pdf-${slug(name)}`, pdfOnly: true, versions: [{ label: name, code: `pdf-${slug(name)}`, n, from: `Panera PDF "${row}" ${n.calories} cal`, method: "published", estimated: [], tabs: [] }] }); }
const boxes = [];
const cplac = CAT.pl.placards;
const cName = (p) => p.i18nNameVal;
const cVersions = (p) => (p.optSets ?? []).map(s => ({ label: s.portionI18nVal ?? s.portion, code: `c${s.itemId}`, itemId: s.itemId, n: ordPanel(s.nutr, "nutrient"),
  from: `Panera catering site (${cName(p)}, ${s.portionI18nVal ?? s.portion}) ${ordPanel(s.nutr, "nutrient").calories} cal`, method: "published", estimated: [], tabs: [], ctx: s.itemContext }));
const seenCat = new Set(), up2Halves = new Map(), cateringAssortments = [];
for (const p of cplac) {
  const name = cName(p); if (!name || seenCat.has(name)) continue; seenCat.add(name);
  const vs = cVersions(p), portion = vs[0]?.label, ctx = (p.optSets ?? [])[0]?.itemContext;
  if (cfg.catering.skipNames.includes(name)) continue;
  const TL = cfg.catering.twoLiters, tl = TL.list[name];
  if (tl) { // 2-liter bottles: PepsiCo's own 2-liter label from the shared drinks reference; Panera's panel is checked against it.
    const serving = packagedDrink(tl, "12oz-serving"), bottle = packagedDrink(tl, "2l-bottle"), v = vs[0];
    const res = compareCalories(serving.n.calories, v.n.calories);
    checks.catering.push(`${name}: Panera ${v.n.calories} cal / ${v.n.sugars} g sugar / ${v.n.sodium} mg sodium vs PepsiCo 2-liter label (12 fl oz) ${serving.n.calories} / ${serving.n.sugars} / ${serving.n.sodium} (${res})`);
    if (res === "conflict") throw new Error(`${name}: Panera's panel is not PepsiCo's 12 fl oz serving`);
    const ver = (d, label, code) => ({ ...v, label, code, n: d.n, method: d.method, estimated: [], url: d.url, retrievedAt: d.retrievedAt, from: `${d.from} (${d.url})` });
    addItem({ name, category: "Catering", plc: `catering:${p.plcId}`, key: `catering-${p.plcId}`, versions: [ver(serving, "12 fl oz serving", v.code), ver(bottle, "Whole bottle (2 L)", `${v.code}-bottle`)] }); continue; }
  if (/BF_BOX|^BOX/.test(ctx ?? "") && / Boxed (Lunch|Breakfast)$/.test(name)) { boxes.push({ name, p, v: vs[0], desc: p.i18nDescVal ?? "" }); continue; }
  if (ctx === "UP2_BOX") { // the halves inside catering You Pick Two boxes: the retail item's half
    const it = findItem(name.replace(/ Sandwich$/, "")) ?? findItem(name);
    if (!it) up2Halves.set(name, vs[0]);
    checks.catering.push(`${name} (You Pick Two box half): ${it ? compareCalories(verOf(it, it.versions.some(x => x.label === "Half") ? "Half" : null).n.calories, vs[0].n.calories) : "catering-only salad (built below)"}`); continue; }
  if (p.menuItemType === "COMBO" && p.plcId === cfg.catering.youPickTwoBox.comboId) continue; // built as a bundle (section 5)
  if (p.menuItemType === "COMBO") { leftOut.push({ name, why: cfg.leftOut[name] ?? "catering combo" }); continue; }
  const pk = packOf(name, vs, `${name} [${portion}]`);
  if (pk?.skip) { checks.catering.push(`${name} [${portion}]: ${pk.skip}`); continue; }
  if (pk) { if (!known(vs[0]?.n.calories)) throw new Error(`catering pack ${name}: no panel`);
    addItem({ name: pk.name, category: "Catering", plc: `catering:${p.plcId}`, key: `catering-${p.plcId}`, versions: pk.versions.map(v => ({ ...v, from: v.from.replace("Panera's per-piece panel", "Panera's catering per-piece panel") })) }); continue; }
  if (cfg.catering.assortments.list[name]) { cateringAssortments.push({ name, desc: p.i18nDescVal ?? "" }); continue; }
  if (cfg.catering.assortments.sameAsRetail.includes(name)) { checks.catering.push(`${name}: same as the ordering site's ${name} (built once, from the ordering site's pick groups)`); continue; }
  if (/ASSORTMENT/.test(p.menuItemType)) { leftOut.push({ name, why: "catering assortment", group: "Catering assortments" }); continue; }
  if (cfg.fold[name]) { const [t, l] = cfg.fold[name], o = need(t).versions.find(x => x.label === l);
    checks.catering.push(`${name}: same as ${t} / ${l} (${o ? compareCalories(o.n.calories, vs[0].n.calories) : "size missing"})`); continue; }
  const fold = cfg.cateringFold[name];
  if (fold) { const it = need(fold[0]); it.versions.push({ ...vs[0], label: fold[1] }); checks.folds.push(`catering ${name} -> ${it.name} / ${fold[1]} (${vs[0].n.calories} cal)`); continue; }
  const fb = cfg.catering.fruitBowls.sizes.find(s => s[0] === name); if (fb) continue; // section below
  const retail = findItem(name) ?? findItem(name.replace(/ Sandwich$/, ""));
  if (retail) { const res = vs.map(v => { const o = retail.versions.find(x => x.label === v.label) ?? (retail.versions.length === 1 ? retail.versions[0] : null);
      return `${v.label} ${o ? compareCalories(o.n.calories, v.n.calories) : "size not sold retail"}`; });
    checks.catering.push(`${name}: same as retail ${retail.name} (${res.join(", ")})`); continue; }
  if (/^Small /.test(name)) { // catering salad platters, Serves 5
    addItem({ name: `${name.replace(/^Small /, "")} Platter`, category: "Catering", plc: `catering:${p.plcId}`, key: `catering-${p.plcId}`, sides: false,
      versions: vs.map(v => ({ ...v, label: "Small (Serves 5)" })) }); continue; }
  if (!vs.length || !known(vs[0].n.calories)) { leftOut.push({ name, why: "catering item with no panel" }); continue; }
  addItem({ name, category: "Catering", plc: `catering:${p.plcId}`, key: `catering-${p.plcId}`, versions: vs });
}
// Catering-only salads (no chicken): Half from the You Pick Two box half, Whole from the boxed lunch (Panera's box panel is the salad alone).
for (const [name, rows] of Object.entries(cfg.catering.saladsWithoutChicken)) {
  const box = boxes.find(b => b.name === `${name} Boxed Lunch`), h = up2Halves.get(name);
  if (!box || !h) throw new Error(`catering salad ${name}: box or half missing`);
  const versions = [{ ...h, label: "Half" }, { ...box.v, label: "Whole", code: `${box.v.code}-whole`, from: box.v.from.replace(" Boxed Lunch", " (boxed lunch main)") }];
  versions.forEach((v, i) => { const pc = pdfN(rows[i]).calories; checks.catering.push(`${name} ${v.label}: catering ${v.n.calories}, PDF "${rows[i]}" ${pc} (${compareCalories(v.n.calories, pc)})`); });
  addItem({ name, category: "Catering", plc: `catering:${name}`, key: `catering-${slug(name)}`, sides: true, versions, defaultCode: versions[1].code });
}
{ const F = cfg.catering.fruitBowls;
  const versions = F.sizes.map(([cname, lbl, row]) => { const p = cplac.find(x => cName(x) === cname), v = cVersions(p)[0], pdfC = pdfN(row).calories;
    checks.catering.push(`${cname}: catering ${v.n.calories}, PDF "${row}" ${pdfC} (${compareCalories(v.n.calories, pdfC)})`); return { ...v, label: lbl }; });
  addItem({ name: F.name, category: "Catering", plc: "catering:fruit-bowl", key: "catering-fruit-bowl", versions }); }
{ const H = cfg.catering.ham;
  addItem({ name: H.name, category: "Catering", plc: "pdf:ham", key: "catering-ham-cheddar", sides: true,
    versions: ["Half", "Whole"].map(l => { const n = pdfN(H[l]); return { label: l, code: `pdf-ham-${l.toLowerCase()}`, n, from: `Panera PDF "${H[l]}" ${n.calories} cal`, method: "published", estimated: [], tabs: [] }; }),
    defaultCode: "pdf-ham-whole" }); }
for (const it of items) it.defaultCode ??= it.versions[0].code;

// ---- 3. Edits. Panera publishes no per-part numbers for proteins, cheeses or veggies, so those are not editable.
// Parts come from Panera's PDF part rows; each records how its number was reached.
const half = (n) => scale(n, 0.5);
const archive = JSON.parse(readFileSync(resolve(dir, cfg.archiveParts.file), "utf8"));
const sizeKey = (l) => l === "Half" ? 0 : 1;
const counts = { exact: 0, estimated: 0, skipped: 0, skippedItems: [] };
const sideItems = cfg.sides.options.map(n => need(n));
const groupsOf = (v) => (v.itemId ? custOf(v.itemId) : []);
const defaultsIn = (groups, re) => groups.filter(g => re.test(g.name)).flatMap(g => g.modItems.filter(m => m.isDefault));
const optionsIn = (groups, re) => groups.filter(g => re.test(g.name)).flatMap(g => g.modItems);
const part = (lbl, n, from, extra = {}) => ({ label: lbl, code: slug(lbl), n, from, ...extra });
// Extra = one more Regular portion (2 x Regular, calculated) where Panera's own prices prove it: Extra on a part the item has
// costs what adding one Regular portion costs, and adding a part as Extra costs exactly 2 x adding it as Regular. Free parts
// (Regular and Extra both $0) prove nothing and get no Extra. Rule and evidence: cfg.extra.
const variantOf = (m, t) => m?.variants?.find(v => v.variantType === t);
const paidExtra = (m) => { const ex = variantOf(m, "Extra"), reg = variantOf(m, "Regular"); if (!ex || !(ex.displayPrice > 0)) return false;
  return m.isDefault ? true : !!reg && reg.displayPrice > 0 && Math.abs(ex.displayPrice - 2 * reg.displayPrice) < 0.001; };
const extraOf = (m, n, est) => paidExtra(m) ? { n: scale(n, 2), calculated: true, estimated: !!est,
  how: `calculated: 2 x Regular (Panera charges Extra ${m.name} as one more Regular portion: $${variantOf(m, "Extra").displayPrice}${m.isDefault ? "" : ` vs $${variantOf(m, "Regular").displayPrice} Regular`})${est ? ", Estimated (the Regular part is)" : ""}` } : undefined;
function editsFor(it, v) {
  const g = groupsOf(v), tabs = [];
  const tab = (name, extra = {}) => { let t = tabs.find(x => x.name === name); if (!t) { t = { name, parts: [], ...extra }; tabs.push(t); } return t; };
  const isBreakfast = it.category === "Breakfast", hasDressing = g.some(x => x.name === "Dressings");
  // Sauces on sandwiches (sandwich-portion rows; a half sandwich gets half, calculated). Breakfast sandwiches use the breakfast rows.
  const sauceMap = isBreakfast ? cfg.breakfastSauces : cfg.sandwichSauces;
  if (!hasDressing && g.some(x => /^(Condiments|Sauces)$/.test(x.name))) {
    const k = v.label === "Half" ? 0.5 : 1, kNote = k === 0.5 ? " x 0.5 (half sandwich, calculated)" : "";
    for (const m of optionsIn(g, /^(Condiments|Sauces)$/)) { const row = sauceMap[m.name]; if (!row) continue;
      const n = scale(pdfN(row), k), from = `Panera PDF "${row}" ${pdfN(row).calories} cal${kNote}`, lbl = cfg.sauceLabels[m.name] ?? m.name;
      if (m.isDefault) tab("Sauce").parts.push(part(lbl, n, from, { kind: "default", estimated: true, light: { n: half(n), how: "calculated: half of Regular (Panera prints no Light number)" }, extra: extraOf(m, n) }));
      else tab("Sauce").parts.push(part(lbl, n, from, { kind: "add-on", extra: extraOf(m, n) })); }
  }
  // Breakfast bread swap (breakfast-portion rows).
  if (isBreakfast) { const d = defaultsIn(g, /^Breads$/)[0];
    if (d && cfg.breakfastBreads[d.name]) { const t = tab("Bread", { choice: true });
      for (const m of optionsIn(g, /^Breads$/)) { const row = cfg.breakfastBreads[m.name]; if (!row) continue;
        t.parts.push(part(m.name, pdfN(row), `Panera PDF "${row}" ${pdfN(row).calories} cal`, { kind: "choice", picked: m.isDefault, estimated: m.isDefault })); } } }
  // Dressings (half/whole rows by size).
  if (hasDressing) { const i = sizeKey(v.label);
    for (const m of optionsIn(g, /^Dressings$/)) { const rows = cfg.dressings[m.name]; if (!rows) continue;
      const n = pdfN(rows[i]), lbl = cfg.dressingLabels[m.name] ?? m.name, from = `Panera PDF "${rows[i]}" ${n.calories} cal`;
      if (m.isDefault) tab("Dressing").parts.push(part(lbl, n, from, { kind: "default", estimated: true, light: { n: half(n), how: "calculated: half of Regular (Panera prints no Light number)" } }));
      else tab("Dressing").parts.push(part(lbl, n, from, { kind: "add-on" })); } }
  // With/without pairs: exact.
  for (const pr of cfg.pairs.list.filter(x => x.item === it.name)) {
    const rows = pr[v.label] ?? pr.Individual; if (!rows) continue;
    if (!defaultsIn(g, new RegExp(`^${pr.group}$`)).some(m => m.name === pr.part)) throw new Error(`${it.name}: "${pr.part}" is not a default ${pr.group} part`);
    const a = pdfN(rows[0]), b = pdfN(rows[1]), n = minus(a, b), lbl = cfg.partLabels[pr.part] ?? pr.part;
    const tname = pr.group === "Proteins" ? "Protein" : "Toppings";
    const pm = defaultsIn(g, new RegExp(`^${pr.group}$`)).find(m => m.name === pr.part);
    tab(tname).parts.push(part(lbl, n, `exact: Panera PDF "${rows[0]}" ${a.calories} - "${rows[1]}" ${b.calories}`, { kind: "default", exact: true,
      light: { n: half(n), how: "calculated: half of Regular (Panera prints no Light number)" }, extra: extraOf(pm, n) }));
    checks.pairs.push({ item: it.name, size: v.label, part: lbl, card: v.n.calories, pdfWith: a.calories, cardMinusPart: round2(v.n.calories - n.calories), pdfWithout: b.calories,
      result: compareCalories(round2(v.n.calories - n.calories), b.calories) }); }
  // Bagel spreads (add-ons).
  if (g.some(x => x.name === "Spreads")) for (const m of optionsIn(g, /^Spreads$/)) { const row = cfg.bagelSpreads[m.name]; if (!row) continue;
    tab("Spreads").parts.push(part(cfg.spreadLabels[m.name] ?? m.name, pdfN(row), `Panera PDF "${row}" ${pdfN(row).calories} cal`, { kind: "add-on" })); }
  // Coffee: syrups per pump, sweet cream cold foam, add-ins.
  if (it.category === "Coffee & Espresso" || g.some(x => /Syrups|Flavors|Sweeteners/.test(x.name))) {
    const C = cfg.coffee;
    for (const m of optionsIn(g, /^(Flavors|Syrups|Espresso & Syrups)$/)) { const row = C.syrups[m.name]; if (!row) continue;
      const one = pdfN(row);
      if (m.isDefault && known(m.defaultQty) && m.defaultQty > 0) {
        tab("Syrups").parts.push(part(`${m.name} (${m.defaultQty} pumps)`, scale(one, m.defaultQty), `calculated: ${m.defaultQty} pumps (Panera's ordering site) x Panera PDF "${row}" ${one.calories} cal`, { kind: "default", estimated: true })); }
      else if (!m.isDefault) tab("Syrups").parts.push(part(`${m.name} (1 pump)`, one, `Panera PDF "${row}" ${one.calories} cal`, { kind: "add-on" })); }
    for (const m of optionsIn(g, /^Foams & Whipped Cream$/)) { const row = C.foams[m.name]; if (!row) continue;
      const n = pdfN(row), from = `Panera PDF "${row}" ${n.calories} cal (3 swirls)`;
      tab("Foam").parts.push(part(m.name, n, from, m.isDefault ? { kind: "default", estimated: true, extra: extraOf(m, n) } : { kind: "add-on", extra: extraOf(m, n) })); }
    const espresso = g.some(x => /Espresso/.test(x.name)), sweet = g.some(x => x.name === "Sweeteners"), milk = g.some(x => x.name === "Milk");
    for (const [mod, [row, lbl]] of Object.entries(C.addIns)) {
      if (mod === "Espresso Shot" ? !espresso : mod === "Half & Half" ? (!sweet || milk) : !optionsIn(g, /^Sweeteners$/).some(m => m.name === mod)) continue;
      tab("Add-ins").parts.push(part(lbl, pdfN(row), `Panera PDF "${row}" ${pdfN(row).calories} cal`, { kind: "add-on" })); }
  }
  // Proteins and eggs with no current per-portion row: one portion from Panera's archived June 2021 guide (half its
  // "Double Protein" row), Estimated; scrambled egg and egg whites use the current guide's own rows. Removals only.
  { const A = cfg.archiveParts, k = v.label === "Half" ? 0.5 : 1, kNote = k === 0.5 ? " x 0.5 (half, calculated)" : "";
    const paired = new Set(cfg.pairs.list.filter(x => x.item === it.name).map(x => x.part));
    for (const m of defaultsIn(g, /^(Proteins|Eggs|Toppings)$/)) { if (paired.has(m.name) || tabs.some(t => t.parts.some(p => p.mod === m.name))) continue;
      const tname = /Egg/.test(m.name) ? "Egg" : "Protein", lbl = cfg.partLabels[m.name] ?? m.name;
      if (A.list[m.name]) { const r = archive.rows[A.list[m.name]];
        const n = scale(Object.fromEntries(NUTRIENTS.map(x => [x, known(r[x]) ? r[x] : null])), 0.5 * k);
        tab(tname).parts.push(part(lbl, n, `estimated: half of Panera's June 2021 guide "${A.list[m.name]}" ${r.calories} cal (archived)${kNote}`, { kind: "default", estimated: true, mod: m.name, note: A.note, extra: extraOf(m, n, true) })); }
      else if (A.current[m.name]) { const row = A.current[m.name], n = scale(pdfN(row), k);
        tab(tname).parts.push(part(lbl, n, `Panera PDF "${row}" ${pdfN(row).calories} cal${kNote}`, { kind: "default", estimated: true, mod: m.name, extra: extraOf(m, n) })); } } }
  // Side (choice, none picked: Panera's card is the entrée alone).
  if (it.sides && !/Group|Tote|Gallon/.test(v.label)) { const t = tab("Side", { choice: true });
    for (const s of sideItems) { const sv = verOf(s); t.parts.push(part(s.name, sv.n, `${sv.from} (its own card)`, { kind: "choice", picked: false })); } }
  // Removals must fit inside Panera's printed total; otherwise they are not offered.
  // An archived (2021) protein that pushes the parts past today's card is dropped first, and the rest kept.
  { const all = tabs.flatMap(t => t.parts.filter(p => p.kind === "default" || p.picked)), tot = all.reduce((a, p) => a + (p.n.calories ?? 0), 0);
    if (all.length && tot > v.n.calories && all.some(p => p.note)) { const rest = tot - all.filter(p => p.note).reduce((a, p) => a + p.n.calories, 0);
      if (rest <= v.n.calories) { checks.fits.push(`${it.name} ${v.label}: parts ${round2(tot)} > card ${v.n.calories} with the 2021 protein row; that protein is not removable, the rest are`);
        for (const t of tabs) t.parts = t.parts.filter(p => !p.note); } } }
  const removable = tabs.flatMap(t => t.parts.filter(p => p.kind === "default" || p.picked));
  const sum = removable.reduce((a, p) => a + (p.n.calories ?? 0), 0);
  if (removable.length && sum > v.n.calories) {
    checks.fits.push(`${it.name} ${v.label}: parts ${round2(sum)} > card ${v.n.calories}: removals skipped`); counts.skipped += removable.length; counts.skippedItems.push(`${it.name} ${v.label}`);
    for (const t of tabs) { t.parts = t.parts.filter(p => p.kind !== "default"); if (t.choice) t.parts = t.parts.filter(p => !p.picked); }
  } else for (const p of removable) p.exact ? counts.exact++ : counts.estimated++;
  return tabs.filter(t => t.parts.length);
}
for (const it of items) for (const v of it.versions) { v.tabs = editsFor(it, v); }
// Salad Stuffers: exact nut removal from Panera's with/without rows.
for (const [name, nut, without] of cfg.stufferPairs) { const it = need(name), v = it.versions[0], b = pdfN(without), n = minus(v.n, b);
  v.tabs = [{ name: "Toppings", parts: [part(nut, n, `exact: Panera PDF card ${v.n.calories} - "${without}" ${b.calories}`, { kind: "default", exact: true })] }]; counts.exact++; }

// ---- 4. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE }, nutrition, image } });
const nsOf = (v) => ({ method: v.method, url: v.url ?? (/PDF/.test(v.from) ? cfg.app.nutritionPage : SITE), linkedFrom: SITE, retrievedAt: v.retrievedAt ?? (/PDF/.test(v.from) ? PDF.retrievedAt : ORD.retrievedAt),
  provider: v.from, panel: v.from, matchedBy: "ordering placard + config map", ...(v.estimated?.length ? { estimated: true } : {}) });
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
const menuItems = [], ingredientRecords = [], recById = new Map(), entries = [], editRules = {}, resultItems = [];
let editItems = 0;
function record(tab, p) {
  const byCount = {};
  if (p.kind === "default") { byCount[0] = D(scale(p.n, -1)); if (p.light) byCount[0.5] = D(minus(p.light.n, p.n)); if (p.extra) byCount[2] = D(minus(p.extra.n, p.n)); }
  else if (p.kind === "choice") { if (p.picked) byCount[0] = D(scale(p.n, -1)); else byCount[1] = D(p.n); }
  else { byCount[1] = D(p.n); if (p.extra) byCount[2] = D(p.extra.n); }
  const trial = { level: "L1", calories: `${p.from}: ${round2(p.n.calories)} cal`, ...(p.light ? { light: `${p.light.how}: ${round2(p.light.n.calories)} cal` } : {}),
    removal: p.kind === "default" || p.picked ? (p.exact ? "exact" : "Estimated") : undefined,
    ...(p.extra ? { extra: `${p.extra.how}: ${round2(p.extra.n.calories)} cal` } : {}) };
  const body = { name: p.label, categories: [tab.name], nutrition: D(p.n), maxQuantity: byCount[2] ? 2 : 1, nutritionDeltaByCount: byCount, source: { trial } };
  const id = `${cfg.id}--${slug(tab.name)}-${slug(p.label)}-${createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 8)}`;
  if (!recById.has(id)) { const rec = { id, ...body, defaultOrder: ingredientRecords.length }; ingredientRecords.push(rec); recById.set(id, rec);
    entries.push({ id, kind: "ingredient", keys: [`ingredient:${slug(tab.name)}:${p.code}:${id.slice(-8)}`] }); }
  return id;
}
function customization(tabs) {
  const out = [], defaults = [], estimated = [], estimatedExtra = [];
  for (const t of tabs) {
    const ruleId = `${cfg.id}-edits-${slug(t.name)}${t.choice ? "-choice" : ""}`;
    editRules[ruleId] = t.choice ? { maxQuantity: 1, allowNone: true } : { maxQuantity: 30, allowNone: true };
    const ids = t.parts.map(p => { const id = record(t, p); if (p.kind === "default" || p.picked) defaults.push(id); if ((p.kind === "default" || p.picked) && !p.exact) estimated.push(id); if (p.extra?.estimated) estimatedExtra.push(id); return id; });
    out.push({ name: t.name, id: ruleId, ingredients: ids, allowNone: true });
  }
  return { customization: { ingredientCategories: out }, defaults, estimated, estimatedExtra };
}
const ESTIMATE_NOTE = "Estimated: Panera prints this item's total and the part's own row (for some proteins, its archived June 2021 guide); the part is taken off that total.";
const idOf = new Map(), vidOf = new Map();
for (const it of items) {
  const itemId = `${cfg.id}-${slug(it.name)}`, position = order.indexOf(it.category);
  if (position < 0) throw new Error(`${it.name}: category ${it.category} not in order`);
  const first = it.versions.find(v => v.code === it.defaultCode) ?? it.versions[0];
  const rec = { id: itemId, name: it.name, image: "/logo.svg", category: it.category, categories: [it.category], servingType: "single",
    navigationCategories: [{ label: it.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuItems.length, source: source([it.key], nsOf(first)) };
  entries.push({ id: itemId, kind: "item", keys: [`src:${it.key}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  idOf.set(it, itemId);
  const multi = it.versions.length > 1, vid = (v) => `${itemId}-${slug(v.label)}`;
  for (const v of it.versions) vidOf.set(v, multi ? vid(v) : null);
  if (multi) {
    rec.variants = it.versions.map(v => { entries.push({ id: vid(v), kind: "variant", keys: [`${itemId}/variant-source:${v.code}`, `${itemId}/variant:${norm(v.label)}`] });
      return { id: vid(v), label: v.label, image: "/logo.svg", categories: [it.category], nutrition: panel(v.n),
        ...(v.estimated.length ? { nutritionEstimated: true, estimateNote: v.estimated[0] } : {}), source: source([v.code], nsOf(v)) }; });
    rec.defaultVariantId = vid(first);
  } else if (first.estimated.length) { rec.nutritionEstimated = true; rec.estimateNote = first.estimated[0]; }
  const per = it.versions.map(v => ({ v, c: v.tabs.length ? customization(v.tabs) : null }));
  const est = new Set(), estUp = new Set();
  if (per.some(x => x.c)) {
    editItems++;
    if (multi) { rec.customizationByVariantId = {}; rec.ingredientsByVariantId = {};
      for (const { v, c } of per) { rec.customizationByVariantId[vid(v)] = c?.customization ?? { ingredientCategories: [] }; rec.ingredientsByVariantId[vid(v)] = c?.defaults ?? []; } }
    for (const { c } of per) { for (const id of c?.estimated ?? []) est.add(id); for (const id of c?.estimatedExtra ?? []) estUp.add(id); }
    const c0 = per.find(x => x.v === first).c;
    if (c0) { rec.customization = c0.customization; if (c0.defaults.length) rec.ingredients = c0.defaults; }
    else if (multi) rec.customization = { ingredientCategories: [] };
  }
  if (est.size || estUp.size) rec.estimate = { ...(est.size ? { whenReducedIds: [...est] } : {}), ...(estUp.size ? { whenIncreasedIds: [...estUp] } : {}), note: ESTIMATE_NOTE };
  for (const x of per) x.v.defaultIds = x.c?.defaults ?? [];
  menuItems.push(rec);
  resultItems.push({ name: it.name, category: it.category,
    variants: it.versions.map(v => ({ label: multi ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from, estimated: v.estimated[0],
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: "L1", method: v.method, source: v.from }])) })),
    edits: first.tabs.length ? Object.fromEntries(first.tabs.map(t => [t.name, t.parts.map(p => p.label)])) : undefined });
}

// ---- 5. Bundles: You Pick Two, Mix & Match, Family Feasts, bagel packs, bakery packs, catering boxes.
const bundles = [];
const pick = (name, lbl) => { const it = need(name); const v = verOf(it, lbl ?? null); return { it, v, name: `${it.name}${it.versions.length > 1 ? ` (${v.label})` : ""}` }; };
// A combo placard's item and size: "Half X" -> X / Half; a soup placard -> X / Cup.
function comboPick(plcOrItemId, byItemId) {
  const p = byItemId ? Object.values(ORD.pdp).find(x => x.optSets?.some(s => s.itemId === plcOrItemId)) : pdp(plcOrItemId);
  const s = byItemId ? p.optSets.find(x => x.itemId === plcOrItemId) : p.optSets.find(x => (x.portionDetails?.name) === "Cup") ?? p.optSets[0];
  const lbl = s.portionDetails?.name, name = p.name.replace(/^Half /, "");
  const it = need(name), v = it.versions.length > 1 ? verOf(it, lbl) : it.versions[0];
  const comboCal = ordPanel(s.nutrients).calories;
  checks.combos.push(`${p.name} ${lbl}: combo ${comboCal} vs item ${v.n.calories} (${compareCalories(v.n.calories, comboCal)})`);
  return { it, v, name: `${it.name}${it.versions.length > 1 ? ` (${v.label})` : ""}` };
}
const sideSlot = (def) => ({ label: "Side", kind: "choice", options: sideItems.map(s => pick(s.name)), def: [pick(def)] });
{ const Y = cfg.bundles.youPickTwo, combo = ORD.cats.categoryDict["24"].combo;
  const opts = combo.comboGroups.flatMap(g => g.placards.map(id => comboPick(id)));
  const defSide = sideItems.find(s => verOf(s).n && /Baguette/.test(s.name));
  if (combo.sides.defaultSide !== 647034 || !defSide) throw new Error("You Pick Two default side changed");
  bundles.push({ name: "You Pick Two", category: "You Pick Two", why: Y.why, slots: [
    { label: "Your two", kind: "mix", quantity: 2, options: opts, def: Y.defaults.map(([n, l]) => opts.find(o => o.it.name === need(n).name && o.v.label === l) ?? (() => { throw new Error(`YP2 default ${n}`); })()) },
    sideSlot("French Baguette")] }); }
{ const M = cfg.bundles.mixAndMatch, mm = ORD.combo.combo[0];
  const opts = mm.components.filter(c => c.items).flatMap(c => c.items.map(x => comboPick(x.itemId, true)));
  // Mix & Match items are single sizes of their item (Half or Cup).
  bundles.push({ name: "Mix & Match", category: "Mix & Match", why: M.why, slots: [
    { label: `Pick ${M.count}`, kind: "mix", quantity: M.count, options: opts, def: M.defaults.map(([n, l]) => opts.find(o => o.it.name === need(n).name && o.v.label === l) ?? (() => { throw new Error(`MM default ${n}`); })()) },
    sideSlot("French Baguette")] }); }
// Retail assortments from Panera's own customization groups.
function assortmentOption(groupName, modName) {
  if (/^Half Sandwiches$/.test(groupName)) return pick(modName, "Half");
  if (/^Whole Salads$/.test(groupName)) return pick(modName, "Whole");
  if (/^Quart of Soup$/.test(groupName)) return pick(modName.replace(/ - Quart$/, ""), cfg.bundles.quartIs);
  if (/^French Baguette$/.test(groupName)) return pick(modName, cfg.baguetteLoaf.label);
  if (/^Cookies$/.test(groupName)) return pick(cfg.packs.list[modName]?.name ?? modName);
  if (/^Cream Cheeses$/.test(groupName)) return pick(modName, "Whole tub (8 oz)");
  if (/^Icing$/.test(groupName)) return pick("White Icing Cup");
  return pick(modName);
}
for (const name of cfg.nav.assortments) {
  const plc = Object.keys(ORD.pdp).find(k => ORD.pdp[k].name === name), p = pdp(plc), groups = custOf(p.optSets[0].itemId);
  const slots = [];
  for (const g of groups) {
    if (g.name === "Toast & Slice") continue;
    const options = g.modItems.map(m => assortmentOption(g.name, m.name));
    const defs = g.modItems.flatMap((m, i) => m.isDefault ? Array(m.defaultQty ?? 1).fill(options[i]) : []);
    if (g.minAllowed === 0) slots.push({ label: g.name, kind: "addon", options, def: null });
    else if (g.maxAllowed === 1 && options.length === 1) slots.push({ label: g.name, kind: "fixed", quantity: 1, options, def: null });
    else if (g.maxAllowed === 1) slots.push({ label: g.name, kind: "choice", options, def: defs.slice(0, 1) });
    else { if (defs.length !== g.minAllowed) throw new Error(`${name} ${g.name}: defaults ${defs.length} vs ${g.minAllowed}`);
      slots.push({ label: g.name, kind: "mix", quantity: g.minAllowed, options, def: defs }); }
  }
  const cat = /Feast/.test(name) && !/Baked/.test(name) ? "Family Feasts" : "Bakery";
  bundles.push({ name, category: cat, why: `${name}: ${p.description} Built from Panera's own pick groups and defaults.${groups.some(g => g.name === "Quart of Soup") ? ` ${cfg.bundles.quartWhy}` : ""}`, slots });
}
// Catering boxes.
const BOX = cfg.catering;
for (const b of boxes) {
  const lunch = /Boxed Lunch$/.test(b.name), mainName = b.name.replace(/ Boxed (Lunch|Breakfast)$/, ""), alias = BOX.boxMains[mainName] ?? mainName;
  const it = findItem(alias); if (!it) { leftOut.push({ name: b.name, why: `catering box: no item "${alias}"` }); continue; }
  const v = it.versions.some(x => x.label === "Whole") ? verOf(it, "Whole") : verOf(it);
  checks.boxes.push(`${b.name}: catering ${b.v.n.calories} vs ${it.name} ${v.label} ${v.n.calories} (${compareCalories(v.n.calories, b.v.n.calories)})`);
  const d = b.desc.toLowerCase(), slots = [{ label: lunch ? "Main" : "Breakfast", kind: "fixed", quantity: 1, options: [pick(it.name, it.versions.length > 1 ? v.label : null)], def: null }];
  if (lunch) {
    if (/chips/.test(d)) slots.push({ label: "Chips", kind: "fixed", quantity: 1, options: [pick("Chips")], def: null });
    if (/baguette/.test(d)) slots.push({ label: "French Baguette", kind: "fixed", quantity: 1, options: [pick("French Baguette")], def: null });
    if (/cookie/.test(d)) slots.push({ label: "Cookie", kind: "choice", options: BOX.cookieOptions.map(n => pick(n)), def: [pick(BOX.cookieDefault)] });
    if (/pickle/.test(d)) slots.push({ label: "Pickle Spear", kind: "fixed", quantity: 1, options: [pick("Pickle Spear")], def: null });
  } else {
    if (/fruit cup/.test(d)) slots.push({ label: "Fruit Cup", kind: "fixed", quantity: 1, options: [pick("Fruit Cup")], def: null });
    if (/cream cheese/.test(d)) slots.push({ label: "Cream Cheese (1.5 oz)", kind: "choice", options: ["Plain Cream Cheese Spread – Individual 1.5 oz", "Honey Pecan Cream Cheese Spread – Individual 1.5 oz"].map(n => pick(n)), def: [pick("Plain Cream Cheese Spread – Individual 1.5 oz")] });
  }
  if (slots.length < 2) throw new Error(`${b.name}: description names nothing to add ("${b.desc}")`);
  bundles.push({ name: b.name, category: "Catering", why: `${b.name}: "${b.desc}"`, slots });
}
// Catering You Pick Two Boxed Lunch: 2 picks (Panera's groups: half salad, half sandwich, cup of soup or mac; one from a group), a side and a dessert.
{ const Y = cfg.catering.youPickTwoBox, cb = CAT.combos.combo, top = cb.find(g => g.comboId === Y.comboId), byPlc = new Map(cplac.map(p => [p.plcId, p]));
  const opts = top.comboGroups.map(id => cb.find(g => g.comboId === id)).filter(g => g?.placards).flatMap(g => g.placards.map(id => {
    const p = byPlc.get(id), s = p.optSets[0], lbl = s.portionI18nVal, base = cName(p).replace(/ Boxed Lunch$/, ""), c = ordPanel(s.nutr, "nutrient").calories;
    const it = findItem(BOX.boxMains[base] ?? base) ?? need(base), v = verOf(it, lbl);
    checks.combos.push(`You Pick Two box ${cName(p)} ${lbl}: catering ${c} vs item ${v.n.calories} (${compareCalories(v.n.calories, c)})`);
    return { it, v, name: `${it.name} (${v.label})` }; }));
  if (top.sides.defaultSide !== 647034) throw new Error("You Pick Two box default side changed");
  const def = Y.defaults.map(([n, l]) => opts.find(o => o.it === need(n) && o.v.label === l) ?? (() => { throw new Error(`You Pick Two box default ${n}`); })());
  bundles.push({ name: "You Pick Two Boxed Lunch", category: "Catering", why: Y.why, slots: [
    { label: "Your two", kind: "mix", quantity: 2, options: opts, def }, sideSlot("French Baguette"),
    { label: "Dessert", kind: "choice", options: Y.desserts.map(n => pick(n)), def: [pick("Chocolate Chipper Cookie")] }] }); }
// Catering assortments: built from what each description names (config.catering.assortments).
for (const { name, desc } of cateringAssortments) {
  const spec = cfg.catering.assortments.list[name];
  const slots = spec.map(s => {
    const options = s.options.map(([n, l]) => l === "@loaf" ? pick(cfg.baguetteLoaf.item, cfg.baguetteLoaf.label) : pick(n, l));
    if (s.kind === "addon") return { label: s.label, kind: "addon", options, def: null };
    if (s.kind === "fixed") return { label: s.label, kind: "fixed", quantity: s.quantity, options, def: null };
    if (s.kind === "choice") return { label: s.label, kind: "choice", options, def: [options[0]] };
    // mix: "first" = all the first option; "pairs" = whole sandwiches sliced in half (each pick twice, in Panera's order); else one of each in turn.
    const step = s.def === "pairs" ? 2 : 1, def = [];
    for (let i = 0; def.length < s.quantity; i++) def.push(s.def === "first" ? options[0] : options[Math.floor(i / step) % options.length]);
    return { label: s.label, kind: "mix", quantity: s.quantity, options, def };
  });
  bundles.push({ name, category: "Catering", why: `${name}: "${desc}"`, slots });
}
// Catering complete meals, per person (config.completeMeals). Each portion is a hidden item (sourceOnly) the bundle points at.
const CM = JSON.parse(readFileSync(resolve(dir, cfg.evidence.completeMeals), "utf8")), CMP = CM.phrases, CMD = cfg.completeMeals;
const portions = [], portionByKey = new Map(), cmChecks = [];
{ const LN = [[/^Calories \(/, "calories"], [/^Fat \(/, "totalFat"], [/^Saturated Fat/, "satFat"], [/^Trans Fat/, "transFat"], [/^Cholesterol/, "cholesterol"], [/^Sodium/, "sodium"],
    [/^Carbohydrates/, "carbs"], [/Dietary Fiber/, "fiber"], [/Sugars/, "sugars"], [/^Protein/, "protein"]];
  const ownPanel = (s) => { const n = blank(); for (const x of s.nutrients) { const k = LN.find(([re]) => re.test(x.logicalName))?.[1]; if (k && known(x.value)) n[k] = x.value; } return n; };
  const byBundle = new Map(bundles.map(b => [b.name, b]));
  const bundleSum = (b) => sumPanels(b.slots.flatMap(s => s.kind === "fixed" ? Array(s.quantity).fill(s.options[0]) : s.kind === "addon" ? [] : s.def).map(p => p.v.n));
  const FR = [[1, "1"], [1 / 2, "1/2"], [1 / 3, "1/3"], [2 / 3, "2/3"], [1 / 4, "1/4"], [3 / 4, "3/4"], [1 / 5, "1/5"], [2 / 5, "2/5"], [3 / 5, "3/5"], [4 / 5, "4/5"], [1 / 8, "1/8"], [3 / 8, "3/8"], [1 / 10, "1/10"], [3 / 10, "3/10"], [7 / 10, "7/10"]];
  const fracText = (f) => FR.find(([v]) => Math.abs(v - f) < 1e-6)?.[1] ?? String(round2(f));
  // The same product elsewhere on this menu: its card, if Panera's numbers agree.
  function baseOf(cat, disp, own) {
    const mk = (it, v, label) => v && { n: v.n, from: `${it.name}${label ? ` (${label})` : ""}: ${v.from}` };
    if (/Box/.test(cat) || / Boxed (Lunch|Breakfast)$/.test(disp)) { const core = disp.replace(/ Boxed (Lunch|Breakfast)$/, "");
      const b = byBundle.get(`${core} Boxed Breakfast`) ?? byBundle.get(`${core} Boxed Lunch`) ?? byBundle.get(disp);
      if (b) return { n: bundleSum(b), from: `the ${b.name} bundle (main ${round2(own.calories)} cal plus what the box holds)`, box: true }; }
    const cands = [];
    if (cfg.fold[disp]) cands.push(cfg.fold[disp]);
    if (/ - Half Gallon$/.test(disp)) cands.push([disp.replace(/ - Half Gallon$/, ""), "Half Gallon"]);
    if (/^Small /.test(disp)) cands.push([`${disp.replace(/^Small /, "")} Platter`, null]);
    if (/ Fruit Bowl$/.test(disp)) cands.push(["Fruit Bowl", /^Large/.test(disp) ? "Large (Serves 10)" : "Small (Serves 5)"]);
    cands.push([cfg.aliases[disp] ?? disp, null]);
    for (const [n, l] of cands) { const it = findItem(n); if (!it) continue;
      if (l) return mk(it, it.versions.find(x => x.label === l), l);
      const v = it.versions.find(x => Math.abs(x.n.calories - own.calories) < 0.5) ?? (it.versions.length === 1 ? it.versions[0] : null);
      if (v) return mk(it, v, it.versions.length > 1 ? v.label : null); }
    return null;
  }
  const clean = (n) => n.replace(/ - Entertaining Bundles?| for 8\+ Diners| 8\+ Diners| \(Sm\)| - 1\.75oz/g, "").trim();
  const pages = cplac.filter(p => p.redirect?.completeMeals?.length), meals = CM.byDiners[String(CMD.diners)].meals;
  for (const pg of pages) {
    const built = pg.redirect.completeMeals.map(id => meals.find(m => m.mealId === id)).filter(Boolean);
    cmChecks.push(`${CMP[pg.redirect.i18nTitle] ?? pg.plcId}: ${built.length} of ${pg.redirect.completeMeals.length} meals offered at this cafe`);
    for (const m of built) {
      const name = `${CMP[m.i18nName] ?? m.meal} (per person)`, slots = [];
      for (const c of [...m.categories].sort((a, b) => a.displayWeight - b.displayWeight)) {
        const per = c.servingsAllocated / CMD.diners, opts = [], score = [];
        for (const p of c.products) for (const s of Object.values(p.sizes)) {
          const disp = CMP[s.i18nName] ?? CMP[p.i18nName] ?? s.nameDisplay, own = ownPanel(s), f = per / s.unitServingSize;
          if (!known(own.calories)) { cmChecks.push(`${name} ${c.name}: ${disp} has no panel, not offered`); continue; }
          let base = baseOf(c.name, disp, own), note = "";
          if (base && !base.box && compareCalories(base.n.calories, own.calories) === "conflict") note = ` (Panera's meal planner prints ${own.calories}; the menu card is used)`;
          if (base && note && !cmChecks.includes(`${disp}: planner ${own.calories} vs menu card ${base.n.calories}: card used`)) cmChecks.push(`${disp}: planner ${own.calories} vs menu card ${base.n.calories}: card used`);
          if (!base) base = { n: own, from: `Panera catering meal planner (${disp}) ${own.calories} cal` };
          const key = `${disp}|${base.n.calories}|${round2(f)}`;
          let pick = portionByKey.get(key);
          if (!pick) {
            const label = `${disp}${s.unitServingSize > 1 ? ` (serves ${s.unitServingSize})` : ""}${f === 1 ? "" : ` × ${fracText(f)}`}`, id = `${cfg.id}-meal-portion-${slug(disp)}-${slug(fracText(f))}-${portions.length}`;
            const it = { name: label }, v = { n: scale(base.n, f), label };
            pick = { it, v, name: label }; idOf.set(it, id); portionByKey.set(key, pick);
            portions.push({ id, label, n: v.n, from: `calculated: ${fracText(f)} x ${base.from}${note} (${round2(per)} of ${s.unitServingSize} servings per person)` });
          }
          opts.push(pick); score.push([s.postAllocateServings ?? 0, p.recommendWeight ?? 99]);
        }
        if (!opts.length) continue;
        const best = score.map((x, i) => [x, i]).sort((a, b) => b[0][0] - a[0][0] || a[0][1] - b[0][1])[0][1];
        const label = `${clean(c.name)}`;
        slots.push(opts.length === 1 ? { label, kind: "fixed", quantity: 1, options: opts, def: null } : { label, kind: "choice", options: opts, def: [opts[best]] });
      }
      bundles.push({ name, category: "Catering", why: `${name}: "${CMP[m.i18nDesc] ?? ""}" ${CMD.why}`, slots, completeMeal: true });
    }
  }
}
const bundleTotals = [];
for (const p of portions) {
  menuItems.push({ id: p.id, name: p.label, image: "/logo.svg", category: "Catering", categories: ["Catering"], servingType: "single", sourceOnly: true,
    navigationCategories: [{ label: "Catering", order: order.indexOf("Catering"), itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(p.n), defaultOrder: menuItems.length, source: source([p.id], { method: "calculated", url: SITE, retrievedAt: CM.retrievedAt, provider: p.from, panel: p.from, matchedBy: "complete meal portion" }) });
  entries.push({ id: p.id, kind: "item", keys: [`src:${p.id}`] });
}
for (const b of bundles) {
  const itemId = `${cfg.id}-${slug(b.name)}`, position = order.indexOf(b.category);
  const opt = (o) => ({ itemId: idOf.get(o.it), ...(vidOf.get(o.v) ? { variantId: vidOf.get(o.v) } : {}) });
  const picks = b.slots.flatMap(s => s.kind === "fixed" ? Array(s.quantity).fill(s.options[0]) : s.kind === "addon" ? [] : s.def);
  const total = sumPanels(picks.map(p => p.v.n));
  const slots = b.slots.map((s, i) => {
    const base = { id: `s${i + 1}`, label: s.label, kind: s.kind, options: s.options.map(opt) };
    // Two options may be the same item in two sizes (none here); the app keys picks by item id, so stop if it happens.
    if (new Set(base.options.map(o => o.itemId)).size !== base.options.length) throw new Error(`${b.name} ${s.label}: an item appears twice`);
    if (s.kind === "addon") return base;
    if (s.kind === "fixed") return { ...base, quantity: s.quantity };
    if (s.kind === "mix") return { ...base, quantity: s.quantity, defaultItemIds: s.def.map(d => idOf.get(d.it)) };
    return { ...base, defaultItemIds: [idOf.get(s.def[0].it)] };
  });
  bundleTotals.push({ name: b.name, calories: round2(total.calories), shown: label.calories(total.calories), picks: picks.map(p => `${p.name} ${round2(p.v.n.calories)}`) });
  menuItems.push({ id: itemId, name: b.name, image: "/logo.svg", category: b.category, categories: [b.category], servingType: "single", portionScope: "individual",
    navigationCategories: [{ label: b.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(total), defaultOrder: menuItems.length, bundle: { slots },
    source: source([b.name], { method: "calculated", url: SITE, retrievedAt: ORD.retrievedAt, panel: "sum of default contents", matchedBy: "bundle slots" }) });
  entries.push({ id: itemId, kind: "item", keys: [`src:bundle-${slug(b.name)}`, `name:${norm(b.category)}/${norm(b.name)}`] });
  resultItems.push({ name: b.name, category: b.category, bundle: true, total: { calories: round2(total.calories), rounded: label.calories(total.calories), method: "calculated: sum of default picks" },
    slots: b.slots.map(s => ({ label: s.label, kind: s.kind, quantity: s.quantity, options: s.options.map(o => o.name), default: s.kind === "addon" ? "none" : s.def ? s.def.map(d => d.name).join(" + ") : "included" })) });
}

// ---- 6. Built-in checks every run.
const builtIn = [];
// Bundles resolve and card = picker: the picker's default total, read the way the app reads it (each mix default counted once).
{ const byId = new Map(menuItems.map(i => [i.id, i]));
  for (const r of menuItems.filter(i => i.bundle)) { let sum = 0;
    for (const s of r.bundle.slots) { if (s.kind === "addon") continue;
      const ids = s.kind === "fixed" ? Array(s.quantity).fill(s.options[0].itemId) : s.defaultItemIds;
      for (const id of ids) { const o = s.options.find(x => x.itemId === id), t = byId.get(id);
        if (!o || !t) { builtIn.push(`${r.name} ${s.label}: default ${id} does not resolve`); continue; }
        sum += (o.variantId ? t.variants.find(v => v.id === o.variantId).nutrition : t.nutrition).calories; } }
    if (round2(sum) !== r.nutrition.calories) builtIn.push(`${r.name}: card ${r.nutrition.calories} vs picker ${round2(sum)}`); } }
builtIn.push(...portionErrors(ingredientRecords, () => null));
// Extra = 2 x Regular on every record that offers it (default: +1 part; add-on: 2 parts).
let extraRecords = 0;
for (const g of ingredientRecords) { const d = g.nutritionDeltaByCount; if (!d[2]) continue; extraRecords++;
  const reg = g.nutrition.calories, want = d[0] ? reg : 2 * reg;
  if (Math.abs(d[2].calories - want) > 0.011) builtIn.push(`${g.id}: Extra ${d[2].calories} is not 2 x Regular ${reg}`); }
if (menuItems.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");
// Card = picker for every item: the default build adds nothing to Panera's card, and removals never take more than the card.
for (const it of items) for (const v of it.versions) { const rem = v.defaultIds.reduce((a, id) => a + recById.get(id).nutrition.calories, 0);
  if (rem > v.n.calories + 0.01) builtIn.push(`${it.name} ${v.label}: removable parts ${round2(rem)} exceed the card ${v.n.calories}`); }
// Sums vs printed: card minus an exact part = Panera's printed "without" row.
for (const c of checks.pairs) if (c.result === "conflict") builtIn.push(`${c.item} ${c.size}: card - ${c.part} = ${c.cardMinusPart}, PDF without = ${c.pdfWithout}`);
for (const c of [...checks.combos, ...checks.boxes]) if (/conflict/.test(c)) builtIn.push(`combo/box price-list number differs: ${c}`);

// PDF cross-check of every ordering card (automatic name + size match).
const STOP = new Set(["and", "with", "on", "the", "a", "naturally", "flavored", "sandwich", "soup", "panera", "fl", "oz", "r"]);
const toks = (s) => norm(s).split(" ").filter(t => t && !STOP.has(t) && !/^\d+$/.test(t));
const SIZE_RE = { Half: /\bhalf\b/, Whole: /\bwhole\b/, Cup: /\bcup\b/, Bowl: /\bbowl\b/, "Bread Bowl": /bread bowl/, Group: /\bgroup\b|serves 4/, "Half Gallon": /serves 4/, "Two Half Gallons": /serves 8/, Tote: /\bgroup\b/,
  Regular: /\b(16|20) fl oz\b/, Large: /\b(20|30) fl oz\b/ };
const BAD = /drive ?thru|no ice|without|no nuts|no almonds|no pecans|stuffer|catering/;
const pdfCheck = [];
for (const it of items.filter(i => !i.pdfOnly && !/^catering/.test(i.plc) && !/^pdf/.test(i.plc))) for (const v of it.versions) {
  if (/Pack|tub|loaf|2 Tbsp|2 oz/.test(v.label)) continue;
  const want = toks(it.name), sre = SIZE_RE[v.label];
  let best = null;
  for (const r of PDF.rows) { const nn = norm(r.name + " " + r.serving); if (BAD.test(nn) && !/no ice/.test(norm(v.label))) continue;
    if (sre && !sre.test(nn)) continue; if (v.label === "Bowl" && /bread bowl/.test(nn)) continue; if (v.label === "Cup" && /bread bowl/.test(nn)) continue;
    const have = new Set(toks(r.name)), score = want.filter(t => have.has(t)).length / want.length;
    const extra = [...have].filter(t => !want.includes(t) && !["half", "whole", "cup", "bowl", "bread", "group", "portion", "serves", "container", "containers", "1", "2"].includes(t)).length;
    const cal = cellNumber(r.values.calories), d = known(cal) ? Math.abs(cal - v.n.calories) : 9e9;
    const s = score - extra * 0.05;
    if (score >= 0.75 && (!best || s > best.s + 1e-9 || (Math.abs(s - best.s) < 1e-9 && d < best.d))) best = { s, d, r, cal };
  }
  pdfCheck.push({ item: it.name, size: v.label, card: v.n.calories, pdf: best ? `${best.r.name} ${best.cal}` : null, result: best ? compareCalories(best.cal, v.n.calories) : "none" });
  if (best) usedPdf.add(best.r);
}
const pdfTally = Object.fromEntries(["match", "close", "conflict", "none"].map(k => [k, pdfCheck.filter(x => x.result === k).length]));

// ---- 7. Known gaps, left out, restaurant.
const gaps = [
  { name: "Proteins, cheeses and veggies", reasons: ["Panera publishes no per-part numbers for them (its nutrition API ignores customizations and the PDF has no part rows), so they are not editable; exceptions are Panera's with/without pairs (chicken, pecans, almonds), which are exact"], level: 1 },
  { name: "Sauces and dressings", reasons: ["removal Estimated from Panera's sandwich-portion and half/whole dressing rows; Light is half of Regular (calculated); half sandwiches use half the sandwich portion (calculated)"], level: 1 },
  { name: "Lunch sandwich breads", reasons: ["Panera's bread rows are 2 oz or breakfast portions, not the amount on a lunch sandwich, so lunch bread swaps are not offered"], level: 2 },
  { name: "Proteins and eggs", reasons: [cfg.archiveParts.why, ...Object.entries(cfg.archiveParts.leftOut).map(([k, w]) => `not removable: ${k} (${w})`)], level: 1 },
  { name: "Extra", reasons: [cfg.extra.rule, `not offered on free parts (sauces, dressings, spreads, milk, free toppings and veggies): ${cfg.extra.free}`, `not offered where Panera prints no Regular number to double (cheeses, most paid veggies and toppings)`], level: 1 },
  { name: "Milk swaps", reasons: ["Panera prints no milk panel (only an almondmilk substitution row), so milk swaps are not offered"], level: 2 },
  { name: "Eggs", reasons: ["Panera prints one scrambled egg (90) and an egg-white portion, but not how many eggs each sandwich holds, so eggs are not editable"], level: 2 },
];
const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `Panera Bread ordering site and catering site (cafe ${ORD.cafeId}), full panels per size; cross-checked against Panera's Nutrition Guide (${PDF.header ?? "Effective 11/4/2026"}). Trial import, not published.`,
    lastUpdated: ORD.retrievedAt, description: "Trial import: soups by size, sandwiches, salads, bowls, breakfast, bakery, drinks, You Pick Two, Mix & Match, Family Feasts and catering. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: SITE },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];
const leftGroups = {}; for (const x of leftOut) (leftGroups[x.group ?? x.name] ??= []).push(x);
const leftList = Object.entries(leftGroups).map(([k, xs]) => xs[0].group ? `${k} (${xs.map(x => x.name).join(", ")}): ${cfg.leftOut[k] ?? xs[0].why}` : `${k}: ${xs[0].why}`);
const pdfUnused = PDF.rows.filter(r => !usedPdf.has(r)).map(r => `${r.section}: ${r.name} ${cellNumber(r.values.calories)}`);

// ---- 8. Result + review.
const singles = resultItems.filter(i => !i.bundle), variantRows = singles.flatMap(i => i.variants), score = scoreOf(variantRows);
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: { ordering: ORD.retrievedAt, catering: CAT.retrievedAt, pdf: PDF.retrievedAt },
  sources: [{ id: "panera-ordering", what: cfg.app.storeLabel, url: SITE }, { id: "panera-catering", what: "catering.panerabread.com, cafe 500000", url: "https://catering.panerabread.com" },
    { id: "panera-pdf", what: `Panera Nutrition Guide (${PDF.header ?? "Effective 11/4/2026"})`, url: PDF.url ?? cfg.app.nutritionPage }],
  score: { ...score, items: singles.length, bundles: bundles.length, sizes: variantRows.length, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems,
    removals: { exact: counts.exact, estimated: counts.estimated, skipped: counts.skipped } },
  pdfCheck: { tally: pdfTally, rows: pdfCheck }, bundleTotals,
  checks: { ...checks, builtIn, appErrors: errors }, leftOut: leftList, pdfUnused, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");
const cat = (c) => resultItems.filter(i => i.category === c);
const md = [
  `# Panera Bread trial import`, "",
  `Cards: Panera's ordering site (national menu, cafe ${ORD.cafeId}) and catering site, full panels per size, read ${String(ORD.retrievedAt).slice(0, 10)}. Cross-check and part rows: Panera's Nutrition Guide PDF (${PDF.header ?? "Effective 11/4/2026"}).`, "",
  `## Score`, "",
  `- ${singles.length} items in ${variantRows.length} versions + ${bundles.length} bundles: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  ...order.map(c => `  - ${c}: ${cat(c).length} entries`),
  `- Edits on ${editItems} items (${ingredientRecords.length} ingredient records). Removals: ${counts.exact} exact, ${counts.estimated} Estimated, ${counts.skipped} skipped.`,
  `- PDF cross-check of ${pdfCheck.length} ordering-site sizes: ${pdfTally.match} match, ${pdfTally.close} close, ${pdfTally.conflict} conflict, ${pdfTally.none} with no PDF row.`, "",
  `## Rules`, "", `- ${cfg.sourceRule}`, `- ${cfg.packs.rule}`, `- ${cfg.sides.why}`, `- ${cfg.pairs.why}`, `- ${cfg.coffee.why}`, `- ${cfg.pdfOnly.why}`, `- ${cfg.bundles.rule}`, `- ${cfg.catering.boxWhy}`, `- ${cfg.catering.cookieWhy}`, `- ${cfg.catering.twoLiters.why}`, `- ${cfg.bundles.toastAndSlice}`, `- ${cfg.catering.assortments.why}`, `- ${cfg.catering.youPickTwoBox.why}`, "",
  `## PDF cross-check: conflicts and misses`, "", ...pdfCheck.filter(x => x.result === "conflict" || x.result === "none").map(x => `- ${x.item} ${x.size}: card ${x.card}, PDF ${x.pdf ?? "no row"} (${x.result})`), "",
  `## With/without pairs (card - part vs Panera's "without" row)`, "", ...checks.pairs.map(x => `- ${x.item} ${x.size}, ${x.part}: card ${x.card} - ${round2(x.card - x.cardMinusPart)} = ${x.cardMinusPart}; PDF without ${x.pdfWithout} (${x.result})`), "",
  `## Bundles`, "", ...bundles.map(b => `- ${b.why}`), "", ...bundleTotals.map(b => `- ${b.name}: ${b.picks.join(" + ")} = ${b.calories} (shown ${b.shown})`), "",
  `## Catering complete meals (per person)`, "", ...cmChecks.map(x => `- ${x}`), `- ${portions.length} portion records (hidden items the meal slots point at)`, "",
  `## Combo and box numbers vs the items`, "", ...checks.combos.map(x => `- ${x}`), ...checks.boxes.map(x => `- ${x}`), "",
  `## Duplicates, folds, catering`, "", ...checks.dupes.map(x => `- dup: ${x}`), ...checks.folds.map(x => `- ${x}`), ...checks.breadBowl.map(b => `- Bread Bowl placard ${b.name} ${b.cal}: ${b.result}`), ...checks.catering.map(x => `- ${x}`), "",
  `## Removals skipped (parts exceed the card)`, "", ...(checks.fits.length ? checks.fits.map(x => `- ${x}`) : ["- none"]), "",
  `## Checks`, "", `- Built-in: ${builtIn.length ? builtIn.join("; ") : "all pass"}.`, `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Left out`, "", ...leftList.map(x => `- ${x}`), "",
  `## PDF rows not used by any card or part (${pdfUnused.length})`, "", pdfUnused.join("; "), "",
  `## Known gaps`, "", ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${singles.length} + ${bundles.length} bundles (${variantRows.length} versions; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); edits on ${editItems}, ${ingredientRecords.length} records`);
console.log(`removals: exact ${counts.exact}, Estimated ${counts.estimated}, skipped ${counts.skipped}; pdf check ${JSON.stringify(pdfTally)}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
