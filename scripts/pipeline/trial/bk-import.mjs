// Burger King reader for the trial import engine. Usage: node scripts/pipeline/trial/bk-import.mjs [--stage]
// Reads staging/bk/import.config.json + saved evidence (capture-bk.mjs). Writes staging/bk/trial/.
// With --stage it adds Burger King to the dev-only staged preview. Publishes nothing.
//
// Sources, highest rank first:
//   L2 store menu   bk.com's app menu for the sampled store: menu, sizes, combos, modifiers, nutrition. Live.
//   L2 explorer     bk.com/nutrition (Nutrition Explorer), same backend: explicit zeros and unrounded values.
//   L1 PDF          "BURGER KING® USA Nutrition Information", November 2022, on BK's file host. Cross-check only:
//                   the live site outranks it when the gap is within 10% and 50 cal; bigger gaps are listed for review.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, ICE, panel, validateApp, stage,
  compareCalories, lightRule, extraRule, scale, minus, sumPanels, bundleTotalErrors, portionErrors, scoreOf } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/bk");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const storeEv = read("storeMenu"), explorerEv = read("explorer"), pdfEv = read("pdf");
const M = storeEv.menu, E = new Map(M.entries.map(e => [e.id, e]));
const SITE = "https://www.bk.com/menu";
const nameOf = (e) => String(e?.name?.en ?? e?.name?.locale ?? "").replace(/\s+/g, " ").trim();
const entriesOf = (e) => Array.isArray(e?.options) ? e.options : e?.options?.entries ?? [];
const defaultsOf = (e) => Array.isArray(e?.options) ? [] : e?.options?.defaults ?? [];
// Sold for pickup at the sampled store: neither the link to it nor the entry itself says pickup: false.
// Gap pass: other stores' menus (config.evidence.otherStores). An item, picker, combo or modifier the sampled store
// doesn't sell but another sampled store sells for pickup counts as sold (entry ids and nutrition are national).
// Sections are not widened, so delivery-only deal sections stay out.
const otherStores = (cfg.evidence.otherStores ?? []).map(f => JSON.parse(readFileSync(resolve(dir, f), "utf8")));
const elsewhere = new Map();
for (const st of otherStores) for (const e of st.menu.entries)
  if (!["SECTION", "MENU"].includes(e.type) && e.availability?.pickup !== false) elsewhere.set(e.id, [...(elsewhere.get(e.id) ?? []), st.storeId]);
const soldHere = (link, e) => link?.availability?.pickup !== false && e?.availability?.pickup !== false;
const fromElsewhere = new Map(); // name -> store ids, for the review
const sold = (link, e) => {
  if (soldHere(link, e)) return true;
  const at = e && elsewhere.get(e.id);
  if (!at) return false;
  fromElsewhere.set(nameOf(e), at);
  return true;
};
const nameKey = (name) => norm(String(name).replace(/['’]/g, "")); // "Barq's" and "Barqs" are one name
const kids = (e) => (e?.productType ?? []).includes("NON_FOOD");

// ---- Nutrition. BK fields -> ours; anything BK leaves out stays null.
const FIELDS = { protein: "proteins", carbs: "carbohydrates", totalFat: "fat", satFat: "saturatedFat", transFat: "transFat", cholesterol: "cholesterol", sodium: "sodium", fiber: "fiber", sugars: "sugar" };
const fromBk = (nut) => { const n = nut?.nutrients ?? {}; const c = nut?.calories?.def ?? (typeof nut?.calories === "number" ? nut.calories : null);
  return { calories: known(c) ? c : null, ...Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, known(n[f]) ? n[f] : null])) }; };
const explorerById = new Map();
for (const s of explorerEv.sections) for (const it of s.options ?? []) explorerById.set(it._id, it);
const fillNotes = { zeros: [], unrounded: 0, differ: [] };
// A drink whose bk.com number is plainly wrong but whose maker publishes a label that holds at every
// size (a zero-calorie soda): the label's numbers, flagged Estimated in the app (config.makerLabel).
const makerRules = new Map(Object.entries(cfg.makerLabel ?? {}).map(([name, rule]) => [nameKey(name), { name, ...rule }]));
const makerRuleFor = (name) => { const k = nameKey(name); return makerRules.get(k) ?? makerRules.get(k.replace(/^(small|medium|large|value) /, "")) ?? null; };
const makerLabelUsed = new Set();
function itemNutrition(e) {
  const rule = makerRuleFor(nameOf(e));
  if (rule) {
    makerLabelUsed.add(rule.name);
    const n = { calories: null, ...Object.fromEntries(Object.keys(FIELDS).map(k => [k, null])), ...rule.values };
    return { n, from: `maker's label (${rule.sources.join(" ; ")}, checked ${rule.checkedAt}); bk.com listed ${fromBk(e.nutrition).calories ?? "no"} cal`, estimated: rule.note, method: "maker-label" };
  }
  const override = overrideFor(nameOf(e));
  const result = bkNutrition(e);
  if (!override) return result;
  nutritionOverrideUsed.add(override.name);
  return { n: { ...result.n, ...override.values }, from: `${result.from}; ${Object.keys(override.values).join(", ")} from ${override.source} (approved ${override.approved})`, estimated: override.note, method: "nutrition-override" };
}
// Fields where BK's own data contradicts itself, replaced by another first-party BK number after
// manual review and Tef's approval (config.nutritionOverride; docs/rules/nutrition-override.md).
const overrides = new Map(Object.entries(cfg.nutritionOverride ?? {}).map(([name, rule]) => [nameKey(name), { name, ...rule }]));
const overrideFor = (name) => overrides.get(nameKey(name)) ?? null;
const nutritionOverrideUsed = new Set();
function bkNutrition(e) {
  const n = fromBk(e.nutrition), x = explorerById.get(e.id)?.nutritionWithModifiers;
  if (!x) return { n, from: "store menu" };
  let from = "store menu";
  const xv = { calories: x.calories, ...Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, x[f]])) };
  for (const k of NUTRIENTS) {
    if (!known(xv[k])) continue;
    if (!known(n[k])) { n[k] = xv[k]; from = "store menu + Nutrition Explorer"; if (k === "calories") fillNotes.zeros.push(`${nameOf(e)}: ${xv[k]} cal`); }
    // the store menu cuts decimals; bk.com/nutrition keeps them
    else if (xv[k] !== n[k] && Math.abs(xv[k] - n[k]) < 1) { n[k] = xv[k]; fillNotes.unrounded++; from = "store menu + Nutrition Explorer"; }
    else if (k === "calories" && xv[k] !== n[k]) fillNotes.differ.push(`${nameOf(e)}: store ${n[k]}, explorer ${xv[k]}`);
  }
  return { n, from };
}
const nonFood = (e) => cfg.nonFood.map(norm).includes(norm(nameOf(e))) || (kids(e) && !(fromBk(e.nutrition).calories > 0));
// Items the config leaves out on purpose (a number on bk.com that is plainly wrong): not shown, not in meals or bundles.
const excludeRules = new Map((cfg.excludeItems ?? []).map(x => [nameKey(x.name), x]));
// A meal slot's sized copy ("Value Mello Yello Zero") is the same item: the size word is dropped before the lookup.
const excludeRuleFor = (name) => { const k = nameKey(name); return excludeRules.get(k) ?? excludeRules.get(k.replace(/^(small|medium|large|value) /, "")) ?? null; };
const excluded = (e) => excludeRuleFor(nameOf(e));
// Sold nowhere at the sampled store: neither for pickup nor for delivery.
const soldNowhere = (link, e) => [link?.availability, e?.availability].some(a => a?.pickup === false && a?.delivery === false);

