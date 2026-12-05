// Engine-wide rules shared by every restaurant reader. Restaurant facts live in each restaurant's
// import.config.json; anything here applies to all of them.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// Every nutrient is tracked on its own. A missing number is null, never 0.
export const NUTRIENTS = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"];
export const CORE = ["calories", "protein", "carbs", "totalFat"];
export const known = (v) => typeof v === "number" && Number.isFinite(v);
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
      for (const d of slot.defaultItemIds ?? []) if (!slot.options.some(o => o.itemId === d)) errors.push(`${i.id} ${slot.id}: default ${d} is not an option`);
    }
  }
  dupes("ingredient", ingredientRecords.map(i => i.id));
  const ingredientIds = new Set(ingredientRecords.map(i => i.id));
  const rules = customizationRules?.ingredientCategories ?? {};
  for (const i of menuItems) {
    const customs = [i.customization, ...Object.values(i.customizationByVariantId ?? {})].filter(Boolean);
    const refs = [...(i.ingredients ?? []), ...Object.values(i.ingredientsByVariantId ?? {}).flat(), ...(i.informationalIngredients ?? []).map(x => x.id),
      ...customs.flatMap(c => c.ingredientCategories.flatMap(t => t.ingredients))];
    for (const id of refs) if (!ingredientIds.has(id)) errors.push(`${i.id}: ingredient ${id} missing`);
    for (const t of customs.flatMap(c => c.ingredientCategories)) if (t.id && !rules[t.id]) errors.push(`${i.id}: tab ${t.id} has no rule`);
  }
  for (const g of ingredientRecords) {
    if (!Number.isFinite(g.nutrition.calories) || Object.values(g.nutrition).some(v => !Number.isFinite(v) || v < 0)) errors.push(`${g.id}: bad ingredient nutrition`);
    for (const [count, d] of Object.entries(g.nutritionDeltaByCount ?? {})) if (Object.values(d).some(v => !Number.isFinite(v))) errors.push(`${g.id}: bad delta at ${count}`);
  }
  for (const [ref, g] of Object.entries(addonGroups)) for (const a of g.itemIds) if (!byId.has(a)) errors.push(`add-on group ${ref}: ${a} missing`);
  return errors;
}

// Adds the restaurant to the dev-only staged preview catalog. Never the published one.
export function stage(restaurant) {
  const path = resolve("tests/fixtures/first-launch/staged-preview.json");
  const previous = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).restaurants.filter(r => r.entry.id !== restaurant.entry.id) : [];
  writeFileSync(path, JSON.stringify({ version: 1, restaurants: [...previous, restaurant] }, null, 2) + "\n");
  return [...previous, restaurant].map(r => r.entry.id);
}
