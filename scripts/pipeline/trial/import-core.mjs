// Engine-wide rules shared by every restaurant reader. Restaurant facts live in each restaurant's
// import.config.json; anything here applies to all of them.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { applyBrand } from "./brand.mjs";

// Every nutrient is tracked on its own. A missing number is null, never 0.
export const NUTRIENTS = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"];
export const CORE = ["calories", "protein", "carbs", "totalFat"];
export const known = (v) => typeof v === "number" && Number.isFinite(v);
// A printed cell as a number. "<1" (lessThan 1 or less) counts as 0: the label says it rounds to nothing. Anything else unprinted stays null.
export const cellNumber = (c) => known(c?.value) ? c.value : (known(c?.lessThan) && c.lessThan <= 1 ? 0 : null);
export const completeness = (n) => !n || !known(n.calories) ? "none" : CORE.every(k => known(n[k])) ? "full"
  : CORE.some(k => k !== "calories" && known(n[k])) ? "partial" : "calories-only";
export const missingOf = (n) => NUTRIENTS.filter(k => !known(n?.[k]));
export const blank = () => Object.fromEntries(NUTRIENTS.map(k => [k, null]));
export const round2 = (v) => Math.round(v * 100) / 100;

export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[®™©]/g, "").toLowerCase()
  .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
export const slug = (s) => norm(s).replace(/ /g, "-");

// US label rounding (21 CFR 101.9). Exact values are kept through every sum and rounded once, at the end.
export const label = {
  calories: (c) => (c < 5 ? 0 : c <= 50 ? Math.round(c / 5) * 5 : Math.round(c / 10) * 10),
  fat: (g) => (g < 0.5 ? 0 : g < 5 ? Math.round(g * 2) / 2 : Math.round(g)),
  gram: (g) => (g < 0.5 ? 0 : Math.round(g)),
  sodium: (mg) => (mg < 5 ? 0 : mg <= 140 ? Math.round(mg / 5) * 5 : Math.round(mg / 10) * 10),
  cholesterol: (mg) => (mg < 2 ? 0 : Math.round(mg / 5) * 5),
};
export const roundLabelCalories = label.calories;
// The step a label-rounded calorie number can be off by.
export const calorieStep = (c) => (Math.abs(c) <= 50 ? 5 : 10);

// Engine-wide rule (Tef, 2026-12-03): anything about ice is ignored. No restaurant publishes its effect and it is never shown.
export const ICE = /\bice\b/i;

// Conflict rule from the spec: two sources disagree when they differ by more than 10% or more than 50 cal.
export const isConflict = (a, b) => Math.abs(a - b) > 50 || Math.abs(a - b) > 0.1 * Math.max(Math.abs(a), Math.abs(b));

export const panel = (n) => Object.fromEntries(NUTRIENTS.filter(k => known(n?.[k])).map(k => [k, n[k]]));

