// Subway reader for the trial import engine. Usage: node scripts/pipeline/trial/subway-import.mjs [--stage]
// Reads staging/subway/import.config.json + saved evidence (capture-subway.mjs). Writes staging/subway/trial/.
// With --stage it adds Subway to the dev-only staged preview. Publishes nothing.
//
// Sources (both Subway's own):
//   store menu    subway.com ordering site, store 1135-0: every product's printed panel per size (the card), and per
//                 product the build groups (bread, protein, cheese, add-ons, veggies, sauces, seasonings), each option's
//                 unrounded panel, its Light / Regular / Extra calories and its calories at every size.
//   L1 PDF        "U.S. Nutrition Information" (October 2026), the "Nutrition Data Tables (USA)" link on
//                 subway.com/en-us/menunutrition/nutrition: a cross-check of every card (6" values; footlong = 2x).
//
// Shape: a sub is one item with versions 6-inch and Footlong; wraps, salads, protein bowls and protein pockets are their
// own items (Subway sells them as their own products). The card is Subway's printed total; the edits are Subway's parts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { packagedDrink } from "./packaged-drinks.mjs";
import { NUTRIENTS, known, blank, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, isConflict, lightRule, extraRule, scale, minus, sumPanels, bundleTotalErrors, portionErrors, scoreOf, cellNumber } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/subway");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const pdfEv = read("pdf"), S = read("store");
const SITE = cfg.app.storeUrl;

// ---- 0. Evidence lookups.
// Subway's nutrition fact ids (store data). 1 is the serving in grams; 3 calories from fat; 13-16 % DV; 47 added sugars.
const FACT = { 2: "calories", 4: "totalFat", 5: "satFat", 6: "transFat", 7: "cholesterol", 8: "sodium", 9: "carbs", 10: "fiber", 11: "sugars", 12: "protein" };
// A panel with 0 g carbs and real sugars cannot be right (Subway's Starry and Mountain Dew fountain panels print 0 g
// carbs with 97.5 / 109.5 g sugars): the carbs are left blank, never shown as 0.
const impossible = new Set();
const panelOf = (list, what) => {
  const n = blank();
  for (const x of list ?? []) { const k = FACT[x.id ?? x.NutritionFactId], v = x.value ?? x.Value; if (k && known(v)) n[k] = v; }
  if (n.carbs === 0 && n.sugars > 0.5) { impossible.add(`${what ?? "a panel"}: ${n.carbs} g carbs with ${n.sugars} g sugars`); n.carbs = null; }
  return n;
};
const clean = (s) => String(s).replace(/[®™]/g, "").replace(/\s+/g, " ").trim();
const cats = new Map(S.storeMenu.categories.map(c => [String(c.id), c]));

// Every product the store sells, once, in its section, in the store's order.
const listed = [], seen = new Set();
for (const [catId, section] of Object.entries(cfg.sections)) {
  const main = cats.get(catId); if (!main) throw new Error(`store menu has no category ${catId}`);
  for (const sub of main.subCategories?.length ? main.subCategories.map(String) : [catId]) {
    const c = cats.get(sub);
    for (const mp of c?.masterProducts ?? []) { if (seen.has(String(mp.id))) continue; seen.add(String(mp.id)); listed.push({ mp, section, sub: clean(c.displayName) }); }
  }
}
// Packaged sides only other stores sell (config.sources.otherStores), placed after the last one of the same sub-category.
for (const [store, o] of Object.entries(read("otherStores").stores)) for (const { category, masterProduct: mp } of o.products) {
  if (seen.has(String(mp.id))) continue;
  const at = listed.findLastIndex(x => x.sub === clean(category));
  if (at < 0) throw new Error(`other stores: no sub-category ${category} for ${mp.displayName}`);
  seen.add(String(mp.id)); listed.splice(at + 1, 0, { mp, section: listed[at].section, sub: listed[at].sub, store });
}
// Promotional categories must only repeat products listed above.
const promoIds = cfg.promoCategories.flatMap(id => [id, ...(cats.get(id)?.subCategories ?? []).map(String)]);
for (const c of promoIds.map(id => cats.get(id)).filter(Boolean))
  for (const mp of c.masterProducts) if (!seen.has(String(mp.id)) && !cfg.leftOut[mp.id]) throw new Error(`promotional category ${c.displayName} has ${mp.displayName} (${mp.id}), sold nowhere else`);