// ---- 1. Walk the menu: sections -> items, pickers (sizes, versions, combo sizes) and combos.
const items = [], itemByEntry = new Map(), skipped = [], comboLeaves = [], unsold = [];
const categoryOrder = cfg.app.categoryOrder;
function leavesOf(picker) {
  const out = [];
  const walk = (id, path, link) => {
    const e = E.get(id); if (!e) return;
    if (!sold(link, e)) return;
    if (e.type === "ITEM" || e.type === "COMBO") { out.push({ e, path }); return; }
    const next = e.type === "ASPECT_OPTION" && !/alacarte/i.test(id.split("$").pop()) ? [...path, nameOf(e)] : path;
    for (const o of entriesOf(e)) walk(o.entryId, next, o);
  };
  for (const o of entriesOf(picker)) walk(o.entryId, [], o);
  return out;
}
// A version's label: the picker's own words for it ("Small", "With Cheese"); "No Thanks" is the plain version.
function labelFor(picker, path, item) {
  const words = new Set(norm(nameOf(picker)).split(" "));
  let label = path.filter(p => !/^no thanks$/i.test(p)).map(p => p.replace(/\s*-\s*(Entre[eé] only|Side and Drink Included)$/i, "")).join(", ");
  const stripped = norm(label).split(" ").filter(w => !words.has(w)).join(" ");
  if (stripped && stripped !== norm(label) && label.split(" ").length > 1) label = label.split(" ").filter(w => !words.has(norm(w))).join(" ");
  if (/^\d+$/.test(label)) label = nameOf(item).split(" ").filter(w => !words.has(norm(w))).join(" ") || label; // "3" -> "3 Pc."
  return label || (path.length ? "Regular" : nameOf(item));
}
// Main-menu sections first, so an item sold all day (fries, drinks) lands in its main-menu section, not the breakfast one.
const rootSections = entriesOf(E.get(M.rootMenuEntryId));
const mainFirst = [...rootSections.filter(l => E.get(l.entryId)?.dayParts?.includes(cfg.mainDaypart)), ...rootSections.filter(l => !E.get(l.entryId)?.dayParts?.includes(cfg.mainDaypart))];
for (const sectionLink of mainFirst) {
  const section = E.get(sectionLink.entryId), sName = nameOf(section);
  if (!(sName in cfg.categoryMap)) throw new Error(`section "${sName}" is not in categoryMap`);
  if (!sold(sectionLink, section)) { unsold.push(`${sName} (section)`); continue; }
  const category = cfg.categoryMap[sName];
  for (const link of entriesOf(section)) {
    const e = E.get(link.entryId);
    if (!e) continue;
    if (!sold(link, e)) { unsold.push(nameOf(e)); continue; }
    if (e.type === "COMBO") { comboLeaves.push({ combo: e, picker: null, section: sName }); continue; }
    if (nonFood(e)) { if (!skipped.some(s => s.name === nameOf(e))) skipped.push({ name: nameOf(e), why: "not food (0-cal merchandise or toy)" }); continue; }
    if (excluded(e)) { if (!skipped.some(s => s.name === nameOf(e))) skipped.push({ name: nameOf(e), why: `left out by the config: ${excluded(e).why}` }); continue; }
    const leaves = e.type === "PICKER" ? leavesOf(e) : [{ e, path: [] }];
    for (const l of leaves.filter(l => l.e.type === "COMBO")) comboLeaves.push({ combo: l.e, picker: e, section: sName });
    const itemLeaves = leaves.filter(l => l.e.type === "ITEM" && !itemByEntry.has(l.e.id));
    if (!category || !itemLeaves.length) continue;
    const key = e.type === "PICKER" ? e.id : `item:${e.id}`;
    const item = { key, name: nameOf(e), category, section: sName, entry: e, variants: [] };
    for (const l of itemLeaves) {
      const { n, from, estimated, method } = itemNutrition(l.e);
      item.variants.push({ entry: l.e, label: itemLeaves.length > 1 ? labelFor(e, l.path, l.e) : nameOf(l.e), itemName: nameOf(l.e), nutrition: n, from, estimated, method });
      itemByEntry.set(l.e.id, { item, variant: item.variants.at(-1) });
    }
    // BK's default version: follow the picker's defaults down to a leaf.
    if (e.type === "PICKER") { let cur = e; for (let i = 0; i < 10 && cur && !["ITEM", "COMBO"].includes(cur.type); i++) cur = E.get(defaultsOf(cur)[0] ?? entriesOf(cur)[0]?.entryId);
      item.defaultVariant = item.variants.find(v => v.entry.id === cur?.id) ?? null; }
    // The plain version leads the list ("Regular", then "With Cheese"...); sizes keep BK's order.
    const plain = item.variants.find(v => v.label === "Regular");
    if (plain) item.variants = [plain, ...item.variants.filter(v => v !== plain)];
    // Same label twice (two leaves read alike): fall back to the item names, which BK keeps distinct.
    if (new Set(item.variants.map(v => v.label)).size !== item.variants.length) for (const v of item.variants) v.label = v.itemName;
    items.push(item);
  }
}
// A version with no calories anywhere (store menu or bk.com/nutrition) is left out before anything points at it.
const leftOut = [];
for (const it of items) {
  const none = it.variants.filter(v => !known(v.nutrition.calories));
  if (!none.length) continue;
  leftOut.push({ name: it.name, labels: none.map(v => v.label), all: none.length === it.variants.length });
  for (const v of none) itemByEntry.delete(v.entry.id);
  it.variants = it.variants.filter(v => known(v.nutrition.calories));
}
for (const it of items.filter(i => !i.variants.length)) items.splice(items.indexOf(it), 1);
const byName = new Map();
for (const it of items) for (const v of it.variants) if (!byName.has(nameKey(v.itemName))) byName.set(nameKey(v.itemName), { item: it, variant: v });