// The same structural rules the app's checkRuntimeMenu applies. Returns a list of errors.
export function validateApp(restaurant, { categoryOrder, showPartial }) {
  const { items: menuItems, ingredients: ingredientRecords = [], addonGroups = {}, customizationRules } = restaurant.menu;
  const errors = [];
  const dupes = (what, ids) => ids.forEach((v, i) => ids.indexOf(v) !== i && errors.push(`${what} id "${v}" is used more than once`));
  const okFinite = (p) => Object.entries(p).every(([k, v]) => k === "placeholder" || (Number.isFinite(v) && v >= 0));
  const okPanel = (p) => CORE.every(k => Number.isFinite(p[k])) && okFinite(p);
  const okPartial = (p) => Number.isFinite(p.calories) && okFinite(p);
  const byId = new Map(menuItems.map(i => [i.id, i]));
  const hasVariant = (itemId, variantId) => byId.get(itemId)?.variants?.some(v => v.id === variantId);
  dupes("item", menuItems.map(i => i.id));
  for (const i of menuItems) {
    if (!(showPartial ? okPartial : okPanel)(i.nutrition)) errors.push(`${i.id}: bad nutrition`);
    if (!categoryOrder.includes(i.category)) errors.push(`${i.id}: category "${i.category}" is not in app.categoryOrder`);
    dupes(`${i.id} variant`, (i.variants ?? []).map(v => v.id));
    for (const v of i.variants ?? []) if (!(showPartial ? okPartial : okPanel)(v.nutrition)) errors.push(`${v.id}: bad nutrition`);
    if (i.defaultVariantId && !i.variants?.some(v => v.id === i.defaultVariantId)) errors.push(`${i.id}: default variant missing`);
    for (const config of [i.comboConfig, ...Object.values(i.comboConfigByVariantId ?? {})].filter(Boolean)) {
      for (const b of config.bundleOptions ?? []) for (const c of [{ itemId: b.mealItemId }, ...b.components]) {
        if (!byId.has(c.itemId)) errors.push(`${i.id}: combo points at missing item ${c.itemId}`);
        if (c.variantId && !hasVariant(c.itemId, c.variantId)) errors.push(`${i.id}: combo points at missing variant ${c.variantId}`);
      }
      for (const [name, group] of [["side", config.sideGroup], ["drink", config.drinkGroup]]) for (const o of group?.options ?? []) {
        if (!byId.has(o.itemId)) errors.push(`${i.id}: combo ${name} ${o.itemId} missing`);
        for (const vid of [o.fixedVariantId, ...(o.allowedVariantIds ?? [])].filter(Boolean))
          if (!hasVariant(o.itemId, vid)) errors.push(`${i.id}: combo ${name} variant ${vid} missing`);
      }
      if (config.defaultSideId && !config.sideGroup?.options.some(o => o.itemId === config.defaultSideId)) errors.push(`${i.id}: default combo side missing`);
      if (config.defaultDrinkId && !config.drinkGroup?.options.some(o => o.itemId === config.defaultDrinkId)) errors.push(`${i.id}: default combo drink missing`);
    }
    for (const slot of i.bundle?.slots ?? []) {
      for (const o of slot.options) {
        if (!byId.has(o.itemId)) errors.push(`${i.id} ${slot.id}: option ${o.itemId} missing`);
        else if (o.variantId && !hasVariant(o.itemId, o.variantId)) errors.push(`${i.id} ${slot.id}: variant ${o.variantId} missing`);
        else if (o.variantIds?.some(id => !hasVariant(o.itemId, id))) errors.push(`${i.id} ${slot.id}: a listed version is missing`);
      }
      if (slot.kind === "fixed" && slot.options.length !== 1) errors.push(`${i.id} ${slot.id}: a fixed slot needs exactly one option`);
      if (slot.kind === "addon" && slot.defaultItemIds?.length) errors.push(`${i.id} ${slot.id}: an add-on slot starts empty, so it has no default`);
      // A default is an option's item id, or "itemId::variantId" for one listed version (the app's optionKey).
      for (const d of slot.defaultItemIds ?? []) { const [itemId, variantId] = d.split("::");
        if (!slot.options.some(o => o.itemId === itemId && (!variantId || o.variantIds?.includes(variantId)))) errors.push(`${i.id} ${slot.id}: default ${d} is not an option`); }
    }
  }
  dupes("ingredient", ingredientRecords.map(i => i.id));
  const ingredientIds = new Set(ingredientRecords.map(i => i.id));
  const rules = customizationRules?.ingredientCategories ?? {};
  for (const i of menuItems) {
    const customs = [i.customization, ...Object.values(i.customizationByVariantId ?? {})].filter(Boolean);
    const refs = [...(i.ingredients ?? []), ...Object.values(i.ingredientsByVariantId ?? {}).flat(), ...(i.informationalIngredients ?? []).map(x => x.id),
      ...customs.flatMap(c => c.ingredientCategories.flatMap(t => t.ingredients))];
    // An entry may carry a whole count ("id:2" = two portions), which the app reads.
    for (const ref of refs) { const id = String(ref).replace(/:\d+$/, ""); if (!ingredientIds.has(id)) errors.push(`${i.id}: ingredient ${id} missing`); }
    for (const t of customs.flatMap(c => c.ingredientCategories)) if (t.id && !rules[t.id]) errors.push(`${i.id}: tab ${t.id} has no rule`);
  }
  // A part offered only in pick-one swap tabs (allowNone false, e.g. Starbucks milk) holds its difference from the
  // default pick, so it may be negative. Every other part is a portion and can't be.
  const swapOnly = new Set(), portion = new Set();
  for (const i of menuItems) for (const c of [i.customization, ...Object.values(i.customizationByVariantId ?? {})].filter(Boolean))
    for (const t of c.ingredientCategories) for (const id of t.ingredients) ((t.allowNone === false || rules[t.id]?.allowNone === false) ? swapOnly : portion).add(id);
  for (const g of ingredientRecords) {
    const floor = swapOnly.has(g.id) && !portion.has(g.id) ? -Infinity : 0;
    if (!Number.isFinite(g.nutrition.calories) || Object.values(g.nutrition).some(v => !Number.isFinite(v) || v < floor)) errors.push(`${g.id}: bad ingredient nutrition`);
    for (const [count, d] of Object.entries(g.nutritionDeltaByCount ?? {})) if (Object.values(d).some(v => !Number.isFinite(v))) errors.push(`${g.id}: bad delta at ${count}`);
  }
  for (const [ref, g] of Object.entries(addonGroups)) for (const a of g.itemIds) if (!byId.has(a)) errors.push(`add-on group ${ref}: ${a} missing`);
  return errors;
}