// ---- 1. Parts of one product (one size of one build), from Subway's per-product data.
const opt = (M) => {
  const m = new Map();
  for (const g of M.modifiers) {
    for (const o of g.options) m.set(o.id, { ...o, group: g.id, n: panelOf(o.nutrition, clean(o.name)) });
    for (const d of g.defaultOptions ?? []) { const o = m.get(d.id); const n = panelOf(d.nutrition); if (!o || !known(n.calories)) continue; if (!known(o.n.calories)) o.n = n; o.dn = n; }
  }
  return m;
};
// Every option in the store data, by id (for an option one product lists without its panel).
let catalogCache;
const catalog = () => catalogCache ??= new Map(Object.values(S.modifiers).filter(M => M?.modifiers).flatMap(M => [...opt(M)].filter(([, o]) => known(o.n.calories))));
// Subway's default sauce panels on salads, by option id (the dressing portion its salad totals use).
let dressingCache;
const saladDressings = () => dressingCache ??= new Map(listed.filter(x => x.section === "Salads").flatMap(x => S.modifiers[x.mp.id].modifiers.filter(g => g.id === "Sauce")
  .flatMap(g => (g.defaultOptions ?? []).map(d => [d.id, panelOf(d.nutrition)]))).filter(([, n]) => known(n.calories)));
const overrides = [], dropped = new Set();
const mode = (xs) => xs.length ? [...xs].sort((a, b) => xs.filter(x => x === b).length - xs.filter(x => x === a).length)[0] : 1;
const gaps = { light: new Map(), extra: new Map(), protein: [] };
const portionOf = (o, type) => o.portions?.find(p => p.type === type)?.calories;