// ---- 2. Ingredient edits (Level 3 data, from the same store menu). Every modifier group of an item:
// one ingredient sold as None / Light / Regular / Extra (BK's multipliers 0, 0.5, 1, 1.5 or 2) or a pick-one list
// (dipping sauce). The default is in the item's total; edits move it by BK's own value for each portion.
const mult = (id) => { const m = /modifierMultiplier_(\d+)-(\d+)/.exec(id); return m ? Number(m[1]) + Number(m[2]) / 100 : null; };
const countOf = (k) => k === 0 ? 0 : k < 1 ? 0.5 : k === 1 ? 1 : 2; // app counts: 0 none, 0.5 light, 1 regular, 2 extra
const portion = { light: { published: 0, calculated: [], held: [] }, extra: { published: 0, held: [] } };
const prepOnly = new Set(), noCalories = new Set(), unsupported = [];
let iceIgnored = 0;
function editsFor(item, v) {
  const out = { groups: [], selections: [] };
  for (const link of entriesOf(v.entry)) {
    const g = E.get(link.entryId);
    if (!g || g.type !== "MODIFIER_GROUP" || !sold(link, g)) continue;
    const gName = nameOf(g);
    if (ICE.test(gName)) { iceIgnored++; continue; }
    const opts = entriesOf(g).filter(o => sold(o, E.get(o.entryId))).map(o => ({ id: o.entryId, e: E.get(o.entryId), k: mult(o.entryId) })).filter(o => o.e);
    const defaults = new Set(defaultsOf(g));
    const withCal = opts.filter(o => known(o.e.nutrition?.calories?.def));
    if (!withCal.length) { // "Cut In Half", "Plain", "Low Carb": preparation, no nutrition; or nothing left to add at this store
      if (entriesOf(g).some(o => known(E.get(o.entryId)?.nutrition?.calories?.def))) noCalories.add(`${item.name}: ${gName} (no portion sold for pickup here)`);
      else prepOnly.add(gName);
      continue;
    }
    const multipliers = opts.filter(o => o.k !== null);
    const others = opts.filter(o => o.k === null);
    // Pick-one list: several different ingredients (each its own PLU), plus "None".
    const plus = new Set(multipliers.map(o => o.id.split("-").pop()));
    if (plus.size > 1) {
      const options = multipliers.filter(o => o.k > 0).map(o => ({ id: o.id, name: nameOf(o.e).replace(/^Regular\s+/i, ""), n: fromBk(o.e.nutrition), picked: defaults.has(o.id) }));
      const missing = options.filter(o => !known(o.n.calories));
      missing.forEach(o => noCalories.add(`${item.name}: ${o.name}`));
      out.selections.push({ name: gName, options: options.filter(o => known(o.n.calories)), defaulted: options.some(o => o.picked) });
      if (others.some(o => !/^none$/i.test(nameOf(o.e)))) unsupported.push(`${item.name}: "${gName}" option ${others.map(o => nameOf(o.e)).join(", ")}`);
      continue;
    }
    if (others.length) unsupported.push(`${item.name}: "${gName}" options without a portion size: ${others.map(o => nameOf(o.e)).join(", ")}`);
    const at = new Map(multipliers.map(o => [o.k, o]));
    const reg = at.get(1);
    if (!reg || !known(reg.e.nutrition?.calories?.def)) { noCalories.add(`${item.name}: ${gName} (no Regular portion with calories)`); continue; }
    const unit = fromBk(reg.e.nutrition);
    const dK = [...defaults].map(mult).find(k => k !== null) ?? 0;
    const portions = { 1: unit };
    const notes = {};
    const light = at.get(0.5);
    if (light) {
      const ln = fromBk(light.e.nutrition), rule = lightRule(unit.calories, ln.calories);
      if (rule === "published") { portions[0.5] = ln; portion.light.published++; }
      else if (rule === "calculated") { portions[0.5] = scale(unit, 0.5); notes.light = `calculated: half of regular (BK lists Light at ${ln.calories} cal)`; portion.light.calculated.push(`${item.name}: ${gName} (BK Light ${ln.calories}, Regular ${unit.calories})`); }
      else if (rule === "held") portion.light.held.push(`${item.name}: ${gName} (BK Light ${ln.calories}, Regular ${unit.calories})`);
      else noCalories.add(`${item.name}: Light ${gName}`);
    }
    const extraOpt = [...at].filter(([k]) => k > 1).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (extraOpt) {
      const xn = fromBk(extraOpt.e.nutrition), rule = extraRule(unit.calories, xn.calories);
      if (rule === "published") { portions[2] = xn; portion.extra.published++; notes.extraMultiplier = extraOpt.k; }
      else if (rule === "held") portion.extra.held.push(`${item.name}: ${gName} (BK Extra ${xn.calories}, Regular ${unit.calories})`);
      else noCalories.add(`${item.name}: Extra ${gName}`);
    }
    const none = at.get(0);
    // No None on BK's online ordering: the app still lets it be removed (the app tracks what people eat, not what
    // online ordering allows). Removing a default ingredient subtracts its own published number exactly.
    if (dK > 0 && !none) unsupported.push(`${item.name}: "${gName}": BK's online ordering offers no None; the app allows removing it (exact subtraction)`);
    const base = dK === 0 ? null : portions[countOf(dK)];
    if (dK > 0 && !base) { noCalories.add(`${item.name}: ${gName} (default portion has no calories)`); continue; }
    out.groups.push({ id: reg.id.split("$")[1], name: gName, unit, portions, notes, defaultCount: countOf(dK), base });
  }
  return out;
}
for (const it of items) for (const v of it.variants) v.edits = editsFor(it, v);
// Check: the item's published total holds at least its default ingredients (BK lists the bun and patty only in the total).
const includedOver = [];
for (const it of items) for (const v of it.variants) {
  const inc = v.edits.groups.filter(g => g.defaultCount > 0).reduce((a, g) => a + g.base.calories, 0) + v.edits.selections.flatMap(s => s.options.filter(o => o.picked)).reduce((a, o) => a + o.n.calories, 0);
  if (known(v.nutrition.calories) && inc > v.nutrition.calories + 1) includedOver.push(`${it.name}${it.variants.length > 1 ? ` (${v.label})` : ""}: default ingredients ${round2(inc)} cal > item ${v.nutrition.calories}`);
}

// ---- 3. Combos and bundles.
const hiddenItems = [];
// A combo slot's own copy of an item under another entry id: identical nutrition (every nutrient BK gives, calories
// above zero) to exactly one standalone menu version is that item (BK's Jr Treats cone and cup are the menu's).
function twinOf(n) {
  if (!(n.calories > 0)) return null;
  const same = (a, b) => NUTRIENTS.every(k => known(a[k]) === known(b[k]) && (!known(a[k]) || a[k] === b[k]));
  const hits = items.flatMap(it => it.variants.filter(v => same(v.nutrition, n)).map(v => ({ item: it, variant: v })));
  return hits.length === 1 ? hits[0] : null;
}
function targetOf(e, context) {
  if (nonFood(e) || excluded(e)) return null;
  const { n, from, estimated, method } = itemNutrition(e);
  const hit = itemByEntry.get(e.id) ?? byName.get(nameKey(nameOf(e))) ?? twinOf(n);
  // A meal's copy of a drink can lack the calorie field its menu twin has from bk.com/nutrition (a 0-cal drink): the
  // same name with the same published nutrients is the same drink.
  const sameNutrients = (a, b) => NUTRIENTS.filter(k => k !== "calories").every(k => !known(a[k]) || !known(b[k]) || a[k] === b[k]);
  if (!known(n.calories) && hit && sameNutrients(n, hit.variant.nutrition)) return hit;
  if (!known(n.calories)) { unsupported.push(`${nameOf(e)}: no calories on the store menu or bk.com/nutrition; left out of meals and bundles`); return null; }
  // Same name but a different recipe (meal versions): its own hidden record, so the meal total stays BK's.
  if (hit && hit.variant.nutrition.calories === n.calories) return hit;
  const key = `hidden:${e.id}`;
  let t = itemByEntry.get(key);
  if (!t) {
    const item = { key, name: nameOf(e), hidden: true, category: null, entry: e, variants: [{ entry: e, label: nameOf(e), itemName: nameOf(e), nutrition: n, from, estimated, method, edits: null }] };
    hiddenItems.push(item); t = { item, variant: item.variants[0] }; itemByEntry.set(key, t);
  }
  return t;
}
const slotsOf = (combo) => entriesOf(combo).filter(o => sold(o, E.get(o.entryId))).map(o => E.get(o.entryId)).filter(Boolean);
const slotRole = (s) => /^main item$/i.test(nameOf(s)) ? "main" : /sides?$/i.test(nameOf(s)) ? "side" : /drinks?$/i.test(nameOf(s)) ? "drink" : "other";
const isSimpleCombo = (combo) => { const r = slotsOf(combo).map(slotRole).sort().join(); const main = slotsOf(combo).find(s => slotRole(s) === "main");
  return r === "drink,main,side" && entriesOf(main).filter(o => sold(o, E.get(o.entryId))).length === 1; };