// Adds the restaurant to the dev-only staged preview catalog. Never the published one.
// Built-in check: stops unless the restaurant has its logo and cover color (see brand.mjs).
export function stage(restaurant) {
  restaurant = applyBrand(restaurant);
  const path = resolve("tests/fixtures/first-launch/staged-preview.json");
  const previous = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).restaurants.filter(r => r.entry.id !== restaurant.entry.id) : [];
  writeFileSync(path, JSON.stringify({ version: 1, restaurants: [...previous, restaurant] }, null, 2) + "\n");
  return [...previous, restaurant].map(r => r.entry.id);
}

// ---- Shared by every reader (moved here so each restaurant does not repeat them).

// Two published numbers for the same thing: "match" (equal, or within label rounding of each other), "close" (differ
// but not a conflict: the higher-ranked source is kept silently) or "conflict" (over 10% or over 50 cal: listed for review).
export function compareCalories(a, b) {
  if (!known(a) || !known(b)) return "missing";
  if (a === b || Math.abs(a - b) <= calorieStep(Math.max(a, b))) return "match";
  return isConflict(a, b) ? "conflict" : "close";
}

// Portion rule for ingredient edits (Tef): Light/Easy is about half of Regular, Extra is at least Regular.
// Returns how to use the restaurant's Light number: "published" (half, within 2% or 1 cal), "calculated" (exactly 0 or
// exactly double: data-entry error, use half of Regular, see docs/rules/easy-portion-correction.md) or "held" (anything
// else: not shown, listed for review). Extra: "published" when >= Regular, else "held".
export function lightRule(regularCal, lightCal) {
  if (!known(regularCal) || !known(lightCal)) return "missing";
  if (Math.abs(lightCal - regularCal / 2) <= Math.max(1, 0.02 * regularCal)) return "published";
  if (regularCal > 0 && (lightCal === 0 || Math.abs(lightCal / regularCal - 2) < 0.02)) return "calculated";
  return "held";
}
export const extraRule = (regularCal, extraCal) => !known(regularCal) || !known(extraCal) ? "missing" : extraCal >= regularCal ? "published" : "held";
// A panel scaled by k (null stays null), and the difference of two panels (null when either is null).
export const scale = (n, k) => Object.fromEntries(NUTRIENTS.map(x => [x, known(n?.[x]) ? round2(n[x] * k) : null]));
export const minus = (a, b) => Object.fromEntries(NUTRIENTS.map(x => [x, known(a?.[x]) && known(b?.[x]) ? round2(a[x] - b[x]) : null]));
// Sum of panels: a nutrient is known only when every part has it.
export const sumPanels = (parts) => Object.fromEntries(NUTRIENTS.map(k => [k, parts.every(p => known(p?.[k])) ? round2(parts.reduce((a, p) => a + p[k], 0)) : null]));

// Built-in check, every run: a bundle's card total equals the picker's total for its default picks.
export function bundleTotalErrors(menuItems) {
  const byId = new Map(menuItems.map(i => [i.id, i])), errors = [];
  for (const r of menuItems.filter(i => i.bundle)) {
    let sum = 0;
    for (const s of r.bundle.slots) {
      if (s.kind === "addon") continue; // starts empty: nothing in the card total
      const pick = s.kind === "fixed" ? s.options[0] : s.options.find(o => o.itemId === s.defaultItemIds[0]);
      const target = byId.get(pick.itemId);
      const vid = pick.variantId ?? pick.variantIds?.[0];
      sum += (vid ? target.variants.find(v => v.id === vid).nutrition : target.nutrition).calories * (s.quantity ?? 1);
    }
    if (round2(sum) !== r.nutrition.calories) errors.push(`${r.name}: card ${r.nutrition.calories} vs picker ${sum}`);
  }
  return errors;
}

// Built-in check, every run: each ingredient record's Light/Extra deltas are the ones the reader derived from the source
// (expect(record) returns { light, extra } calorie deltas, or null to skip), and Extra never takes calories away.
export function portionErrors(ingredientRecords, expect) {
  const errors = [];
  for (const g of ingredientRecords) {
    const d = g.nutritionDeltaByCount, want = expect(g);
    if (!want) continue;
    if (known(want.light) && Math.abs((d[0.5]?.calories ?? NaN) - want.light) > 0.011) errors.push(`${g.id}: Light ${d[0.5]?.calories} is not the source's ${want.light}`);
    if (known(want.extra) && Math.abs((d[2]?.calories ?? NaN) - want.extra) > 0.011) errors.push(`${g.id}: Extra ${d[2]?.calories} is not the source's ${want.extra}`);
    if (d[2] && d[1] === undefined && d[2].calories < 0) errors.push(`${g.id}: Extra below regular`);
  }
  return errors;
}

// Completeness tally for the review's score line.
export const scoreOf = (rows) => Object.fromEntries(["full", "partial", "calories-only", "none"].map(t => [t, rows.filter(v => v.completeness === t).length]));