function buildProduct(item, M, p) {
  const opts = opt(M), FC = M.flavorCaloriesBySize ?? {};
  const vb = M.variantBuilds.find(v => String(v.productId) === String(p.id));
  if (!vb) throw new Error(`${item.name} ${p.buildName}: no build in the store data`);
  // The option record for a product-level id. Add-ons have one id per size (906 footlong, 907 6"): same group, same place.
  const refOf = (gid, id, idx) => opts.get(id) ?? M.variantBuilds.map(b => b.groups.find(g => g.id === gid)?.optionIds?.[idx]).map(x => opts.get(x)).find(Boolean)
    ?? (known(FC[id]?.[p.id]) ? catalog().get(id) : null); // an option this product lists but its own data omits: the same option elsewhere
  // Size factor of this product against the reference panels (footlong 1, 6" 0.5): Subway's own calorie ratios.
  const ratios = vb.groups.flatMap(g => g.optionIds.map((id, i) => { const o = refOf(g.id, id, i), fc = FC[id]?.[p.id]; return o?.calories > 0 && known(fc) ? round2(fc / o.calories) : null; })).filter(known);
  const size = mode(ratios);
  const salad = item.section === "Salads";
  const parts = [], tabs = [];
  for (const g of vb.groups) {
    const t = cfg.tabs[g.id]; if (!t) { if (!["BreadCustomizations"].includes(g.id)) throw new Error(`${item.name}: unknown group ${g.id}`); continue; }
    const defaults = new Set((g.defaultOptions ?? []).map(d => d.id));
    const group = { id: g.id, name: t.name, single: !!t.single, parts: [] };
    g.optionIds.forEach((id, i) => {
      const o = refOf(g.id, id, i);
      if (!o || !known(o.n.calories)) throw new Error(`${item.name} ${p.buildName}: option ${id} in ${g.id} has no panel`);
      const fc = FC[id]?.[p.id];
      let k = known(fc) && o.n.calories > 0 ? fc / o.n.calories : size, from = known(fc) ? `store: ${clean(o.name)} ${round2(fc)} cal for this product` : `store: ${clean(o.name)} panel x ${size} (this product's size)`;
      let n = scale(o.n, k);
      // Subway's default panel for a part of this very product (no other size) is what its printed total is built from.
      // Where the per-size calories disagree with it, the default panel wins; on salads the same holds for that sauce as
      // an add-on (Subway's salad dressing portion, see config.saladDressing).
      const dn = size === 1 && known(fc) ? (o.dn ?? (salad && g.id === "Sauce" ? saladDressings().get(id) : null)) : null;
      if (dn && Math.abs(dn.calories - fc) > 0.5) {
        n = dn; from = `store: Subway's ${defaults.has(id) ? "default" : "salad dressing"} panel for ${clean(o.name)}, ${round2(dn.calories)} cal (its per-size calories say ${round2(fc)})`;
        overrides.push(`${item.name}: ${clean(o.name)} ${round2(dn.calories)} cal (per-size data ${round2(fc)})`);
      }
      const part = { gid: g.id, code: id, label: cfg.displayNames?.[id]?.name ?? clean(o.name), n, from, kind: group.single ? "choice" : defaults.has(id) ? "default" : "add-on", picked: defaults.has(id), k, o };
      // Light / Extra: Subway's calories for each portion, against its Regular (same size, so the ratio carries over).
      const reg = portionOf(o, "regular");
      if (!group.single && !["Protein", "Egg", "Chips"].includes(g.id) && reg > 0) {
        const light = portionOf(o, "light"), extra = portionOf(o, "extra");
        const lr = lightRule(reg, light), er = extraRule(reg, extra);
        if (lr === "published") part.light = { n: scale(n, light / reg), how: `Subway's Light ${round2(light)} cal of Regular ${round2(reg)}` };
        else if (lr === "calculated") part.light = { n: scale(n, 0.5), how: `calculated: half of Regular (Subway lists Light ${round2(light)} cal)`, calculated: true };
        else if (lr === "held" && cfg.lightDecision?.publishedLightAsIs) {
          part.light = { n: scale(n, light / reg), how: `Subway's Light ${round2(light)} cal of Regular ${round2(reg)} (not half; shown by ${cfg.lightDecision.decidedBy}'s decision ${cfg.lightDecision.date})` };
          gaps.light.set(`${part.label}|${round2(light / reg)}`, { name: part.label, ratio: round2(light / reg) });
        }
        else if (lr === "held") gaps.light.set(`${part.label}|${round2(light / reg)}`, { name: part.label, ratio: round2(light / reg) });
        if (er === "published") part.extra = { n: scale(n, extra / reg), how: `Subway's Extra ${round2(extra)} cal of Regular ${round2(reg)}` };
        else if (er === "held") gaps.extra.set(part.label, { name: part.label });
      }
      group.parts.push(part);
    });
    // The item itself as the only bread (Personal Cheese Pizza): the base, not an edit.
    if (g.id === cfg.baseGroup.group && group.parts.length === 1 && norm(group.parts[0].label) === norm(item.storeName)) { parts.push({ ...group.parts[0], kind: "base" }); continue; }
    tabs.push(group); parts.push(...group.parts);
  }
  // Double Protein: Subway's Double adds the whole protein portion (all meats, plus the egg on breakfast subs).
  const proteinParts = parts.filter(x => (x.gid === "Protein" || x.gid === "Egg") && x.picked);
  const doubles = proteinParts.filter(x => x.gid === "Protein").map(x => ({ x, add: portionOf(x.o, "extra") - portionOf(x.o, "regular") })).filter(d => known(d.add));
  if (doubles.length) {
    const set = proteinParts.reduce((a, x) => a + (portionOf(x.o, "regular") ?? x.o.n.calories), 0);
    const ok = doubles.every(d => !isConflict(d.add, set));
    if (ok) for (const x of proteinParts) x.extra = { n: scale(x.n, 2), how: `calculated: 2 x ${x.label} (Subway's Double Protein adds ${round2(doubles[0].add)} cal for the whole portion of ${round2(set)})`, calculated: true };
    else gaps.protein.push(`${item.name} ${p.buildName}: Double adds ${doubles.map(d => round2(d.add)).join("/")} cal vs a portion of ${round2(set)}`);
  }
  // An add-on that is also one of the included meats (Bacon on a B.L.T.): the meat's Extra already adds it, so the add-on
  // goes; where the meat has no Extra (no Double printed), it stays, named apart so the two never share a cart label.
  const addOns = tabs.find(t => t.id === "Extra");
  if (addOns) addOns.parts = addOns.parts.filter(a => {
    const meat = parts.find(x => x !== a && x.picked && (x.gid === "Protein" || x.gid === "Egg") && norm(x.label) === norm(a.label));
    if (!meat) return true;
    if (meat.extra) { dropped.add(`${a.label} add-on where ${a.label} is in the sub (its Extra adds the same)`); parts.splice(parts.indexOf(a), 1); return false; }
    a.label = `${a.label} (Add-On)`; return true;
  });
  const printed = panelOf(p.nutrition);
  const included = parts.filter(x => x.kind === "base" || x.picked);
  const sum = sumPanels(included.map(x => x.n));
  return { label: cfg.versions[p.buildName] ?? null, code: String(p.id), n: printed, sum, parts, tabs: tabs.filter(t => t.parts.length), size,
    from: `store ${S.store}: Subway's printed panel for ${item.storeName} (${p.buildName})`, method: "published", printedCal: printed.calories,
    base: parts.find(x => x.kind === "base") ?? null };
}

