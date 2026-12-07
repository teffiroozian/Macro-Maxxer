// Five Guys reader for the trial import engine. Usage: node scripts/pipeline/trial/fiveguys-import.mjs [--stage]
// Reads staging/fiveguys/import.config.json + saved evidence (capture-fiveguys.mjs). Writes staging/fiveguys/trial/.
// With --stage it adds Five Guys to the dev-only staged preview. Publishes nothing.
//
// Sources:
//   L1 PDF         "Nutrition & Allergen Information - USA", 9-1-2026, linked from fiveguys.com/nutritional-allergy-information/.
//                  Five Guys publishes every part on its own (bun, patty, cheese slice, bacon, each topping, fries by size,
//                  shake base, whipped cream, each mix-in) and no made-to-order item: an item is the sum of its parts.
//   brand menu     fiveguys.com/menu/<section>/: what Five Guys sells, each item's description and printed calories. A
//                  cross-check for the sums, and the only number for items whose build the PDF and the page don't give.
//
// Shape: every burger, dog and sandwich is its base parts (each removable: no bun = the Burger Bowl) plus the 15 free
// toppings as add-ons that start off. The milkshake is the vanilla base and whipped cream plus 11 free mix-ins.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { NUTRIENTS, known, completeness, missingOf, round2, norm, slug, label, ICE, panel, validateApp, stage,
  compareCalories, scale, sumPanels, bundleTotalErrors, portionErrors, scoreOf, blank } from "./import-core.mjs";

