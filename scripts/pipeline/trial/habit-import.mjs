// The Habit Burger Grill reader for the trial import engine. Usage: node scripts/pipeline/trial/habit-import.mjs [--stage]
// Reads staging/habit/import.config.json + saved evidence (capture-habit.mjs). Writes staging/habit/trial/.
// With --stage it adds Habit to the dev-only staged preview. Publishes nothing.
//
// Sources:
//   L1 table      habitburger.com/nutritional-information/: Habit's own table, "current as of June 2026". Full panels for every
//                 finished item (burgers, sandwiches, salads with dressing, sides, kids, shakes, drinks) and for each optional
//                 part (patty, cheese slice, bacon, avocado, proteins, dressings, sauces).
//   menu page     habitburger.com/menu/: what Habit sells and the calories it prints there. Cross-check only (config.sourceRule).
//
// Shape: every item is its printed panel. Burgers and sandwiches take Habit's optional parts as add-ons that start off;
// salads take the salad toppings, proteins and dressings. Nothing is removable: Habit publishes no tomato, pickle, onion
// or lettuce numbers, so a removal could not be priced.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, sumPanels, bundleTotalErrors, portionErrors, scoreOf, blank, cellNumber } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/habit");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const tableEv = read("nutrition"), menuEv = read("menuPage");
const SITE = cfg.app.storeUrl;

// ---- 0. Evidence lookups. Rows are named "<section>/<name>". '<1' counts as 0 (cellNumber); '<2' and anything unprinted stay null.
const rowKey = (r) => `${r.section}/${r.name}`;
const rows = new Map(tableEv.rows.map(r => [rowKey(r), r]));
const used = new Set();
const fromTable = (k) => {
  const r = rows.get(k);
  if (!r) throw new Error(`nutrition table has no row "${k}"`);
  used.add(k);
  return Object.fromEntries(NUTRIENTS.map(x => [x, cellNumber(r.values[x])]));
};
const menuItems0 = menuEv.sections.flatMap(s => s.items.map(i => ({ ...i, section: s.title })));
const menuOf = (name) => menuItems0.find(i => norm(i.name) === norm(name));
const choiceOf = (name) => menuItems0.flatMap(i => i.choices ?? []).find(c => norm(c.name) === norm(name));
const parseCal = (s) => { const m = /^(\d[\d,]*)(?:\s*-\s*(\d[\d,]*))?\s*Cal/i.exec(String(s ?? "").trim()); return m ? { low: Number(m[1].replace(/,/g, "")), high: Number((m[2] ?? m[1]).replace(/,/g, "")) } : null; };