function groupOptions(slot, context, misses) {
  const byItem = new Map();
  for (const o of entriesOf(slot)) {
    const e = E.get(o.entryId); if (!e || !sold(o, e)) continue;
    const t = targetOf(e, context);
    if (!t) { if (excluded(e)) excludedOptions.push(`${context}: ${nameOf(e)}`); else if (!nonFood(e)) misses.push(`${context}: ${nameOf(e)}`); continue; }
    const vs = byItem.get(t.item) ?? []; if (!vs.includes(t.variant)) vs.push(t.variant); byItem.set(t.item, vs);
  }
  return byItem;
}
const comboOf = new Map(), comboMisses = [], excludedOptions = [], comboChecks = [], bundleGroups = new Map(), seenCombos = new Set();
for (const leaf of comboLeaves) {
  const combo = leaf.combo;
  if (seenCombos.has(combo.id)) continue; seenCombos.add(combo.id);
  const context = nameOf(combo);
  if (isSimpleCombo(combo)) {
    const slots = slotsOf(combo), main = slots.find(s => slotRole(s) === "main"), side = slots.find(s => slotRole(s) === "side"), drink = slots.find(s => slotRole(s) === "drink");
    const mainLink = entriesOf(main).find(o => sold(o, E.get(o.entryId)));
    const entree = itemByEntry.get(mainLink.entryId);
    if (!entree || entree.item.hidden) { comboMisses.push(`${context}: entree ${nameOf(E.get(mainLink.entryId))} is not a menu item`); continue; }
    const c = comboOf.get(entree.item) ?? { name: context.replace(/\s+(Small|Medium|Large)$/i, ""), sides: new Map(), drinks: new Map(), defaultSide: null, defaultDrink: null, combos: [] };
    for (const [into, slot] of [[c.sides, side], [c.drinks, drink]]) for (const [it, vs] of groupOptions(slot, context, comboMisses)) { const have = into.get(it) ?? []; for (const v of vs) if (!have.includes(v)) have.push(v); into.set(it, have); }
    const def = (slot) => { const d = defaultsOf(slot)[0]; return d && E.get(d) ? targetOf(E.get(d), context) : null; };
    c.defaultSide ??= def(side); c.defaultDrink ??= def(drink);
    c.combos.push({ name: context, entree: entree.variant, side: def(side), drink: def(drink), bk: fromBk(combo.nutrition).calories });
    comboOf.set(entree.item, c);
  } else {
    const key = leaf.picker ? `picker:${leaf.picker.id}` : `combo:${combo.id}`;
    const g = bundleGroups.get(key) ?? { key, name: leaf.picker ? nameOf(leaf.picker) : context, section: leaf.section, combos: [] };
    g.combos.push(combo); bundleGroups.set(key, g);
  }
}
// "Make it a combo" checks: entree + BK's default side + default drink = BK's own meal calories.
for (const [, c] of comboOf) for (const x of c.combos) if (x.side && x.drink && known(x.bk)) {
  const sum = round2(x.entree.nutrition.calories + x.side.variant.nutrition.calories + x.drink.variant.nutrition.calories);
  comboChecks.push({ name: x.name, bk: x.bk, sum, result: compareCalories(x.bk, sum) });
}
// Bundles: one per meal (sizes of one meal merge, the first size's defaults kept). One slot per BK combo slot.
const bundles = [], bundleNotes = [], bundleChecks = [];
for (const g of bundleGroups.values()) {
  const first = g.combos[0], name = g.name;
  const category = cfg.bundleCategories[g.section];
  if (!category) throw new Error(`no bundle category for section ${g.section}`);
  const slots = [];
  slotsOf(first).forEach((slot, i) => {
    const merged = new Map();
    for (const combo of g.combos) { const s = slotsOf(combo)[i]; if (!s) continue; for (const [it, vs] of groupOptions(s, name, comboMisses)) { const have = merged.get(it) ?? []; for (const v of vs) if (!have.includes(v)) have.push(v); merged.set(it, have); } }
    const d = defaultsOf(slot)[0], de = d && E.get(d);
    const label = cfg.combos.slotLabels?.[nameOf(slot)] ?? nameOf(slot).replace(/^(Small|Medium|Large|Value) /, "");
    // BK's default is not food (a toy): the slot starts empty at 0 cal and any of its food options can be added, with no limit
    // on how many (the app tracks what people eat, not what online ordering allows).
    if (de && nonFood(de)) {
      if (!merged.size) { bundleNotes.push(`${name} – ${nameOf(slot)}: BK's default is a ${nameOf(de)} (not food, not shown) and nothing else is sold here; the slot is left out`); return; }
      const opts = [...merged].flatMap(([item, variants]) => variants.map(v => `${item.variants.length > 1 ? `${item.name} ${v.label}` : item.name} (${v.nutrition.calories})`));
      const nowhere = [...new Set(g.combos.flatMap(combo => { const s = slotsOf(combo)[i]; return s ? entriesOf(s).filter(o => { const oe = E.get(o.entryId); return oe && !nonFood(oe) && soldNowhere(o, oe); }).map(o => nameOf(E.get(o.entryId))) : []; }))];
      bundleNotes.push(`${name} – ${nameOf(slot)}: BK's default is a ${nameOf(de)} (not food, not shown), so the ${label.toLowerCase()} starts empty at 0 cal; ${opts.join(" or ")} can be added (any number; BK's online ordering allows one).${nowhere.length ? ` The ${nowhere.join(", ")} ${nowhere.length > 1 ? "are" : "is"} left out (unavailable for pickup and delivery at this store)` : ""}`);
      slots.push({ label, addon: true, options: [...merged].map(([item, variants]) => ({ item, variants })), def: null });
      return;
    }
    if (!merged.size) return;
    let def = de ? targetOf(de, name) : null, how = "BK's default";
    if (!def || !merged.has(def.item)) { const [it, vs] = [...merged][0]; def = { item: it, variant: vs[0] }; how = "no BK default; first option"; bundleNotes.push(`${name} – ${nameOf(slot)}: ${how} (${it.name})`); }
    slots.push({ label, options: [...merged].map(([item, variants]) => ({ item, variants })), def });
  });
  const total = sumPanels(slots.filter(s => s.def).map(s => s.def.variant.nutrition));
  const bk = fromBk(first.nutrition).calories;
  bundleChecks.push({ name, bk, sum: total.calories, result: compareCalories(bk, total.calories) });
  bundles.push({ key: g.key, name, category, slots, total, url: SITE, sizes: g.combos.map(nameOf) });
}