const dir = resolve("data/restaurants/staging/fiveguys");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (k) => JSON.parse(readFileSync(resolve(dir, cfg.evidence[k]), "utf8"));
const pdfEv = read("pdf"), brandEv = read("brandMenu");
const SITE = cfg.app.storeUrl;
const key = (s) => norm(String(s).replace(/['’]/g, ""));

// ---- 0. Evidence lookups. A '<1' cell is not a number: null (unknown), like any missing number.
const pdfRows = new Map(pdfEv.rows.map(r => [r.id, r]));
const pdfUsed = new Set();
const fromPdf = (id) => {
  const r = pdfRows.get(id);
  if (!r) throw new Error(`PDF has no row "${id}"`);
  pdfUsed.add(id);
  return Object.fromEntries(NUTRIENTS.map(k => [k, known(r.values[k]?.value) ? r.values[k].value : null]));
};
const brandItems = brandEv.sections.flatMap(s => s.items.map(i => ({ ...i, section: s.name })));
const brandOf = (name) => brandItems.find(i => key(i.name) === key(name));
const parseCal = (s) => { const m = /^(\d+)(?:\s*-\s*(\d+))?\s*Cal/.exec(String(s ?? "").trim()); return m ? { low: Number(m[1]), high: Number(m[2] ?? m[1]) } : null; };

// ---- 1. Parts. Supplier pairs: the configured row, checked to be the higher-calorie one (config.supplierRule).
const supplierNotes = [];
const parts = {};
for (const [id, p] of Object.entries(cfg.parts)) {
  const n = fromPdf(p.pdf);
  if (p.alt) {
    const alt = fromPdf(p.alt);
    pdfUsed.delete(p.alt);
    if (alt.calories > n.calories) throw new Error(`${id}: ${p.alt} has more calories than ${p.pdf}; the supplier rule picks the higher`);
    supplierNotes.push(`${p.label}: ${pdfRows.get(p.pdf).name} (${n.calories} cal) over ${pdfRows.get(p.alt).name} (${alt.calories} cal)`);
  }
  parts[id] = { id, label: p.label, n, from: `PDF "${pdfRows.get(p.pdf).name}"` };
}

// ---- 2. Items.
const items = [], brandChecks = [], pendings = [], calculatedRecipes = [];
for (const c of cfg.items) {
  const item = { name: c.name, category: c.category, cfg: c, drink: Boolean(c.drink) };
  if (c.sizes) {
    item.variants = c.sizes.map(([lbl, row]) => ({ label: lbl, n: fromPdf(row), from: `PDF "${pdfRows.get(row).name}"`, pdfRow: pdfRows.get(row).name }));
    const range = parseCal(brandOf(c.brandRange)?.calories);
    if (range) brandChecks.push({ brand: `${c.brandRange} (range)`, printed: `${range.low}-${range.high}`, ours: `${round2(item.variants[0].n.calories)}-${round2(item.variants.at(-1).n.calories)}`,
      result: `${compareCalories(range.low, item.variants[0].n.calories)} / ${compareCalories(range.high, item.variants.at(-1).n.calories)}` });
  } else if (c.pdf) {
    item.variants = [{ label: c.name, n: fromPdf(c.pdf), from: `PDF "${pdfRows.get(c.pdf).name}"`, pdfRow: pdfRows.get(c.pdf).name }];
  } else if (c.parts) {
    item.parts = c.parts.map(([pid, q, lbl]) => ({ ...parts[pid], label: lbl ?? parts[pid].label, quantity: q, unit: scale(parts[pid].n, q) }));
    const n = sumPanels(item.parts.map(p => p.unit));
    item.variants = [{ label: c.name, n, from: `calculated: sum of PDF parts (${item.parts.map(p => `${p.quantity} x ${p.from.slice(5)}`).join(" + ")})` }];
  } else if (c.pending) {
    // Five Guys prints this item's calories but publishes neither its build nor the amounts in it: calories only.
    const b = parseCal(brandOf(c.brand)?.calories);
    const n = blank(); n.calories = b?.low ?? null;
    item.variants = [{ label: c.name, n, from: "fiveguys.com menu page (calories only)" }];
    pendings.push({ name: c.name, calories: n.calories });
  }
  if (c.brand && !c.pending) {
    const b = parseCal(brandOf(c.brand)?.calories), ours = item.variants[0].n.calories;
    const result = b ? compareCalories(b.low, label.calories(ours)) : "missing";
    if (b) brandChecks.push({ brand: c.brand, printed: b.low, ours: round2(ours), shown: label.calories(ours), result });
    // A recipe Five Guys does not spell out is kept only when it lands on Five Guys' own printed number (config.calculatedRecipeRule).
    if (c.calculatedRecipe) {
      if (!["match", "close"].includes(result)) throw new Error(`${c.name}: calculated recipe ${ours} vs fiveguys.com ${b?.low} (${result}): not kept`);
      item.variants[0].from = `calculated recipe: ${item.variants[0].from.replace(/^calculated: /, "")}`;
      calculatedRecipes.push({ name: c.name, sum: round2(ours), shown: label.calories(ours), printed: b.low, result, why: c.recipeFrom });
    }
  }
  // Engine rule: a zero-calorie drink has zero macros.
  if (item.drink) for (const v of item.variants) if (v.n.calories === 0) for (const k of NUTRIENTS) if (!known(v.n[k]) && k !== "sodium") v.n[k] = 0;
  item.defaultVariant = item.variants.find(v => v.label === "Regular") ?? item.variants[0];
  items.push(item);
}
// Mix-ins and toppings checked against fiveguys.com's printed numbers.
for (const t of cfg.toppings) { const p = parts[t]; const b = parseCal(brandOf(t === "a1" ? "A1 Sauce" : t === "bbq" ? "Bar-B-Que Sauce" : t === "mayo" ? "Mayo" : p.label)?.calories);
  if (b) brandChecks.push({ brand: `Topping: ${p.label}`, printed: b.low, ours: p.n.calories, shown: label.calories(p.n.calories), result: compareCalories(b.low, label.calories(p.n.calories)) }); }

// ---- 3. App format (ImportedRestaurant).
const order = cfg.app.categoryOrder;
const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images are collected separately" };
const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand, menu: { itemIds: ids, role: "standalone_product", scope: SITE, ...extra }, nutrition, image } });
const nsOf = (v) => ({ method: /calculated/.test(v.from) ? "calculated" : "published", url: /menu page/.test(v.from) ? SITE : pdfEv.url, linkedFrom: /menu page/.test(v.from) ? SITE : pdfEv.linkedFrom,
  retrievedAt: /menu page/.test(v.from) ? brandEv.retrievedAt : pdfEv.retrievedAt, provider: v.from, panel: v.pdfRow ? `PDF row "${v.pdfRow}"` : v.from, matchedBy: "config name map" });