// ---- 1. Items.
const items = [], menuChecks = [], caloriesOnly = [], calculated = [];
for (const c of cfg.items) {
  const item = { name: c.name, category: c.category, cfg: c };
  const version = (lbl, src) => {
    if (Array.isArray(src)) {
      const n = sumPanels(src.map(fromTable));
      calculated.push({ name: `${c.name} (${lbl})`, parts: src.map(k => `${rows.get(k).name} ${rows.get(k).values.calories.value}`), sum: n.calories });
      return { label: lbl, n, from: `calculated: sum of table rows ${src.map(k => `"${rows.get(k).name}"`).join(" + ")}`, row: src.join(" + ") };
    }
    return { label: lbl, n: fromTable(src), from: `table row "${rows.get(src).name}"`, row: src };
  };
  if (c.versions) item.variants = c.versions.map(([lbl, src]) => version(lbl, src));
  else if (c.row) item.variants = [version(c.name, c.row)];
  else if (c.caloriesOnly) {
    // Habit prints this item's calories on its menu page but not in its nutrition table: calories only.
    const n = blank(); n.calories = parseCal(menuOf(c.caloriesOnly)?.calories)?.low ?? null;
    if (!known(n.calories)) throw new Error(`${c.name}: no calories on the menu page`);
    item.variants = [{ label: c.name, n, from: "habitburger.com menu page (calories only)" }];
    caloriesOnly.push({ name: c.name, calories: n.calories, note: c.note });
  }
  // Fountain drinks: the table's serving is 8 fl oz (config.fountainServing).
  if (c.fountain) item.variants = item.variants.map(v => ({ ...v, label: cfg.fountainServing.label }));
  // Engine rule: a zero-calorie drink has zero macros.
  if (c.drink) for (const v of item.variants) if (v.n.calories === 0) for (const k of NUTRIENTS) if (!known(v.n[k]) && k !== "sodium") v.n[k] = 0;
  item.defaultVariant = item.variants[0];
  // Cross-check against habitburger.com/menu (the with/without-cheese choice when the page shows one).
  const checks = c.menuChoices ? c.menuChoices.map((m, i) => [m, parseCal(choiceOf(m)?.calories), item.variants[i]])
    : Array.isArray(c.menu) ? c.menu.map((m, i) => [m, parseCal(menuOf(m)?.calories), item.variants[i]])
    : c.menuChoice ? [[c.menuChoice, parseCal(choiceOf(c.menuChoice)?.calories), item.variants[0]]]
    : c.menu && !c.caloriesOnly ? (item.variants.length > 1 && parseCal(menuOf(c.menu)?.calories)?.high !== parseCal(menuOf(c.menu)?.calories)?.low
      ? [[`${c.menu} (low)`, { low: parseCal(menuOf(c.menu)?.calories).low }, item.variants.reduce((a, v) => v.n.calories < a.n.calories ? v : a)],
         [`${c.menu} (high)`, { low: parseCal(menuOf(c.menu)?.calories).high }, item.variants.reduce((a, v) => v.n.calories > a.n.calories ? v : a)]]
      : [[c.menu, parseCal(menuOf(c.menu)?.calories), item.variants[0]]]) : [];
  for (const [m, printed, v] of checks) {
    if (!printed) throw new Error(`${c.name}: menu page has no calories for "${m}"`);
    menuChecks.push({ item: c.name + (item.variants.length > 1 ? ` (${v.label})` : ""), menu: m, printed: printed.low, ours: label.calories(v.n.calories), result: compareCalories(printed.low, label.calories(v.n.calories)) });
  }
  items.push(item);
}
// Add-on lists checked once each.
const addOnSets = Object.fromEntries(Object.entries(cfg.addOns).map(([k, list]) => [k, list.map(([lbl, src]) => ({ label: lbl, n: fromTable(src), row: src }))]));