// ---- 2. Items.
const items = [], checks = { sums: [], pdf: [], builtIn: [] }, leftOut = [];
const bottleByStore = new Map(cfg.bottles.map(b => [b.store, b]));
const FOUNTAIN = "9049", COOKIES = "4282";
const drinkNotes = [];
for (const { mp, section, sub, store } of listed) {
  const id = String(mp.id), storeName = clean(mp.displayName), M = S.modifiers[id];
  if (cfg.leftOut[id]) { leftOut.push({ code: id, name: storeName, why: cfg.leftOut[id] }); continue; }
  if (bottleByStore.has(id)) continue; // drinks below, with the fountain flavors
  if (id === FOUNTAIN || id === COOKIES) continue;
  if (!M?.modifiers) { // packaged sides, soups: the store's printed panel as sold
    const p = mp.products[0], n = panelOf(p.nutrition);
    if (!known(n.calories)) { leftOut.push({ code: id, name: storeName, why: "the store prints no calories for it" }); continue; }
    items.push({ name: storeName, storeName, section, sub, key: id, versions: [{ label: null, code: String(p.id), n, from: `store ${store ?? S.store}: Subway's printed panel (${p.buildName})`, method: "published", tabs: [] }] });
    continue;
  }
  const builds = mp.products.filter(p => p.available !== false);
  const suffix = builds.length === 1 ? cfg.suffix[builds[0].buildName] : null;
  const name = suffix && !storeName.endsWith(suffix) ? `${storeName} ${suffix}` : storeName;
  const item = { name, storeName, section, sub, key: id };
  item.versions = builds.map(p => buildProduct(item, M, p)).sort((a, b) => cfg.versionOrder.indexOf(a.label) - cfg.versionOrder.indexOf(b.label));
  item.defaultCode = (item.versions.find(v => v.label === cfg.defaultVersion) ?? item.versions[0]).code;
  items.push(item);
}
// Cookies: Subway sells "Cookies" and you pick the flavor; each flavor is its own item with Subway's unrounded panel.
{
  const M = S.modifiers[COOKIES], mp = listed.find(x => String(x.mp.id) === COOKIES), p = mp.mp.products[0], opts = opt(M);
  for (const id of M.variantBuilds[0].groups[0].optionIds) {
    const o = opts.get(id), fc = M.flavorCaloriesBySize[id]?.[p.id];
    const n = scale(o.n, known(fc) && o.n.calories > 0 ? fc / o.n.calories : 1);
    items.push({ name: `${clean(o.name)} Cookie`, storeName: `${clean(o.name)} Cookie`, section: mp.section, sub: mp.sub, key: `${COOKIES}/${id}`,
      versions: [{ label: null, code: id, n, from: `store ${S.store}: Subway's panel for the ${clean(o.name)} cookie (flavor ${id})`, method: "published", tabs: [] }] });
  }
}
// Drinks: fountain flavors by cup size (Subway's panel is for the Medium cup; its calories by size give the other cups),
// plus the bottle when the store also sells it; other bottles alone. Bottles use the maker's label (packaged-drinks).
const bottleVersion = (b) => { const d = packagedDrink(b.ref, b.container);
  drinkNotes.push(`${b.name} ${d.container.label}: ${round2(d.n.calories)} cal (${d.method}; ${d.from}; ${d.url}, read ${d.retrievedAt})`);
  return { label: d.container.label, code: b.store, n: d.n, from: d.from, method: d.method, url: d.url, retrievedAt: d.retrievedAt, tabs: [], drink: true }; };
const usedBottles = new Set();
{
  const M = S.modifiers[FOUNTAIN], mp = listed.find(x => String(x.mp.id) === FOUNTAIN), opts = opt(M), FC = M.flavorCaloriesBySize;
  const sizes = mp.mp.products.map(p => ({ id: String(p.id), label: { "Sm.": "Small", "Med.": "Medium", "Lg.": "Large" }[p.buildName] ?? p.buildName }));
  const ref = sizes.find(s => s.label === "Medium");
  const ratios = Object.fromEntries(sizes.map(s => [s.id, mode(Object.values(FC).filter(f => f[ref.id] > 0).map(f => round2(f[s.id] / f[ref.id])))]));
  const order = ["Small", "Medium", "Large"];
  for (const id of M.variantBuilds[0].groups[0].optionIds) {
    const o = opts.get(id), name = clean(o.name);
    const versions = [...sizes].sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label)).map(s => {
      const k = o.n.calories > 0 ? FC[id][s.id] / o.n.calories : ratios[s.id];
      const exact = s.id === ref.id;
      return { label: s.label, code: `${id}/${s.id}`, n: scale(o.n, k), method: exact ? "published" : "calculated", tabs: [],
        from: exact ? `store ${S.store}: Subway's panel for ${name}, Medium cup` : `calculated: Subway's Medium panel x ${round2(k)} (${o.n.calories > 0 ? `Subway's ${FC[id][s.id]} cal for the ${s.label} cup` : `Subway's ${s.label} / Medium ratio for every fountain flavor`})` };
    });
    const bottle = cfg.bottles.find(b => norm(b.name) === norm(name));
    if (bottle) { versions.push(bottleVersion(bottle)); usedBottles.add(bottle.store); }
    items.push({ name, storeName: name, section: mp.section, sub: "Fountain Drinks", key: `${FOUNTAIN}/${id}`, versions, defaultCode: `${id}/${ref.id}` });
  }
  for (const b of cfg.bottles.filter(b => !usedBottles.has(b.store)))
    items.push({ name: b.name, storeName: b.name, section: mp.section, sub: "Bottled Beverages", key: b.store, versions: [bottleVersion(b)] });
}