const D = (n) => Object.fromEntries(NUTRIENTS.filter(x => known(n?.[x])).map(x => [x, n[x]]));
const menuItems = [], ingredientRecords = [], entries = [], editRules = {}, resultItems = [];
let editItems = 0;
function ingredient(itemId, tab, p, isDefault) {
  const id = `${itemId}--${slug(p.label)}${isDefault ? "" : "-add-on"}`;
  ingredientRecords.push({ id, name: p.label, categories: [tab], nutrition: D(p.unit), maxQuantity: 1, defaultOrder: ingredientRecords.length,
    nutritionDeltaByCount: isDefault ? { 0: D(scale(p.unit, -1)) } : { 1: D(p.unit) },
    source: { trial: { level: "L1", calories: `${p.quantity && p.quantity !== 1 ? `${p.quantity} x ` : ""}${p.from}: ${round2(p.unit.calories)} cal` } } });
  entries.push({ id, kind: "ingredient", keys: [`${itemId}/ingredient:${slug(p.label)}${isDefault ? "" : ":add-on"}`] });
  return id;
}
const tabRule = (tabId) => { editRules[tabId] = { maxQuantity: 30, allowNone: true }; return tabId; };
for (const it of items) {
  const itemId = `${cfg.id}-${slug(it.name)}`, first = it.defaultVariant, position = order.indexOf(it.category);
  const record = { id: itemId, name: it.name, image: "/logo.svg", category: it.category, categories: [it.category], servingType: "single",
    navigationCategories: [{ label: it.category, order: position, itemOrder: menuItems.length, sourceUrl: SITE, orderEvidence: "source_sequence" }],
    nutrition: panel(first.n), defaultOrder: menuItems.length, source: source([it.name], {}, nsOf(first)) };
  entries.push({ id: itemId, kind: "item", keys: [`src:${slug(it.name)}`, `name:${norm(it.category)}/${norm(it.name)}`] });
  if (it.variants.length > 1) {
    record.variants = it.variants.map(v => { const vid = `${itemId}-${slug(v.label)}`; entries.push({ id: vid, kind: "variant", keys: [`${itemId}/variant:${norm(v.label)}`] });
      return { id: vid, label: v.label, image: "/logo.svg", categories: [it.category], nutrition: panel(v.n), source: source([`${it.name} ${v.label}`], {}, nsOf(v)) }; });
    record.defaultVariantId = `${itemId}-${slug(first.label)}`;
  }
  const tabs = [], defaults = [];
  if (it.parts) {
    const ids = it.parts.map(p => { const id = ingredient(itemId, "Ingredients", p, true); defaults.push(id); return id; });
    tabs.push({ name: "Ingredients", id: tabRule(`${cfg.id}-edits-ingredients`), ingredients: ids, allowNone: true });
  }
  if (it.cfg.toppings) {
    const have = new Set((it.parts ?? []).map(p => p.id));
    const ids = cfg.toppings.filter(t => !have.has(t)).map(t => ingredient(itemId, "Toppings", { ...parts[t], unit: parts[t].n }, false));
    tabs.push({ name: "Toppings", id: tabRule(`${cfg.id}-edits-toppings`), ingredients: ids, allowNone: true });
  }
  if (it.cfg.mixIns) {
    const ids = cfg.mixIns.map(m => { const n = fromPdf(m.pdf); return ingredient(itemId, "Mix-ins", { label: m.label, unit: n, from: `PDF "${pdfRows.get(m.pdf).name}" (mix-ins)` }, false); });
    tabs.push({ name: "Mix-ins", id: tabRule(`${cfg.id}-edits-mix-ins`), ingredients: ids, allowNone: true });
  }
  if (cfg.app.ingredientEdits && tabs.length) { editItems++; record.customization = { ingredientCategories: tabs }; record.ingredients = defaults; }
  menuItems.push(record);
  resultItems.push({ name: it.name, category: it.category,
    variants: it.variants.map(v => ({ label: it.variants.length > 1 ? v.label : undefined, completeness: completeness(v.n), missing: missingOf(v.n), from: v.from, pdfRow: v.pdfRow,
      numbers: Object.fromEntries(NUTRIENTS.filter(k => known(v.n[k])).map(k => [k, { value: v.n[k], level: "L1", method: /calculated/.test(v.from) ? "calculated" : "published", source: v.from }])) })),
    edits: tabs.length ? Object.fromEntries(tabs.map(t => [t.name, t.ingredients.map(id => ingredientRecords.find(g => g.id === id).name)])) : undefined });
}