// ---- 4. PDF cross-check: every PDF row against the live item it names.
const pdfRows = pdfEv.rows.filter(r => r.name && known(r.values.calories?.value));
const pdfIndex = new Map();
for (const it of [...items, ...hiddenItems]) for (const v of it.variants) for (const k of [nameKey(v.itemName), nameKey(`${it.name} ${v.label}`), ...(it.variants.length === 1 ? [nameKey(it.name)] : [])]) if (!pdfIndex.has(k)) pdfIndex.set(k, { item: it, variant: v });
// Anything on bk.com of that name, sold here or not (to say why a PDF row has no live match).
const anyByName = new Map();
for (const e of M.entries) if (["ITEM", "PICKER"].includes(e.type)) { const k = nameKey(nameOf(e)); const was = anyByName.get(k); if (!was || (was.availability?.pickup === false && e.availability?.pickup !== false)) anyByName.set(k, e); }
const pdfClean = (s) => nameKey(s).replace(/\b(sandwich|packet|each|w o syrup)\b/g, " ").replace(/\s+/g, " ").trim();
const cross = { match: [], close: [], conflict: [], pdfOnly: [], notCompared: [] };
const seenPdf = new Set();
for (const r of pdfRows) {
  if (seenPdf.has(r.name)) continue; seenPdf.add(r.name); // kids' rows repeat the main rows
  if (cfg.pdf.notCompared.some(p => new RegExp(p, "i").test(r.name) || new RegExp(p, "i").test(r.section ?? ""))) { cross.notCompared.push(r.name); continue; }
  const mapped = cfg.pdf.match[r.name] ?? null;
  const t = mapped ? pdfIndex.get(nameKey(mapped)) : pdfIndex.get(pdfClean(r.name)) ?? pdfIndex.get(nameKey(r.name));
  if (!t) {
    const listed = anyByName.get(nameKey(mapped ?? "")) ?? anyByName.get(pdfClean(r.name));
    const ex = listed && excluded(listed);
    const why = cfg.pdf.gone?.[r.name] ?? (ex ? `left out by the config: ${ex.why}` : listed ? `listed on bk.com as "${nameOf(listed)}" but not sold for pickup at the sampled store` : "not on bk.com's menu today");
    cross.pdfOnly.push({ name: r.name, calories: r.values.calories.value, why }); continue;
  }
  const pdf = r.values.calories.value;
  let site = t.variant.nutrition.calories, without = null;
  // "w/o Syrup", "w/o dressing": the PDF counts the item without a part the site's total includes by default.
  const wo = /w\/o (\w+)/i.exec(r.name)?.[1];
  const part = wo && t.variant.edits?.groups.find(g => g.defaultCount > 0 && new RegExp(`\\b${wo}\\b`, "i").test(g.name));
  if (part) { without = { part: part.name, calories: part.base.calories }; site = round2(site - part.base.calories); }
  const row = { pdf: r.name, site: `${t.item.name}${t.item.variants.length > 1 ? ` (${t.variant.label})` : ""}`, pdfCalories: pdf, siteCalories: site, gap: known(site) ? round2(site - pdf) : null,
    pdfProtein: r.values.protein?.value ?? null, siteProtein: t.variant.nutrition.protein, ...(without ? { siteTotal: t.variant.nutrition.calories, siteWithout: without } : {}) };
  const res = compareCalories(pdf, site);
  if (res === "missing") cross.notCompared.push(`${r.name} (site has no calories)`);
  else cross[res].push({ ...row, kept: "ordering site", why: res === "conflict" ? "the PDF is dated November 2022 and bk.com no longer links it; the store menu is BK's live number and agrees with bk.com/nutrition" : res === "close" ? "within 10% and 50 cal: the live ordering site outranks the PDF" : undefined });
}
// Numbers that look wrong on the site itself (a zero-sugar drink with a full drink's calories).
const suspect = [];
for (const it of items) for (const v of it.variants) if (/\b(zero|diet)\b/i.test(v.itemName) && v.nutrition.calories > 20) suspect.push({ item: it.name, variant: v.label, calories: v.nutrition.calories, siblings: it.variants.filter(x => x !== v).map(x => `${x.label} ${x.nutrition.calories ?? "–"}`).join(", ") });