// ---- 3. Checks against Subway's own numbers: sum of parts vs printed card, and the PDF.
const pdfUsed = new Set();
const nOf = (r) => Object.fromEntries(NUTRIENTS.map(k => [k, cellNumber(r.values[k])]));
const pclean = (s) => norm(String(s).replace(/^6" /, "").replace(/\*+/g, "").replace(/\s*\(\d[^)]*\)$/, ""));
function pdfRowFor(item, v) {
  const A = cfg.pdfMatch.aliases, base = item.storeName.replace(/ (Wrap|for Kids)$/, "");
  let sec, group = () => true, k = 1;
  if (item.section === "Sandwiches") { sec = "SANDWICHES"; group = (g) => !/Fresh Fit|Kids/.test(g); k = v.label === "Footlong" ? 2 : 1; }
  else if (item.section === "Breakfast") { sec = "BREAKFAST & PIZZA & SLIDERS"; group = (g) => v.label ? /Artisan Italian/.test(g) : /Wrap/.test(g); k = v.label === "Footlong" ? 2 : 1; }
  else if (item.section === "Wraps") { sec = "WRAPS"; group = (g) => g !== "Protein Pockets"; }
  else if (item.section === "Protein Pockets") { sec = "WRAPS"; group = (g) => g === "Protein Pockets"; }
  else if (item.section === "Salads") sec = "SALADS";
  else if (item.section === "Protein Bowls") sec = "PROTEIN BOWLS";
  else if (item.section === "Fresh Fit for Kids") { sec = "SANDWICHES"; group = (g) => /Kids/.test(g); }
  else if (item.section === "Personal Pizza") { sec = "BREAKFAST & PIZZA & SLIDERS"; group = (g) => /Pizza/.test(g); }
  else if (["Snacks, Sides & Desserts", "Soups"].includes(item.section)) sec = "DESSERTS & SIDES";
  else return null;
  const names = [base, A[`${sec}|${base}`], A[base], A[item.storeName], A[base] && A[base] + cfg.pdfMatch.saladSuffix, base + cfg.pdfMatch.saladSuffix].filter(Boolean).map(pclean);
  const rows = pdfEv.rows.filter(r => r.section === sec && group(r.group ?? "") && names.includes(pclean(r.name)));
  const best = rows.sort((a, b) => names.indexOf(pclean(a.name)) - names.indexOf(pclean(b.name)))[0];
  return best ? { row: best, k } : null;
}
for (const it of items) for (const v of it.versions) {
  if (v.sum) {
    const sumCal = v.sum.calories, p = v.printedCal;
    v.sumResult = compareCalories(p, label.calories(sumCal));
    checks.sums.push({ name: it.name, version: v.label, printed: p, sum: round2(sumCal), result: v.sumResult, conflict: isConflict(sumCal, p) });
  }
  if (v.drink || it.section === "Drinks") continue; // Subway's PDF prints no drinks
  const hit = pdfRowFor(it, v);
  if (!hit) { checks.pdf.push({ name: it.name, version: v.label, card: v.n.calories, pdf: null, result: "not in the PDF" }); continue; }
  pdfUsed.add(hit.row.id);
  const pdfCal = nOf(hit.row).calories * hit.k;
  checks.pdf.push({ name: it.name, version: v.label, card: round2(v.n.calories), pdf: pdfCal, row: hit.row.id, x: hit.k, result: compareCalories(label.calories(v.n.calories), pdfCal) });
}

// ---- 4. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE }, nutrition, image } });
const nsOf = (v) => ({ method: v.method, url: v.url ?? SITE, linkedFrom: v.url ? "packaged-drinks reference (maker's label)" : `subway.com ordering site, store ${S.store}`, retrievedAt: v.retrievedAt ?? S.retrievedAt, provider: v.from, panel: v.from, matchedBy: "store product id" });
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
const menuItems = [], ingredientRecords = [], byId = new Map(), entries = [], editRules = {}, resultItems = [];
const expected = new Map();
let editItems = 0;
// One record per distinct part (same name, tab, numbers and edits): shared by every item that has it.
function record(tab, p) {
  const byCount = {};
  if (p.kind === "default") { byCount[0] = D(scale(p.n, -1)); if (p.light) byCount[0.5] = D(minus(p.light.n, p.n)); if (p.extra) byCount[2] = D(minus(p.extra.n, p.n)); }
  else if (p.kind === "choice") { if (p.picked) byCount[0] = D(scale(p.n, -1)); else byCount[1] = D(p.n); }
  else { byCount[1] = D(p.n); if (p.light) byCount[0.5] = D(p.light.n); if (p.extra) byCount[2] = D(p.extra.n); }
  const trial = { level: "store", calories: `${p.from}: ${round2(p.n.calories)} cal`, ...(p.light ? { light: `${p.light.how}: ${round2(p.light.n.calories)} cal` } : {}),
    ...(p.extra ? { extra: `${p.extra.how}: ${round2(p.extra.n.calories)} cal` } : {}), ...(p.light?.calculated || p.extra?.calculated ? { method: "calculated" } : {}) };
  const body = { name: p.label, categories: [tab.name], nutrition: D(p.n), maxQuantity: byCount[2] ? 2 : 1, nutritionDeltaByCount: byCount, source: { trial } };
  const id = `${cfg.id}--${slug(tab.name)}-${slug(p.label)}-${createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 8)}`;
  if (!byId.has(id)) {
    const rec = { id, ...body, defaultOrder: ingredientRecords.length };
    ingredientRecords.push(rec); byId.set(id, rec);
    entries.push({ id, kind: "ingredient", keys: [`ingredient:${slug(tab.name)}:${p.code}:${id.slice(-8)}`] });
    const cal = (x) => round2(x.calories);
    expected.set(id, { light: p.light ? round2(cal(p.light.n) - (p.kind === "default" ? cal(p.n) : 0)) : null, extra: p.extra ? round2(cal(p.extra.n) - (p.kind === "default" ? cal(p.n) : 0)) : null });
  }
  return id;
}
function customization(tabs) {
  const out = [], defaults = [];
  for (const t of tabs) {
    const ruleId = `${cfg.id}-edits-${slug(t.name)}${t.single ? "-choice" : ""}`;
    editRules[ruleId] = t.single ? { maxQuantity: 1, allowNone: true } : { maxQuantity: 30, allowNone: true };
    const ids = t.parts.map(p => { const id = record(t, p); if (p.picked) defaults.push(id); return id; });
    out.push({ name: t.name, id: ruleId, ingredients: ids, allowNone: true });
  }
  return out.length ? { customization: { ingredientCategories: out }, defaults } : null;
}
const sectionItems = (s) => items.filter(i => i.section === s);
for (const s of order) for (const it of sectionItems(s)) {
  const itemId = `${cfg.id}-${slug(it.name)}`, position = order.indexOf(it.section);
  if (menuItems.some(m => m.id === itemId)) throw new Error(`two items named ${it.name}`);
  const first = it.versions.find(v => v.code === it.defaultCode) ?? it.versions[0];
  const rec = { id: itemId, name: it.name, image: "/logo.svg", category: it.section, categories: [it.section], servingType: "single",
    navigationCategories: [{ label: it.section, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuItems.length, source: source([it.key], nsOf(first)) };
  entries.push({ id: itemId, kind: "item", keys: [`src:${it.key}`, `name:${norm(it.section)}/${norm(it.name)}`] });
  const multi = it.versions.length > 1, vid = (v) => `${itemId}-${slug(v.label)}`;
  if (multi) {
    rec.variants = it.versions.map(v => { entries.push({ id: vid(v), kind: "variant", keys: [`${itemId}/variant-source:${v.code}`, `${itemId}/variant:${norm(v.label)}`] });
      return { id: vid(v), label: v.label, image: "/logo.svg", categories: [it.section], nutrition: panel(v.n), source: source([v.code], nsOf(v)) }; });
    rec.defaultVariantId = vid(first);
  }
  if (cfg.app.ingredientEdits && it.versions.some(v => v.tabs?.length)) {
    editItems++;
    const per = it.versions.map(v => ({ v, c: customization(v.tabs) }));
    for (const x of per) x.v.defaults = x.c?.defaults ?? [];
    if (multi) { rec.customizationByVariantId = {}; rec.ingredientsByVariantId = {};
      for (const { v, c } of per) { rec.customizationByVariantId[vid(v)] = c?.customization ?? { ingredientCategories: [] }; rec.ingredientsByVariantId[vid(v)] = c?.defaults ?? []; } }
    const c0 = per.find(x => x.v === first).c;
    if (c0) { rec.customization = c0.customization; if (c0.defaults.length) rec.ingredients = c0.defaults; }
  }
  menuItems.push(rec);
  resultItems.push({ name: it.name, category: it.section,
    variants: it.versions.map(v => ({ label: multi ? v.label : undefined, storeCode: v.code, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: v.drink ? "maker" : "L1", method: v.method, source: v.from }])) })),
    edits: first.tabs?.length ? Object.fromEntries(first.tabs.map(t => [t.name, t.parts.map(p => p.label)])) : undefined });
}
for (const it of items) if (!order.includes(it.section)) throw new Error(`${it.name}: section ${it.section} is not in app.categoryOrder`);