// ---- 4. Built-in checks every run.
const builtIn = [...bundleTotalErrors(menuItems), ...portionErrors(ingredientRecords, () => null)];
if (menuItems.some(i => [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n))) || ingredientRecords.some(g => ICE.test(g.name))) builtIn.push("an ice option was emitted");
// The default parts add up to the card (an edit that removes everything leaves zero, never below).
for (const it of items.filter(i => i.parts)) {
  const sum = round2(it.parts.reduce((a, p) => a + p.unit.calories, 0));
  if (sum !== round2(it.defaultVariant.n.calories)) builtIn.push(`${it.name}: parts ${sum} vs card ${it.defaultVariant.n.calories}`);
}

// ---- 5. PDF rows not used, known gaps.
const pdfOnly = pdfEv.rows.filter(r => !pdfUsed.has(r.id) && !Object.values(cfg.parts).some(p => p.alt === r.id)).map(r => ({ id: r.id, name: r.name, section: r.section, calories: r.values.calories?.value ?? null,
  why: cfg.pdf.notUsed[r.id] ?? (/^MINI MILKSHAKES/.test(r.section) ? cfg.pdf.miniShakesNote : null) }));
const unexplained = pdfOnly.filter(p => !p.why);
if (unexplained.length) builtIn.push(`PDF rows neither used nor explained: ${unexplained.map(p => p.id).join(", ")}`);
const gaps = [];
for (const r of calculatedRecipes) gaps.push({ name: r.name, reasons: [`calculated recipe (Five Guys publishes no amounts): ${r.why} Sum ${r.sum} (shown ${r.shown}) vs fiveguys.com ${r.printed}: ${r.result}`], level: 1 });
for (const p of pendings) gaps.push({ name: p.name, reasons: ["calories only, from fiveguys.com's menu page: Five Guys publishes neither the build nor the amounts (the ordering site, which shows the build, sits behind a human check)"], level: 2 });
for (const it of resultItems) for (const v of it.variants) if (v.completeness !== "full" && !pendings.some(p => p.name === it.name)) gaps.push({ name: it.name + (v.label ? ` (${v.label})` : ""), reasons: [`${v.missing.join(", ")} blank: a part prints '<1'`], level: 1 });
gaps.push({ name: "Fountain drinks and bottled sodas", reasons: ["Five Guys publishes no nutrition for them (Coca-Cola Freestyle, Dr Pepper, bottles): left out"], level: 3 });
gaps.push({ name: "Light/Easy and Extra portions", reasons: ["Five Guys publishes one serving per topping: no Light or Extra offered"], level: 3 });

const restaurant = {
  entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
    isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
    nutritionSourceAttribution: `${cfg.name} US Nutrition & Allergen PDF (September 2026), items summed from its parts; menu from fiveguys.com. Trial import, not published.`,
    lastUpdated: pdfEv.retrievedAt, description: "Trial import: burgers, dogs and sandwiches built from Five Guys' published parts, free toppings, fries sizes and shake mix-ins. Isolated staged preview; not published." },
  menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups: {}, customizationRules: { ingredientCategories: editRules }, categoryOrder: order },
  registry: { restaurantId: cfg.id, version: 1, entries },
  reviewSha256: createHash("sha256").update(JSON.stringify(resultItems)).digest("hex"),
  sampledLocation: { kind: "brand_menu", label: cfg.app.storeLabel, locationUrl: SITE, menuUrl: SITE },
  knownGaps: gaps,
};
const errors = [...validateApp(restaurant, cfg.app), ...builtIn];