// ---- 5. App format (ImportedRestaurant).
const order = categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const nutritionSource = (extra) => ({ method: "published", url: storeEv.url, linkedFrom: SITE, retrievedAt: storeEv.retrievedAt, provider: "Burger King store app menu (bk.com)", ...extra });
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: cfg.app.storeUrl, ...extra }, nutrition, image } });
const idOf = new Map(), usedIds = new Set();
for (const item of [...items, ...hiddenItems]) {
  let id = `${cfg.id}-${slug(item.name)}`;
  if (item.hidden) id += `-${slug(item.entry.id).slice(-8)}`;
  while (usedIds.has(id)) id += "-x";
  usedIds.add(id); idOf.set(item, id);
}
const vidOf = (item, v) => item.variants.length > 1 ? `${idOf.get(item)}-${slug(v.label)}` : null;
const menuItems = [], ingredientRecords = [], ingredientIds = new Set(), entries = [], gaps = [], editRules = {};
const expected = new Map(); // ingredient id -> the Light/Extra deltas the source gives, for the built-in check
let editItems = 0, lightSent = 0, extraSent = 0;
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
function ingredientRecord(itemId, g, tab, label) {
  const id = `${itemId}--${slug(g.name)}-${g.id.toLowerCase().replace(/[^a-z0-9]+/g, "-")}${g.defaultCount === 0 ? "-add-on" : ""}`;
  if (ingredientIds.has(id)) return id;
  const byCount = {}, base = g.base ?? scale(g.unit, 0);
  if (g.defaultCount !== 0) byCount[0] = D(scale(base, -1));
  for (const c of [0.5, 1, 2]) if (g.portions[c] && c !== g.defaultCount) byCount[c] = D(minus(g.portions[c], base));
  if (byCount[0.5]) lightSent++; if (byCount[2]) extraSent++;
  const max = byCount[2] ? 2 : 1;
  ingredientRecords.push({ id, name: label, categories: [tab], nutrition: D(g.unit), maxQuantity: max, defaultOrder: ingredientRecords.length, nutritionDeltaByCount: byCount,
    source: { trial: { level: "L2", calories: `BK store menu modifier ${g.id}: Regular ${g.unit.calories} cal`,
      ...(byCount[0.5] ? { light: g.notes.light ?? `BK Light ${g.portions[0.5].calories} cal` } : {}),
      ...(byCount[2] ? { extra: `BK Extra (${g.notes.extraMultiplier}x) ${g.portions[2].calories} cal` } : {}) } } });
  expected.set(id, { light: byCount[0.5] ? round2(g.portions[0.5].calories - base.calories) : null, extra: byCount[2] ? round2(g.portions[2].calories - base.calories) : null });
  ingredientIds.add(id);
  entries.push({ id, kind: "ingredient", keys: [`${itemId}/ingredient:${g.id}`] });
  return id;
}
function selectionRecord(itemId, s, o) {
  const id = `${itemId}--${slug(s.name)}-${slug(o.name)}`;
  if (ingredientIds.has(id)) return id;
  ingredientRecords.push({ id, name: o.name, categories: [s.name], nutrition: D(o.n), maxQuantity: 1, defaultOrder: ingredientRecords.length, nutritionDeltaByCount: { 1: D(o.n) },
    source: { trial: { level: "L2", calories: `BK store menu modifier ${o.id.split("$").slice(1).join("$")}: ${o.n.calories} cal` } } });
  ingredientIds.add(id); entries.push({ id, kind: "ingredient", keys: [`${itemId}/ingredient:${o.id.split("$").slice(1).join("$")}`] });
  return id;
}
function customizationFor(itemId, edits) {
  const tabs = [], defaults = [];
  const labelOf = (g, all) => all.filter(x => x.name === g.name).length > 1 ? `${g.name} (${g.id})` : g.name;
  const included = edits.groups.filter(g => g.defaultCount > 0), addons = edits.groups.filter(g => g.defaultCount === 0 && (g.portions[1] || g.portions[2]));
  const toppings = included.map(g => { const id = ingredientRecord(itemId, g, "Toppings", labelOf(g, included)); defaults.push(id); return id; });
  if (toppings.length) { tabs.push({ name: "Toppings", id: `${cfg.id}-edits-toppings`, ingredients: toppings, allowNone: true }); editRules[`${cfg.id}-edits-toppings`] = { maxQuantity: 30, allowNone: true }; }
  for (const s of edits.selections) {
    if (!s.options.length) continue;
    const ruleId = `${cfg.id}-edits-${slug(s.name)}-1`;
    const ids = s.options.map(o => { const id = selectionRecord(itemId, s, o); if (o.picked) defaults.push(id); return id; });
    tabs.push({ name: s.name, id: ruleId, ingredients: ids, allowNone: true }); editRules[ruleId] = { maxQuantity: 1, allowNone: true };
  }
  // An add-on BK offers as Light / Regular / Extra keeps all three (Tef, 2026-12-04, as for Wendy's).
  const extras = addons.map(g => ingredientRecord(itemId, g, "Add-ons", included.some(i => i.name === g.name) ? `${g.name} (add-on)` : labelOf(g, addons)));
  if (extras.length) { tabs.push({ name: "Add-ons", id: `${cfg.id}-edits-add-ons`, ingredients: extras, allowNone: true }); editRules[`${cfg.id}-edits-add-ons`] = { maxQuantity: 30, allowNone: true }; }
  return tabs.length ? { customization: { ingredientCategories: tabs }, defaults } : null;
}
const estimatedSource = (ns, v) => ({ ...ns, method: v.method, panel: v.from, matchedBy: v.method === "maker-label" ? "maker's published label" : "approved nutrition override" });
const optionRef = (item, variants) => ({ itemId: idOf.get(item), ...(item.variants.length > 1 ? { allowedVariantIds: variants.map(v => vidOf(item, v)) } : {}) });
const resultItems = [];
for (const item of [...items, ...hiddenItems]) {
  const itemId = idOf.get(item);
  const first = item.defaultVariant && item.variants.includes(item.defaultVariant) ? item.defaultVariant : item.variants[0];
  const category = item.hidden ? (/kid|jr/i.test(item.name) ? "Kids' Meals" : "Bundles") : item.category;
  const position = order.indexOf(category);
  const ns = nutritionSource({ panel: `BK entry ${first.entry.id}`, matchedBy: "store menu entry id" });
  const record = { id: itemId, name: item.name, image: "/logo.svg", category, categories: [category], servingType: "single",
    navigationCategories: [{ label: category, order: position < 0 ? order.length : position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.nutrition), defaultOrder: menuItems.length, source: source([item.key], item.hidden ? { trialKind: "bundle-only version" } : {}, ns) };
  if (item.hidden) record.sourceOnly = true;
  if (item.variants.length === 1 && first.estimated) Object.assign(record, { nutritionEstimated: true, estimateNote: first.estimated, source: source([item.key], item.hidden ? { trialKind: "bundle-only version" } : {}, estimatedSource(ns, first)) });
  entries.push({ id: itemId, kind: "item", keys: [`src:${item.key}`, `name:${norm(category)}/${norm(item.name)}`] });
  if (item.variants.length > 1) {
    record.variants = item.variants.map(v => {
      const vid = vidOf(item, v);
      entries.push({ id: vid, kind: "variant", keys: [`${itemId}/variant-source:${v.entry.id}`, `${itemId}/variant:${norm(v.label)}`] });
      return { id: vid, label: v.label, image: "/logo.svg", categories: [category], nutrition: panel(v.nutrition),
        ...(v.estimated ? { nutritionEstimated: true, estimateNote: v.estimated } : {}),
        source: source([v.entry.id], {}, v.estimated ? estimatedSource(ns, v) : { ...ns, panel: `BK entry ${v.entry.id}` }) };
    });
    record.defaultVariantId = vidOf(item, first);
  }
  if (cfg.app.ingredientEdits && !item.hidden) {
    const per = item.variants.map(v => ({ v, c: v.edits ? customizationFor(itemId + (item.variants.length > 1 ? `-${slug(v.label)}` : ""), v.edits) : null }));
    if (per.some(x => x.c)) {
      editItems++;
      if (item.variants.length > 1) {
        record.customizationByVariantId = {}; record.ingredientsByVariantId = {};
        for (const { v, c } of per) { const vid = vidOf(item, v); record.customizationByVariantId[vid] = c?.customization ?? { ingredientCategories: [] }; record.ingredientsByVariantId[vid] = c?.defaults ?? []; }
      }
      const c0 = per.find(x => x.v === first).c;
      if (c0) { record.customization = c0.customization; if (c0.defaults.length) record.ingredients = c0.defaults; }
    }
  }
  const combo = comboOf.get(item);
  if (combo) {
    const drinks = [...combo.drinks], sides = [...combo.sides];
    const defDrink = drinks.find(([it]) => norm(it.name) === norm(cfg.combos.defaultDrink))?.[0] ?? combo.defaultDrink?.item ?? drinks[0]?.[0];
    record.comboConfig = { entreeItemId: itemId,
      sideGroup: { required: true, minSelections: 1, maxSelections: 1, options: sides.map(([it, vs]) => optionRef(it, vs)) },
      drinkGroup: { required: true, minSelections: 1, maxSelections: 1, options: drinks.map(([it, vs]) => optionRef(it, vs)) },
      ...(combo.defaultSide ? { defaultSideId: idOf.get(combo.defaultSide.item) } : {}), ...(defDrink ? { defaultDrinkId: idOf.get(defDrink) } : {}) };
  }
  menuItems.push(record);
  resultItems.push({ name: item.name, category, hidden: Boolean(item.hidden), combo: combo?.name,
    variants: item.variants.map(v => ({ label: item.variants.length > 1 ? v.label : undefined, entryId: v.entry.id, completeness: completeness(v.nutrition), missing: missingOf(v.nutrition), from: v.from,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.nutrition[k])).map(k => [k, { value: v.nutrition[k], level: "L2", method: "published", source: v.from }])),
      edits: v.edits ? { ingredients: v.edits.groups.map(g => `${g.name}${g.defaultCount ? "" : " (add-on)"}: ${Object.keys(g.portions).sort().map(c => ({ 0.5: "Light", 1: "Regular", 2: "Extra" })[c]).join("/")}`),
        selections: v.edits.selections.map(s => `${s.name}: ${s.options.map(o => o.name + (o.picked ? " (default)" : "")).join(", ")}`) } : undefined })) });
}
const bundleTotals = [];
for (const b of bundles) {
  const itemId = `${cfg.id}-${slug(b.name)}`, position = order.indexOf(b.category);
  const slots = b.slots.map((s, i) => {
    const options = s.options.map(o => { const vids = o.variants.map(v => vidOf(o.item, v));
      if (s.def && o.item === s.def.item && vids.length > 1) { const d = vidOf(o.item, s.def.variant); vids.sort((x, y) => (y === d) - (x === d)); }
      return { itemId: idOf.get(o.item), ...(o.item.variants.length > 1 ? (vids.length > 1 ? { variantIds: vids } : { variantId: vids[0] }) : {}) }; });
    if (s.addon) return { id: `s${i + 1}`, label: s.label, kind: "addon", options };
    const single = options.length === 1 && !options[0].variantIds;
    return single ? { id: `s${i + 1}`, label: s.label, kind: "fixed", quantity: 1, options } : { id: `s${i + 1}`, label: s.label, kind: "choice", options, defaultItemIds: [idOf.get(s.def.item)] };
  });
  bundleTotals.push({ name: b.name, calories: b.total.calories, picks: b.slots.filter(s => s.def).map(s => `${s.def.item.name}${s.def.item.variants.length > 1 ? ` ${s.def.variant.label}` : ""} ${s.def.variant.nutrition.calories}`) });
  menuItems.push({ id: itemId, name: b.name, image: "/logo.svg", category: b.category, categories: [b.category], servingType: "single", portionScope: "individual",
    navigationCategories: [{ label: b.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(b.total), defaultOrder: menuItems.length, bundle: { slots },
    source: source([b.key], { trialKind: "bundle" }, { method: "calculated", url: storeEv.url, linkedFrom: SITE, retrievedAt: storeEv.retrievedAt, panel: "sum of default contents", matchedBy: "bundle slots" }) });
  entries.push({ id: itemId, kind: "item", keys: [`src:${b.key}`, `name:${norm(b.category)}/${norm(b.name)}`] });
  resultItems.push({ name: b.name, category: b.category, bundle: true, sizes: b.sizes, total: { calories: b.total.calories, level: "L2", method: "calculated: sum of default picks" },
    slots: b.slots.map(s => ({ label: s.label, options: s.options.map(o => o.item.name + (o.variants.length > 1 ? ` (${o.variants.map(v => v.label).join("/")})` : "")), default: s.def ? s.def.item.name : "none (add-on, starts empty)" })) });
}

// ---- 6. Built-in checks every run.
const builtIn = [...bundleTotalErrors(menuItems), ...portionErrors(ingredientRecords, g => expected.get(g.id) ?? null)];

// ---- 7. Known gaps for the app.
for (const x of cfg.excludeItems ?? []) for (const g of x.gaps) gaps.push({ name: x.name, reasons: [g.reason], level: g.level });
for (const name of makerLabelUsed) gaps.push({ name, reasons: [`Estimated: ${cfg.makerLabel[name].why}`], level: 1 });
for (const name of nutritionOverrideUsed) gaps.push({ name, reasons: [`Estimated: ${cfg.nutritionOverrideNote}`], level: 1 });
for (const l of leftOut) gaps.push({ name: l.name, reasons: [l.all ? "no calories on the store menu or bk.com/nutrition: not shown" : `no calories for ${l.labels.join(", ")} on the store menu or bk.com/nutrition: those sizes left out`], level: 1 });
if (lightSent) gaps.push({ name: `Ingredient edits: Light portions (${lightSent} options)`, reasons: [`BK's own Light value (half of Regular in ${portion.light.published} of ${portion.light.published + portion.light.calculated.length + portion.light.held.length}). The app labels the half portion "Easy"`], level: 3 });
for (const x of portion.light.calculated) gaps.push({ name: x.split(":")[0], reasons: [`Light calculated as half of Regular: ${x.slice(x.indexOf(":") + 2)}`], level: 3 });
for (const x of [...portion.light.held, ...portion.extra.held]) gaps.push({ name: x.split(":")[0], reasons: [`portion held for review: ${x.slice(x.indexOf(":") + 2)}`], level: 3 });
gaps.push({ name: "Extra portions", reasons: [cfg.portionNote], level: 3 });
gaps.push({ name: "Combo sizes", reasons: [cfg.combos.sizeNote], level: 2 });
for (const n of bundleNotes) gaps.push({ name: n.split(" – ")[0], reasons: [n.slice(n.indexOf(" – ") + 3)], level: 2 });
for (const u of [...new Set(unsupported)]) gaps.push({ name: u.split(":")[0], reasons: [u.slice(u.indexOf(":") + 2)], level: 3 });
for (const m of [...new Set(excludedOptions)]) { const name = m.slice(m.indexOf(":") + 2); gaps.push({ name: m.split(":")[0], reasons: [`option left out by the config rule for ${excludeRuleFor(name).name}: ${name}`], level: 2 }); }
for (const m of [...new Set(comboMisses)]) gaps.push({ name: m.split(":")[0], reasons: [`option left out: ${m.slice(m.indexOf(":") + 2)}`], level: 2 });
for (const s of suspect) gaps.push({ name: s.item, reasons: [`${s.variant}: ${s.calories} cal on a zero-calorie drink (${s.siblings || "the other sizes have no calories on the site"}). BK's number, kept; held for review`], level: 2 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `${cfg.name} online ordering menu (bk.com, one store) and bk.com/nutrition. Trial import, not published.`,
    lastUpdated: storeEv.retrievedAt, description: "Trial import: nutrition, sizes, ingredient edits, combos and bundles. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "store_menu", label: cfg.app.storeLabel, locationUrl: cfg.app.storeUrl, menuUrl: storeEv.url },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 8. Result + review.
const shown = resultItems.filter(i => !i.hidden && !i.bundle);
const variantRows = shown.flatMap(i => i.variants);
const score = scoreOf(variantRows);
const pdfCompared = cross.match.length + cross.close.length + cross.conflict.length;
const notAvailable = [
  { what: "Current nutrition PDF", searched: ["bk.com/nutrition (redirects to the Nutrition Explorer)", "bk.com/allergens (allergen PDF only)", "BK's file host next to the allergen PDF", "web search"], found: "only the November 2022 PDF, not linked from bk.com", level: "L1", recheck: "every 3 months" },
  { what: "National menu", searched: ["bk.com/menu"], found: `bk.com shows a menu only after a store is picked; sampled store ${storeEv.storeId} (${storeEv.store?.physicalAddress?.city ?? "?"}, ${storeEv.store?.physicalAddress?.stateProvinceShort ?? "?"})`, level: "L2", recheck: "with a second store" },
  ...(otherStores.length ? [{ what: "Not sold at the sampled store but sold at another sampled store (included)", searched: otherStores.map(st => `store ${st.storeId} (${st.search})`), found: fromElsewhere.size ? [...fromElsewhere].map(([n, at]) => `${n} (${at.join(", ")})`).join(", ") : "none", level: "L2", recheck: "next capture" }] : []),
  { what: "Delivery-only and unavailable entries", searched: ["store menu availability flags", ...otherStores.map(st => `store ${st.storeId}`)], found: `${unsold.length} entries not sold for pickup at the sampled store: ${[...new Set(unsold)].join(", ")}`, level: "L2", recheck: "next capture" },
  { what: "Ice", searched: ["drink modifiers"], found: "ignored by engine rule", level: "—", recheck: "never" },
];
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: storeEv.retrievedAt, sampledStore: { id: storeEv.storeId, ...storeEv.store },
  sources: [
    { id: "bk-store-menu", level: "L2", what: "bk.com store app menu: sections, pickers, sizes, items, combos, modifiers, nutrition", url: storeEv.url },
    { id: "bk-nutrition-explorer", level: "L2", what: "bk.com/nutrition: explicit zeros and unrounded values for the same item ids", url: explorerEv.url },
    { id: "bk-pdf-2022", level: "L1", what: pdfEv.title, url: pdfEv.url },
  ],
  score: { ...score, items: shown.length, variants: variantRows.length, hiddenBundleVersions: hiddenItems.length, bundles: bundles.length, combos: comboOf.size, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems },
  checks: { pdfVsSite: { compared: pdfCompared, match: cross.match.length, close: cross.close.length, conflict: cross.conflict.length, pdfOnly: cross.pdfOnly.length, notCompared: cross.notCompared.length },
    comboVsBk: { agree: comboChecks.filter(c => c.result === "match").length, total: comboChecks.length, differ: comboChecks.filter(c => c.result !== "match") },
    bundleVsBk: { agree: bundleChecks.filter(c => c.result === "match").length, total: bundleChecks.length, differ: bundleChecks.filter(c => c.result !== "match") },
    light: { published: portion.light.published, calculated: portion.light.calculated, held: portion.light.held }, extra: { published: portion.extra.published, held: portion.extra.held },
    includedOver, explorer: { zerosFilled: fillNotes.zeros, unroundedTaken: fillNotes.unrounded, differ: fillNotes.differ }, builtIn, appErrors: errors },
  crossCheck: cross, suspect, notAvailable, skipped, unsupported: [...new Set(unsupported)], prepOnlyGroups: [...prepOnly], noCalories: [...noCalories], iceIgnored, bundleTotals, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const dash = (v) => known(v) ? v : "–";
const siteText = (c) => c.siteWithout ? `${c.siteCalories} (site total ${c.siteTotal} minus its default ${c.siteWithout.part} ${c.siteWithout.calories})` : c.siteCalories;
const pct = (a, b) => `${Math.round(Math.abs(a - b) / Math.max(a, b) * 100)}%`;
const md = [
  `# Burger King trial import`, "",
  `Evidence retrieved ${storeEv.retrievedAt}. Menu and nutrition from bk.com's app menu for store ${storeEv.storeId} (${storeEv.store?.name ?? ""}), pickup; bk.com/nutrition fills explicit zeros. Cross-checked against BK's US nutrition PDF (November 2022).`, "",
  `## Score`, "",
  `- ${shown.length} menu items (${variantRows.length} sizes/versions): ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  `- ${comboOf.size} items with "Make it a combo"; ${bundles.length} bundles; ${hiddenItems.length} bundle-only versions (hidden records).`,
  `- Ingredient edits on ${editItems} items, ${ingredientRecords.length} ingredient records, ${lightSent} Light portions, ${extraSent} Extra portions.`, "",
  `## Checks`, "",
  `- PDF vs ordering site: ${pdfCompared} items compared: ${cross.match.length} match, ${cross.close.length} differ within 10% and 50 cal (site kept), ${cross.conflict.length} conflicts (below). ${cross.pdfOnly.length} PDF rows are not on today's menu; ${cross.notCompared.length} not compared.`,
  `- Combo total = entree + BK's default side and drink: ${comboChecks.filter(c => c.result === "match").length} of ${comboChecks.length}.${comboChecks.some(c => c.result !== "match") ? " Differ: " + comboChecks.filter(c => c.result !== "match").map(c => `${c.name} BK ${c.bk} vs ${c.sum}`).join("; ") : ""}`,
  `- Bundle total = BK's own meal calories: ${bundleChecks.filter(c => c.result === "match").length} of ${bundleChecks.length}.${bundleChecks.some(c => c.result !== "match") ? " Differ: " + bundleChecks.filter(c => c.result !== "match").map(c => `${c.name} BK ${dash(c.bk)} vs ${dash(c.sum)}`).join("; ") : ""}`,
  `- Light = half of Regular (BK's own Light): ${portion.light.published} as published, ${portion.light.calculated.length} calculated, ${portion.light.held.length} held.`,
  `- Extra >= Regular (BK's own Extra, 1.5x or 2x): ${portion.extra.published} as published, ${portion.extra.held.length} held.`,
  `- Easy/Extra in the app = BK's numbers: ${builtIn.some(b => /Light|Extra/.test(b)) ? "FAIL" : "all " + ingredientRecords.filter(g => g.nutritionDeltaByCount[0.5] || g.nutritionDeltaByCount[2]).length}.`,
  `- Bundle card total = picker total: ${builtIn.some(b => b.includes("picker")) ? "FAIL" : "all " + bundles.length}.`,
  `- Default ingredients fit inside the item's total: ${includedOver.length ? includedOver.length + " do not: " + includedOver.join("; ") : "all"}.`,
  `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Conflicts (over 10% or 50 cal)`, "",
  ...(cross.conflict.length ? cross.conflict.map(c => `- **${c.site}**: ordering site ${siteText(c)} vs PDF "${c.pdf}" ${c.pdfCalories} (${c.gap > 0 ? "+" : ""}${c.gap}, ${pct(c.siteCalories, c.pdfCalories)}). Kept: ordering site, because ${c.why}.`) : ["None."]), "",
  `## Suspect numbers on the site`, "",
  ...(suspect.length ? suspect.map(s => `- **${s.item} (${s.variant})**: ${s.calories} cal on a zero-calorie drink; ${s.siblings ? "other sizes " + s.siblings : "the other sizes have no calories on the site"}. Kept as published; for Tef to decide.`) : ["None."]), "",
  `## Smaller differences (site kept)`, "",
  ...cross.close.map(c => `- ${c.site}: site ${siteText(c)}, PDF ${c.pdfCalories}`), "",
  `## Matches`, "",
  cross.match.map(c => `${c.site} ${siteText(c)}`).join("; ") + ".", "",
  `## PDF rows not on today's menu`, "",
  ...cross.pdfOnly.map(p => `- ${p.name} (${p.calories} cal): ${p.why}`), "",
  `## Not compared`, "", cross.notCompared.join("; ") + ".", "",
  `## Bundles (default picks)`, "",
  ...bundleTotals.map(b => `- **${b.name}**: ${dash(b.calories)} cal = ${b.picks.join(" + ")}`), "",
  `## Known gaps`, "",
  ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  `## Not available`, "",
  ...notAvailable.map(x => `- **${x.what}**: searched ${x.searched.join(", ")}; found ${x.found}. ${x.level}, recheck ${x.recheck}.`), "",
  `## Skipped`, "", ...skipped.map(s => `- ${s.name}: ${s.why}`), `- Preparation-only modifier groups (no nutrition): ${[...prepOnly].join(", ")}.`, `- Ice: ${iceIgnored} drink modifiers ignored.`, "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${shown.length} (${variantRows.length} variants; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); hidden ${hiddenItems.length}; bundles ${bundles.length}; combos on ${comboOf.size} items`);
console.log(`pdf: compared ${pdfCompared}, match ${cross.match.length}, close ${cross.close.length}, conflict ${cross.conflict.length}, pdf-only ${cross.pdfOnly.length}; combo ${comboChecks.filter(c => c.result === "match").length}/${comboChecks.length}; bundle ${bundleChecks.filter(c => c.result === "match").length}/${bundleChecks.length}`);
console.log(`light ${portion.light.published}/${portion.light.calculated.length}/${portion.light.held.length}; extra ${portion.extra.published}/${portion.extra.held.length}; edits on ${editItems} items, ${ingredientRecords.length} records; unsupported ${new Set(unsupported).size}; no calories ${noCalories.size}; ice ${iceIgnored}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