// ---- 5. Built-in checks every run.
const builtIn = [...checks.builtIn, ...bundleTotalErrors(menuItems), ...portionErrors(ingredientRecords, (g) => expected.get(g.id) ?? null)];
if (menuItems.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");
// The card is Subway's printed total; the parts that come off are Subway's own. What they leave when every part is off
// (the base plus label rounding) must not go below zero by more than the label's rounding.
const negatives = [];
for (const it of items) for (const v of it.versions) {
  if (!v.defaults?.length) continue;
  const left = minus(v.n, sumPanels(v.defaults.map(id => byId.get(id).nutrition)));
  if (known(left.calories) && left.calories < -5.01) builtIn.push(`${it.name} ${v.label ?? ""}: every part off leaves ${left.calories} cal`);
  if (known(left.calories) && left.calories < 0) negatives.push({ name: it.name, version: v.label, left: left.calories });
}
const unknownPicks = items.flatMap(it => it.versions.flatMap(v => (v.tabs ?? []).filter(t => t.single && t.parts.filter(p => p.picked).length > 1).map(t => `${it.name} ${v.label}: two picks in ${t.name}`)));
builtIn.push(...unknownPicks);
const notUsedWhy = (r) => cfg.pdfNotUsed.find(x => new RegExp(x.match).test(r.id))?.why ?? null;
const pdfOnly = pdfEv.rows.filter(r => !pdfUsed.has(r.id)).map(r => ({ id: r.id, name: r.name, calories: cellNumber(r.values.calories), why: notUsedWhy(r) }));
const unexplained = pdfOnly.filter(p => !p.why);
if (unexplained.length) builtIn.push(`PDF rows neither used nor explained: ${unexplained.map(p => p.id).join(", ")}`);

const sumConflicts = checks.sums.filter(x => x.conflict), pdfConflicts = checks.pdf.filter(x => x.result === "conflict");
const knownGaps = [
  cfg.lightDecision?.publishedLightAsIs
    ? { name: "Light portions not half", reasons: [`Subway's own Light is not half of Regular for ${gaps.light.size} part(s) (${[...new Set([...gaps.light.values()].map(g => g.name))].sort().join(", ")}): shown with Subway's own Light number. ${cfg.lightDecision.note}`], level: 1 }
    : { name: "Light portions held", reasons: [`Subway's Light is two-thirds of Regular for ${gaps.light.size} part(s) (${[...new Set([...gaps.light.values()].map(g => g.name))].sort().join(", ")}): held under the Light rule (docs/rules/easy-portion-correction.md); None / Regular / Extra stay`], level: 3 },
  { name: "Extra protein", reasons: [cfg.doubleProtein.note, ...(gaps.protein.length ? [`no Extra where Subway's Double does not match: ${gaps.protein.join("; ")}`] : [])], level: 1 },
  { name: "Impossible panels", reasons: impossible.size ? [...impossible].map(x => `${x}: carbs left blank`) : ["none"], level: 1 },
  { name: "Add-ons that repeat a meat", reasons: [...dropped], level: 1 },
  { name: "Portion macros", reasons: ["Subway lists Light and Extra as calories only: their macros are the Regular panel scaled by Subway's calorie ratio (calculated)"], level: 1 },
  { name: "Subway's part numbers that disagree", reasons: [cfg.saladDressing.note, `Subway's data gives some parts two numbers on one product (its default panel and its per-size calories). The default panel is used: it is what the printed total is built from, and with it every card agrees with its parts. Cases: ${Object.entries(overrides.reduce((a, o) => { const k = o.replace(/^[^:]*: /, ""); (a[k] ??= []).push(o.split(":")[0]); return a; }, {})).map(([k, xs]) => `${k} on ${xs.length > 3 ? `${xs.length} items` : xs.join(", ")}`).join("; ")}`], level: 1 },
  { name: "Sum of parts vs printed total", reasons: sumConflicts.length ? sumConflicts.map(x => `${x.name}${x.version ? ` ${x.version}` : ""}: parts ${x.sum} vs printed ${x.printed}; the printed total is kept, and edits work from it`) : ["every card agrees with the sum of Subway's parts"], level: 1 },
  { name: "Drinks", reasons: [cfg.bottleNote, cfg.sections && "Fountain cups: Subway's Medium panel; Small and Large scaled by Subway's own calories for each cup (calculated)."], level: 1 },
];
const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `Subway's ordering site (store ${S.store}): printed panels per size and Subway's per-part numbers; cross-checked against Subway's U.S. Nutrition Information (October 2026). Trial import, not published.`,
    lastUpdated: S.retrievedAt, description: "Trial import: subs as 6-inch and Footlong, wraps, salads, protein bowls, protein pockets, breakfast, pizza, kids' mini subs, sides, cookies, soups and drinks, each part editable from Subway's own numbers. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: SITE },
  knownGaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 6. Result + review.
const variantRows = resultItems.flatMap(i => i.variants);
const score = scoreOf(variantRows);
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: { pdf: pdfEv.retrievedAt, store: S.retrievedAt },
  sources: [{ id: `subway-store-${S.store}`, level: "L1", what: `subway.com ordering site, ${S.storeLabel}`, url: SITE },
    { id: "subway-us-nutrition-2026-10", level: "L1", what: pdfEv.title, url: pdfEv.url, linkedFrom: pdfEv.linkedFrom, lastModified: pdfEv.lastModified }],
  score: { ...score, items: resultItems.length, versions: variantRows.length, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems },
  checks: { sumOfParts: checks.sums, pdf: checks.pdf, negatives, builtIn, appErrors: errors }, pdfOnly, leftOut, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const cat = (c) => resultItems.filter(i => i.category === c);
const count = (xs, r) => xs.filter(x => x.result === r).length;
const md = [
  `# Subway trial import`, "",
  `Menu, cards and parts from Subway's ordering site for ${S.storeLabel} (store ${S.store}), read ${S.retrievedAt.slice(0, 10)}: each product's printed panel per size, and per product Subway's unrounded per-part panels, Light / Regular / Extra calories and calories by size. Cross-checked against "${pdfEv.title}" (last modified ${pdfEv.lastModified}), the "Nutrition Data Tables (USA)" link on ${cfg.app.nutritionPage}. Bottled drinks: the maker's label (data/packaged-drinks.json).`, "",
  `## Score`, "",
  `- ${resultItems.length} menu items in ${variantRows.length} versions: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  ...order.map(c => `  - ${c}: ${cat(c).length} items, ${cat(c).reduce((a, i) => a + i.variants.length, 0)} versions`),
  `- Edits on ${editItems} items (${ingredientRecords.length} distinct ingredient records, shared between items).`,
  ...variantRows.filter(v => v.completeness !== "full").map(v => `  - not full: ${resultItems.find(i => i.variants.includes(v)).name}${v.label ? ` ${v.label}` : ""} — missing ${v.missing.join(", ")}`), "",
  `## Shape`, "",
  `- Subs: one item, versions 6-inch and Footlong (default Footlong: ${cfg.defaultVersionNote}) Each version's edits use that size's parts.`,
  `- Wraps, salads, protein bowls and protein pockets: their own items (Subway's own products with their own builds), named with the build.`,
  `- ${cfg.tabsNote}`,
  `- ${cfg.portionRule}`,
  `- ${cfg.doubleProtein.note}`,
  `- ${cfg.saladDressing.note}`, "",
  `## Checks`, "",
  `- Printed total vs the sum of Subway's default parts (conflict rule: over 10% or over 50 cal): ${checks.sums.length - sumConflicts.length} of ${checks.sums.length} agree; ${sumConflicts.length} do not (printed kept).`,
  ...sumConflicts.map(x => `  - ${x.name}${x.version ? ` ${x.version}` : ""}: printed ${x.printed}, parts ${x.sum} (${round2(x.sum - x.printed)})`),
  `- Card vs the PDF (6" rows x 2 for footlongs): ${count(checks.pdf, "match")} match, ${count(checks.pdf, "close")} close, ${pdfConflicts.length} conflict, ${checks.pdf.filter(x => x.result === "not in the PDF").length} not in the PDF.`,
  ...pdfConflicts.map(x => `  - ${x.name}${x.version ? ` ${x.version}` : ""}: store ${x.card} vs PDF ${x.pdf} (${x.row}${x.x > 1 ? ` x ${x.x}` : ""}); the store's panel is kept (it is the current build)`),
  `  - not in the PDF: ${checks.pdf.filter(x => x.result === "not in the PDF").map(x => `${x.name}${x.version ? ` ${x.version}` : ""}`).join(", ")}`,
  `- Built-in: Light/Extra deltas = Subway's portions: ${builtIn.some(b => /Light|Extra/.test(b)) ? "FAIL" : "yes"}. No ice: ${builtIn.some(b => /ice/.test(b)) ? "FAIL" : "yes"}. Every part off leaves at least the label's rounding: ${builtIn.some(b => /every part off/.test(b)) ? "FAIL" : "yes"} (${negatives.length} versions end a few calories below zero, inside label rounding). Every PDF row used or explained: ${unexplained.length ? "NO" : "yes"}.`,
  `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Drinks`, "", ...drinkNotes.map(x => `- ${x}`), "",
  `## Left out`, "", ...leftOut.map(x => `- ${x.name} (${x.code}): ${x.why}`), ...Object.entries(cfg.leftOut).filter(([k]) => !/^\d+$/.test(k)).map(([k, v]) => `- ${k}: ${v}`),
  ...Object.entries(pdfOnly.reduce((a, p) => { (a[p.why] ??= []).push(p); return a; }, {})).map(([why, ps]) => `- ${ps.length} PDF rows — ${why}`), "",
  `## Known gaps`, "", ...knownGaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  `## Ingredient names (for food icons)`, "", [...new Set(ingredientRecords.map(g => g.name))].sort().join(", ") + ".", "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${resultItems.length} (${variantRows.length} versions; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); edits on ${editItems}, ${ingredientRecords.length} records`);
console.log(`sum of parts: ${checks.sums.length - sumConflicts.length}/${checks.sums.length} agree; PDF: ${count(checks.pdf, "match")} match, ${count(checks.pdf, "close")} close, ${pdfConflicts.length} conflict`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