// ---- 6. Result + review.
const variantRows = resultItems.flatMap(i => i.variants);
const score = scoreOf(variantRows);
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: { pdf: pdfEv.retrievedAt, brandMenu: brandEv.retrievedAt },
  sources: [{ id: "fiveguys-pdf-2026-09", level: "L1", what: `${pdfEv.title} (${pdfEv.footer})`, url: pdfEv.url }, { id: "fiveguys-brand-menu", level: "cross-check", what: "fiveguys.com/menu pages", url: brandEv.url }],
  score: { ...score, items: resultItems.length, sizes: variantRows.length, ingredientRecords: ingredientRecords.length, itemsWithEdits: editItems },
  checks: { brandMenu: brandChecks, suppliers: supplierNotes, builtIn, appErrors: errors }, pending: pendings, pdfOnly, items: resultItems };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");

const dash = (v) => known(v) ? v : "–";
const off = brandChecks.filter(b => b.result !== "match");
const md = [
  `# Five Guys trial import`, "",
  `Nutrition from Five Guys' "${pdfEv.title}" (${pdfEv.footer}), linked from fiveguys.com/nutritional-allergy-information/. Five Guys publishes every part on its own and no finished item, so each burger, dog and sandwich is the sum of its parts. Menu and printed calories from fiveguys.com/menu, read ${brandEv.retrievedAt.slice(0, 10)}.`, "",
  `## Score`, "",
  `- ${resultItems.length} menu items (${variantRows.length} sizes): ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none.`,
  `- Edits on ${editItems} items (${ingredientRecords.length} ingredient records): base parts removable, 15 free toppings on every burger, dog and sandwich, 11 free mix-ins on the shake.`, "",
  `## Checks`, "",
  `- Sums vs fiveguys.com's printed calories: ${brandChecks.length - off.length} of ${brandChecks.length} match within label rounding.${off.length ? " Differ:" : ""}`,
  ...off.map(b => `  - ${b.brand}: page ${b.printed}, ours ${b.ours}${b.shown !== undefined ? ` (shown ${b.shown})` : ""} — ${b.result}`),
  `- Parts add up to each card: ${builtIn.some(b => /parts/.test(b)) ? "FAIL" : "yes"}. No ice options: ${builtIn.some(b => /ice/.test(b)) ? "FAIL" : "none emitted"}. Every PDF row used or explained: ${unexplained.length ? "NO" : "yes"}.`,
  `- App structure: ${errors.length ? errors.length + " errors" : "OK"}.`, "",
  `## Decisions`, "",
  `- Shape: base parts (each removable) plus Toppings that start off; the card is the plain item, as fiveguys.com prints it. ${cfg.bowlNote}`,
  `- Suppliers: ${cfg.supplierRule}`, ...supplierNotes.map(s => `  - ${s}`),
  `- ${cfg.breakfastNote}`,
  `- '<1' in the PDF is not a number: left blank, so a sum with such a part has that nutrient blank.`, "",
  `## Calculated recipes (Five Guys prints the calories, not the amounts)`, "",
  `${cfg.calculatedRecipeRule}`, "",
  ...(calculatedRecipes.length ? calculatedRecipes.map(r => `- **${r.name}**: ${r.sum} (shown ${r.shown}) vs fiveguys.com ${r.printed} — ${r.result}. ${r.why}`) : ["None."]), "",
  `## Calories only (build not published)`, "",
  ...(pendings.length ? pendings.map(p => `- ${p.name}: ${dash(p.calories)} cal from fiveguys.com`) : ["None."]), "",
  `## Left out`, "",
  ...pdfOnly.map(p => `- ${p.name} (${p.section}, ${dash(p.calories)} cal): ${p.why}`),
  `- Fountain drinks and bottled sodas: no Five Guys nutrition. Ice: never shown.`, "",
  `## Known gaps`, "",
  ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  `## Ingredient names (for food icons)`, "", [...new Set(ingredientRecords.map(g => g.name))].sort().join(", ") + ".", "",
];
writeFileSync(resolve(dir, "trial/review.md"), md.join("\n") + "\n");
if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
console.log(`items ${resultItems.length} (${variantRows.length} sizes; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); edits on ${editItems}, ${ingredientRecords.length} records`);
console.log(`brand checks: ${brandChecks.length - off.length}/${brandChecks.length} match; differ: ${off.map(b => `${b.brand} ${b.printed}/${b.ours}`).join("; ")}`);
if (process.argv.includes("--stage")) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