// ---- 2. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE, ...extra }, nutrition, image } });
const nsOf = (v) => {
  const menu = /menu page/.test(v.from);
  return { method: /calculated/.test(v.from) ? "calculated" : "published", url: menu ? SITE : tableEv.url, linkedFrom: menu ? SITE : tableEv.linkedFrom,
    retrievedAt: menu ? menuEv.retrievedAt : tableEv.retrievedAt, provider: v.from, panel: v.row ? `table row "${v.row}"` : v.from, matchedBy: "config name map" };
};
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
const menuRecords = [], ingredientRecords = [], entries = [], editRules = {}, resultItems = [];
let editItems = 0;
const tabRule = (tabId) => { editRules[tabId] = { maxQuantity: 30, allowNone: true }; return tabId; };
for (const it of items) {
  const itemId = `${cfg.id}-${slug(it.name)}`, first = it.defaultVariant, position = order.indexOf(it.category);
  const record = { id: itemId, name: it.name, image: "/logo.svg", category: it.category, categories: [it.category], servingType: "single",
    navigationCategories: [{ label: it.category, order: position, itemOrder: menuRecords.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuRecords.length, source: source([it.name], {}, nsOf(first)) };
  entries.push({ id: itemId, kind: "item", keys: [`src:${slug(it.name)}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  if (it.variants.length > 1 || it.cfg.fountain) {
    record.variants = it.variants.map(v => { const vid = `${itemId}-${slug(v.label)}`; entries.push({ id: vid, kind: "variant", keys: [`${itemId}/variant:${norm(v.label)}`] });
      return { id: vid, label: v.label, image: "/logo.svg", categories: [it.category], nutrition: panel(v.n), source: source([`${it.name} ${v.label}`], {}, nsOf(v)) }; });
    record.defaultVariantId = `${itemId}-${slug(first.label)}`;
  }
  const tabs = [];
  if (it.cfg.addOns) {
    const ids = addOnSets[it.cfg.addOns].map(p => {
      const id = `${itemId}--${slug(p.label)}-add-on`;
      ingredientRecords.push({ id, name: p.label, categories: ["Add-ons"], nutrition: D(p.n), maxQuantity: 1, defaultOrder: ingredientRecords.length,
        nutritionDeltaByCount: { 1: D(p.n) }, source: { trial: { level: "L1", calories: `table row "${p.row}": ${p.n.calories} cal` } } });
      entries.push({ id, kind: "ingredient", keys: [`${itemId}/ingredient:${slug(p.label)}:add-on`] });
      return id;
    });
    tabs.push({ name: "Add-ons", id: tabRule(`${cfg.id}-edits-add-ons`), ingredients: ids, allowNone: true });
  }
  if (cfg.app.ingredientEdits && tabs.length) { editItems++; record.customization = { ingredientCategories: tabs }; record.ingredients = []; }
  menuRecords.push(record);
  resultItems.push({ name: it.name, category: it.category,
    variants: it.variants.map(v => ({ label: it.variants.length > 1 || it.cfg.fountain ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from, row: v.row,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: /menu page/.test(v.from) ? "L2" : "L1", method: /calculated/.test(v.from) ? "calculated" : "published", source: v.from }])) })),
    edits: tabs.length ? Object.fromEntries(tabs.map(t => [t.name, t.ingredients.map(id => ingredientRecords.find(g => g.id === id).name)])) : undefined });
}

// ---- 3. Built-in checks every run.
const builtIn = [...bundleTotalErrors(menuRecords), ...portionErrors(ingredientRecords, () => null)];
if (menuRecords.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");
// The table is internally consistent where it repeats itself: double = single + one Beef Patty, with Cheese = + one American slice.
const cal = (k) => rows.get(k).values.calories.value;
const consistency = [
  ["Double Charburger = Charburger + Beef Patty", cal("Charburgers/Double Charburger"), cal("Charburgers/Charburger") + cal("Optional Items/Beef Patty")],
  ["Charburger with Cheese = Charburger + American Cheese", cal("Charburgers/Charburger with Cheese"), cal("Charburgers/Charburger") + cal("Optional Items/American Cheese (1 slice)")],
  ["Double Char with Cheese = Double Charburger + 2 American Cheese", cal("Charburgers/Double Char with Cheese"), cal("Charburgers/Double Charburger") + 2 * cal("Optional Items/American Cheese (1 slice)")],
  ["Crispy Chicken Bites 10 pc = 2 × 5 pc", cal("Sides/Crispy Chicken Bites (10pc)"), 2 * cal("Sides/Crispy Chicken Bites (5pc)")],
].map(([what, printed, sum]) => ({ what, printed, sum, result: compareCalories(printed, sum) }));
for (const c of consistency) if (c.result === "conflict") builtIn.push(`table not consistent: ${c.what} (${c.printed} vs ${c.sum})`);

// ---- 4. Table rows not used, known gaps.
const tableOnly = tableEv.rows.filter(r => !used.has(rowKey(r))).map(r => ({ row: rowKey(r), name: r.name, calories: r.values.calories?.value ?? null, why: cfg.notUsed[rowKey(r)] ?? null }));
const unexplained = tableOnly.filter(p => !p.why);
if (unexplained.length) builtIn.push(`table rows neither used nor explained: ${unexplained.map(p => p.row).join(", ")}`);
const conflicts = menuChecks.filter(m => m.result === "conflict");
const gaps = [];
for (const p of caloriesOnly) gaps.push({ name: p.name, reasons: [`calories only (${p.calories}), from habitburger.com/menu: ${p.note ?? "not in the nutrition table"}`], level: 2 });
for (const it of resultItems) for (const v of it.variants) if (!["full", "calories-only"].includes(v.completeness) || (v.completeness === "full" && v.missing.length))
  gaps.push({ name: it.name + (v.label ? ` (${v.label})` : ""), reasons: [`${v.missing.join(", ")} blank: the table prints '<2' or nothing`], level: 1 });
gaps.push({ name: "Menu page calories", reasons: [`${conflicts.length} items print a different number on habitburger.com/menu than in the June 2026 table; the table is shown (${cfg.sourceRule.split(". ")[0]}).`], level: 1 });
gaps.push({ name: "Fountain drink sizes", reasons: [cfg.fountainServing.why], level: 2 });
gaps.push({ name: "Removing ingredients, Light/Extra", reasons: ["Habit publishes no lettuce, tomato, pickle, onion or bun-by-item numbers, and one serving per add-on: nothing is removable, no Light or Extra"], level: 3 });
for (const l of cfg.leftOut) gaps.push({ name: l.split(":")[0], reasons: [l.split(": ").slice(1).join(": ") || "left out"], level: 3 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `${cfg.name} nutrition table on habitburger.com (current as of ${tableEv.currentAsOf}); menu from habitburger.com/menu. Trial import, not published.`,
    lastUpdated: tableEv.retrievedAt, description: "Trial import: Charburgers, sandwiches, salads, sides, kids, shakes and drinks from Habit's own nutrition table, with Habit's optional add-ons. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuRecords, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "brand_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: SITE },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 5. Result + review.
const variantRows = resultItems.flatMap(i => i.variants);
const score = scoreOf(variantRows);
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: { table: tableEv.retrievedAt, menuPage: menuEv.retrievedAt },
  sources: [{ id: "habit-table-2026-06", level: "L1", what: `habitburger.com nutrition table (${tableEv.footer})`, url: tableEv.url }, { id: "habit-menu-page", level: "cross-check", what: "habitburger.com/menu", url: menuEv.url }],
  score: { ...score, items: resultItems.length, sizes: variantRows.length, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems },
  checks: { menuPage: menuChecks, consistency, calculated, builtIn, appErrors: errors }, caloriesOnly, tableOnly, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const dash = (v) => known(v) ? v : "–";
const off = menuChecks.filter(b => b.result !== "match");
const md = [
  `# The Habit Burger Grill trial import`, "",
  `Nutrition from Habit's own table at habitburger.com/nutritional-information/ ("${tableEv.footer}"), read ${tableEv.retrievedAt.slice(0, 10)}. Menu and printed calories from habitburger.com/menu.`, "",
  `## Score`, "",
  `- ${resultItems.length} menu items (${variantRows.length} versions): ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  `- Add-ons on ${editItems} items (${ingredientRecords.length} ingredient records): ${cfg.addOns.burger.length} on every burger and sandwich, ${cfg.addOns.salad.length} on every salad. All start off.`, "",
  `## Checks`, "",
  `- Table vs habitburger.com/menu: ${menuChecks.length - off.length} of ${menuChecks.length} match within label rounding. ${conflicts.length} conflict, ${off.length - conflicts.length} close. The table is shown (source rule below).`,
  ...off.map(b => `  - ${b.item}: menu page ${b.printed}, table ${b.ours} — ${b.result}`),
  `- Table consistency: ${consistency.map(c => `${c.what}: ${c.printed} vs ${c.sum} (${c.result})`).join("; ")}.`,
  `- No ice options: ${builtIn.some(b => /ice/.test(b)) ? "FAIL" : "none emitted"}. Every table row used or explained: ${unexplained.length ? "NO" : "yes"}.`,
  `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Decisions`, "",
  `- Source rule: ${cfg.sourceRule}`,
  `- Fountain drinks: ${cfg.fountainServing.why}`,
  ...cfg.items.filter(c => c.note).map(c => `- ${c.name}: ${c.note}`),
  `- '<1' in the table counts as 0. Tropical Tea prints 0 cal with '<2' g carbs: the engine's zero-calorie drink rule makes it 0.`, "",
  `## Calculated (sum of table rows)`, "",
  ...(calculated.length ? calculated.map(r => `- ${r.name}: ${r.parts.join(" + ")} = ${r.sum}`) : ["None."]), "",
  `## Calories only`, "",
  ...(caloriesOnly.length ? caloriesOnly.map(p => `- ${p.name}: ${dash(p.calories)} cal from habitburger.com/menu`) : ["None."]), "",
  `## Left out`, "",
  ...tableOnly.map(p => `- ${p.name} (${p.row.split("/")[0]}, ${dash(p.calories)} cal): ${p.why}`),
  ...cfg.leftOut.map(l => `- ${l}`), "",
  `## Known gaps`, "",
  ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  `## Ingredient names (for food icons)`, "", [...new Set(ingredientRecords.map(g => g.name))].sort().join(", ") + ".", "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${resultItems.length} (${variantRows.length} versions; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); add-ons on ${editItems}, ${ingredientRecords.length} records`);
console.log(`menu page: ${menuChecks.length - off.length}/${menuChecks.length} match; ${conflicts.length} conflict: ${conflicts.map(b => `${b.item} ${b.printed}/${b.ours}`).join("; ")}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
