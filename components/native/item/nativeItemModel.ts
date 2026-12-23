import { addonGroupUsesQuantitySelection } from "@/lib/addonGroups";
import type { ResolvedIngredientTab } from "@/lib/itemDetails/ingredientResolution";
import type { MenuItem, ResolvedAddonGroups } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import { halfPortionLabel } from "@/lib/portionLabels";
import { addonImage, partImage } from "@/lib/partPhotos";
import { formatCalorieNumber, roundCalories } from "@/lib/calorieRounding";

export type Macros = { calories: number; protein: number; carbs: number; totalFat: number };
export type MacroKey = keyof Macros;
export const MACRO_KEYS: MacroKey[] = ["calories", "protein", "carbs", "totalFat"];
export const MACRO_LABELS: Record<MacroKey, string> = { calories: "Calories", protein: "Protein", carbs: "Carbs", totalFat: "Fat" };

// A macro the restaurant doesn't list stays NaN so it renders "—", never 0.
const listed = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : NaN);
export const toMacros = (n?: Partial<Nutrition>): Macros => ({
  calories: listed(n?.calories),
  protein: listed(n?.protein),
  carbs: listed(n?.carbs),
  totalFat: listed(n?.totalFat),
});
export const scaleMacros = (m: Macros, k: number): Macros => ({
  calories: m.calories * k, protein: m.protein * k, carbs: m.carbs * k, totalFat: m.totalFat * k,
});
export const subMacros = (a: Macros, b: Macros): Macros => ({
  calories: a.calories - b.calories, protein: a.protein - b.protein, carbs: a.carbs - b.carbs, totalFat: a.totalFat - b.totalFat,
});

const MINUS = "−";
export const formatMacro = (key: MacroKey, value: number) => {
  if (!Number.isFinite(value)) return "—";
  return key === "calories" ? formatCalorieNumber(value) : `${Math.round(value)}g`;
};
// "+820" / "−5g"; blank when the rounded value is 0.
export const formatDelta = (key: MacroKey, value: number) => {
  const rounded = key === "calories" ? roundCalories(value) : Math.round(value);
  if (!rounded) return "";
  const body = Math.abs(rounded).toLocaleString("en-US") + (key === "calories" ? "" : "g");
  return `${rounded > 0 ? "+" : MINUS}${body}`;
};
export const formatPlainCalories = (value: number) => formatCalorieNumber(value);

// Calorie share of protein/carbs/fat (4/4/9 kcal per gram), as whole percents summing to 100.
export function calorieShares(m: Macros) {
  const p = Math.max(0, m.protein || 0) * 4;
  const c = Math.max(0, m.carbs || 0) * 4;
  const f = Math.max(0, m.totalFat || 0) * 9;
  const total = p + c + f;
  if (total === 0) return { protein: 0, carbs: 0, totalFat: 0 };
  const protein = Math.round((p / total) * 100);
  const carbs = Math.round((c / total) * 100);
  return { protein, carbs, totalFat: Math.max(0, 100 - protein - carbs) };
}

export type CustomizeTarget =
  | { type: "ingredient"; id: string; idsInTab: string[] }
  | { type: "sauce"; addon: MenuItem }
  | { type: "addon"; ref: string; addon: MenuItem | null }
  // A component variant shown as a customize choice (Chick-fil-A cheese).
  | { type: "variant"; id: string };
export type CustomizeRow = {
  key: string;
  name: string;
  image?: string;
  macros: Macros;
  // One portion's full label (press and hold a row).
  nutrition?: Partial<Nutrition> | null;
  plus?: boolean;
  // On the item by default: listed under the Included tab.
  included?: boolean;
  control:
    // extra: a protein's Regular/Extra choice, shown under it once it's picked (the extra
    // portion is its own ingredient, counted 0 or 1).
    | { kind: "radio"; selected: boolean; extra?: { id: string; count: number } }
    | { kind: "stepper"; count: number; max: number; min?: number }
    | { kind: "portion"; count: number; options: Array<{ label: string; count: number }> };
  target: CustomizeTarget;
};
export type CustomizeGroup = { id: string; title: string; rows: CustomizeRow[]; changed: boolean };

export type CustomizeState = {
  tabs: ResolvedIngredientTab[];
  ingredientCounts: Record<string, number>;
  baselineCounts: Record<string, number>;
  item: MenuItem;
  addons?: ResolvedAddonGroups;
  selectedAddons: Partial<Record<string, MenuItem>>;
  sauceCounts: Record<string, number>;
  baselineAddonNames: Record<string, string | undefined>;
  baselineSauceCounts: Record<string, number>;
  // Lets sauces and drinks use the restaurant's photos (lib/partPhotos).
  restaurantId?: string;
};

const DEFAULT_SAUCE_MAX = 5;

export function addonSectionTitle(ref: string, label: string) {
  return ref === "dressings" || /dressing/i.test(label) ? "Dressings" : label;
}

type PortionIngredient = { id?: string; defaultCount: number; maxQuantity?: number; minQuantity?: number; nutrition: Partial<Nutrition>; nutritionDeltaByCount?: Record<number, Partial<Nutrition>> };

export const EASY_COUNT = 0.5;
export const hasEasyPortion = (ingredient: PortionIngredient) => Boolean(ingredient.nutritionDeltaByCount?.[EASY_COUNT]);

// None, Easy, Regular, plus Extra whenever the restaurant allows a double (included ingredient or add-on).
// No None when the restaurant won't leave it off (minQuantity).
export function portionOptions(ingredient: PortionIngredient) {
  const options = [{ label: "None", count: 0 }, { label: halfPortionLabel(ingredient.id), count: EASY_COUNT }, { label: "Regular", count: 1 }].filter((o) => o.count > 0 || !ingredient.minQuantity);
  if ((ingredient.maxQuantity ?? 1) >= 2) options.push({ label: "Extra", count: 2 });
  return options;
}

// Amount of an ingredient at a count. Non-whole counts use the restaurant's listed delta only.
export function ingredientAmountMacros(ingredient: PortionIngredient, count: number): Macros {
  const unit = toMacros(ingredient.nutrition);
  if (Number.isInteger(count)) return scaleMacros(unit, count);
  const delta = ingredient.nutritionDeltaByCount?.[count];
  if (!delta) return toMacros(undefined);
  const d = toMacros(delta);
  const base = scaleMacros(unit, ingredient.defaultCount);
  return { calories: base.calories + d.calories, protein: base.protein + d.protein, carbs: base.carbs + d.carbs, totalFat: base.totalFat + d.totalFat };
}

export function buildCustomizeGroups(s: CustomizeState): CustomizeGroup[] {
  const groups: CustomizeGroup[] = [];

  s.tabs.forEach((tab) => {
    // Dedupe within a tab only: an ingredient already in "Included" still shows as the
    // selected choice in its own tab (Buns lists the English Muffin it comes with).
    const seen = new Set<string>();
    const idsInTab = tab.ingredients.map((i) => i.id);
    const rows: CustomizeRow[] = [];
    let changed = false;
    tab.ingredients.forEach((ingredient) => {
      if (ingredient.isReadOnly || seen.has(ingredient.id)) return;
      seen.add(ingredient.id);
      const count = s.ingredientCounts[ingredient.id] ?? ingredient.defaultCount;
      const baseline = s.baselineCounts[ingredient.id] ?? ingredient.defaultCount;
      if (count !== baseline) changed = true;
      const unit = toMacros(ingredient.nutrition);
      const image = partImage(ingredient.label, s.restaurantId);
      if (tab.selectionMode === "single") {
        rows.push({ key: ingredient.id, name: ingredient.label, image, nutrition: ingredient.nutrition, macros: unit, included: ingredient.defaultCount > 0, control: { kind: "radio", selected: count > 0 }, target: { type: "ingredient", id: ingredient.id, idsInTab } });
      } else if (hasEasyPortion(ingredient)) {
        rows.push({ key: ingredient.id, name: ingredient.label, image, nutrition: ingredient.nutrition, macros: ingredientAmountMacros(ingredient, count > 0 ? count : 1), included: ingredient.defaultCount > 0, control: { kind: "portion", count, options: portionOptions(ingredient) }, target: { type: "ingredient", id: ingredient.id, idsInTab } });
      } else {
        rows.push({ key: ingredient.id, name: ingredient.label, image, nutrition: ingredient.nutrition, macros: scaleMacros(unit, Math.max(count, 1)), included: ingredient.defaultCount > 0, control: { kind: "stepper", count, max: ingredient.maxQuantity ?? count, min: ingredient.minQuantity }, target: { type: "ingredient", id: ingredient.id, idsInTab } });
      }
    });
    if (rows.length > 0) groups.push({ id: tab.id, title: tab.sectionTitle ?? tab.label, rows, changed });
  });

  // Variant items can list one add-on group per variant (e.g. two "Individual Sauces"); show each title once.
  const titles = new Set<string>();
  (s.item.addonRefs ?? []).forEach((ref) => {
    const group = s.addons?.[ref];
    if (!group || group.items.length === 0) return;
    const title = addonSectionTitle(ref, group.label);
    if (titles.has(title.toLowerCase())) return;
    titles.add(title.toLowerCase());
    if (addonGroupUsesQuantitySelection(ref)) {
      const max = group.maxPerItem ?? DEFAULT_SAUCE_MAX;
      const total = group.items.reduce((sum, addon) => sum + (s.sauceCounts[addon.name] ?? 0), 0);
      const changed = group.items.some((addon) => (s.sauceCounts[addon.name] ?? 0) !== (s.baselineSauceCounts[addon.name] ?? 0));
      const rows = group.items.map<CustomizeRow>((addon) => {
        const count = s.sauceCounts[addon.name] ?? 0;
        return {
          key: addon.id ?? addon.name,
          name: addon.name,
          image: addonImage(addon, s.restaurantId),
          macros: scaleMacros(toMacros(addon.nutrition), Math.max(count, 1)),
          nutrition: addon.nutrition,
          plus: true,
          // The group-wide cap is enforced by the existing increment handler; reflect it here.
          control: { kind: "stepper", count, max: total >= max ? count : max },
          target: { type: "sauce", addon },
        };
      });
      groups.push({ id: ref, title, rows, changed });
    } else {
      const selectedName = s.selectedAddons[ref]?.name;
      const active = selectedName && selectedName !== "None" ? selectedName : undefined;
      const baseline = s.baselineAddonNames[ref] && s.baselineAddonNames[ref] !== "None" ? s.baselineAddonNames[ref] : undefined;
      const none: CustomizeRow = { key: `${ref}:none`, name: "None", macros: toMacros(undefined), plus: true, control: { kind: "radio", selected: !active }, target: { type: "addon", ref, addon: null } };
      const rows = group.items.map<CustomizeRow>((addon) => ({
        key: addon.id ?? addon.name,
        name: addon.name,
        image: addonImage(addon, s.restaurantId),
        macros: toMacros(addon.nutrition),
        nutrition: addon.nutrition,
        plus: true,
        control: { kind: "radio", selected: active === addon.name },
        target: { type: "addon", ref, addon },
      }));
      groups.push({ id: ref, title, rows: [none, ...rows], changed: active !== baseline });
    }
  });
  return groups;
}

export const changeCount = (groups: CustomizeGroup[]) => groups.filter((g) => g.changed).length;
export const changeLabel = (n: number) => (n === 0 ? "" : n === 1 ? "1 change" : `${n} changes`);

export type MealRow = { key: string; name: string; image?: string; macros: Macros; prefix?: string };
export type MealAdjustments = { added: MealRow[]; removed: MealRow[]; sauces: MealRow[] };

// Item-level changes versus the default configuration, as Meal Details lists them.
export function buildMealAdjustments(s: CustomizeState): MealAdjustments {
  const added: MealRow[] = [];
  const removed: MealRow[] = [];
  const sauces: MealRow[] = [];
  const seen = new Set<string>();
  s.tabs.forEach((tab) => {
    tab.ingredients.forEach((ingredient) => {
      if (ingredient.isReadOnly || seen.has(ingredient.id)) return;
      seen.add(ingredient.id);
      const count = s.ingredientCounts[ingredient.id] ?? ingredient.defaultCount;
      const diff = count - ingredient.defaultCount;
      if (diff === 0) return;
      const image = partImage(ingredient.label, s.restaurantId);
      const unit = toMacros(ingredient.nutrition);
      if (tab.selectionMode === "single") {
        if (count > 0) {
          const previous = tab.ingredients.find((i) => i.defaultCount > 0 && i.id !== ingredient.id);
          added.push({ key: ingredient.id, name: ingredient.label, image, macros: previous ? subMacros(unit, toMacros(previous.nutrition)) : unit });
        }
        return;
      }
      if (!Number.isInteger(count)) {
        const delta = ingredient.nutritionDeltaByCount?.[count];
        const row = { key: ingredient.id, name: ingredient.label, image, macros: toMacros(delta), prefix: count === EASY_COUNT ? `${halfPortionLabel(ingredient.id)} ` : `${count}× ` };
        if (diff > 0) added.push(row);
        else removed.push(row);
        return;
      }
      const row = { key: ingredient.id, name: ingredient.label, image, macros: scaleMacros(unit, diff) };
      if (diff > 0) added.push({ ...row, prefix: diff > 1 ? `${diff}× ` : undefined });
      else removed.push(row);
    });
  });
  (s.item.addonRefs ?? []).forEach((ref) => {
    const group = s.addons?.[ref];
    if (!group) return;
    if (addonGroupUsesQuantitySelection(ref)) {
      group.items.forEach((addon) => {
        const count = s.sauceCounts[addon.name] ?? 0;
        if (count > 0) sauces.push({ key: addon.id ?? addon.name, name: addon.name, image: addonImage(addon, s.restaurantId), macros: scaleMacros(toMacros(addon.nutrition), count), prefix: count > 1 ? `${count}× ` : undefined });
      });
    } else {
      const addon = s.selectedAddons[ref];
      if (addon && addon.name !== "None") added.push({ key: addon.id ?? addon.name, name: addon.name, image: addonImage(addon, s.restaurantId), macros: toMacros(addon.nutrition) });
    }
  });
  return { added, removed, sauces };
}

// Daily values (FDA, 2,000 kcal diet) used for the Nutrition Facts sheet.
export const DAILY_VALUES = { totalFat: 78, satFat: 20, cholesterol: 300, sodium: 2300, carbs: 275, fiber: 28, protein: 50 } as const;
export const percentDV = (value: number | undefined, daily: number) =>
  typeof value === "number" && Number.isFinite(value) ? `${Math.round((value / daily) * 100)}%` : "";

// What's on the item right now, for the Ingredients grid. Status marks how it differs from
// the restaurant default: a swapped-in single choice, an added extra, or a removed default.
export type IngredientTileStatus = "default" | "swapped" | "added" | "removed";
// origin: the ingredient this tile stands in for (a swapped-in bun stands in for the default bun).
// tabId: the Customize tab a tap opens (none for parts nobody can change).
export type IngredientTile = { key: string; name: string; image: string; status: IngredientTileStatus; origin?: string; tabId?: string };

export function buildIngredientTiles(tabs: ResolvedIngredientTab[], counts: Record<string, number>, restaurantId?: string): IngredientTile[] {
  type Ingredient = ResolvedIngredientTab["ingredients"][number];
  const count = (i: Ingredient) => counts[i.id] ?? i.defaultCount;
  // An ingredient can sit in "Included" and in its own choice tab (Buns): judge it by the choice tab.
  const singleTab = new Map<string, ResolvedIngredientTab>();
  tabs.forEach((tab) => { if (tab.selectionMode === "single") tab.ingredients.forEach((i) => { if (!singleTab.has(i.id)) singleTab.set(i.id, tab); }); });
  const firstTab = new Map<string, string>();
  tabs.forEach((tab) => tab.ingredients.forEach((i) => { if (!firstTab.has(i.id)) firstTab.set(i.id, tab.id); }));
  const tiles: IngredientTile[] = [];
  const seen = new Set<string>();
  tabs.forEach((tab) => tab.ingredients.forEach((i) => {
    if (i.isNoneOption || seen.has(i.id)) return;
    seen.add(i.id);
    const on = count(i) > 0;
    const choice = singleTab.get(i.id);
    const tabId = i.isReadOnly ? undefined : choice?.id ?? (i.defaultCount > 0 ? "__included" : firstTab.get(i.id));
    const tile = (status: IngredientTileStatus) => tiles.push({ key: i.id, name: i.label, image: partImage(i.label, restaurantId), status, tabId });
    if (choice) {
      const options = choice.ingredients.filter((o) => !o.isNoneOption);
      const hasDefault = options.some((o) => o.defaultCount > 0);
      if (on) tile(i.defaultCount > 0 ? "default" : hasDefault ? "swapped" : "added");
      else if (i.defaultCount > 0) {
        // The default was swapped out: show its replacement in the default's place.
        const replacement = options.find((o) => count(o) > 0 && !seen.has(o.id));
        if (!replacement) { if (!options.some((o) => count(o) > 0)) tile("removed"); return; }
        seen.add(replacement.id);
        tiles.push({ key: replacement.id, name: replacement.label, image: partImage(replacement.label, restaurantId), status: "swapped", origin: i.id, tabId });
      }
      return;
    }
    if (on) tile(i.defaultCount > 0 ? "default" : "added");
    else if (i.defaultCount > 0) tile("removed");
  }));
  return tiles;
}

// Every ingredient the item is made with, in the item's own order. Ones nobody can change
// (no customize tab holds them) still show, just for information.
export function withFixedIngredients(tiles: IngredientTile[], tabs: ResolvedIngredientTab[], ingredientIds: string[] | undefined, defs: Array<{ id?: string; name?: string }> | undefined, restaurantId?: string): IngredientTile[] {
  const order = ingredientIds ?? [];
  if (order.length === 0) return tiles;
  const inTabs = new Set(tabs.flatMap((tab) => tab.ingredients.map((i) => i.id)));
  const fixed = order.flatMap((id): IngredientTile[] => {
    if (inTabs.has(id)) return [];
    const name = defs?.find((d) => d.id === id)?.name;
    return name ? [{ key: id, name, image: partImage(name, restaurantId), status: "default" }] : [];
  });
  if (fixed.length === 0) return tiles;
  const rank = (t: IngredientTile) => { const at = order.indexOf(t.origin ?? t.key); return at < 0 ? order.length : at; };
  return [...tiles, ...fixed].map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map(({ t }) => t);
}

// Ingredients whose count differs from the restaurant default, for "Reset to default".
export function ingredientResets(tabs: ResolvedIngredientTab[], counts: Record<string, number>) {
  const resets: Array<{ id: string; count: number }> = [];
  const seen = new Set<string>();
  tabs.forEach((tab) => tab.ingredients.forEach((i) => {
    if (seen.has(i.id) || i.isReadOnly) return;
    seen.add(i.id);
    const count = counts[i.id] ?? i.defaultCount;
    if (count !== i.defaultCount) resets.push({ id: i.id, count: i.defaultCount });
  }));
  return resets;
}

// "Dipping sauces & condiments", "Dressings & condiments"… from the item's add-on group titles.
// "Dipping sauces" is the word everywhere, whatever the restaurant calls its sauce group.
export const extrasTabLabel = (title: string) => (/sauce/i.test(title) ? "Dipping sauces" : /dressing/i.test(title) ? "Dressings" : /condiment|salt|pepper/i.test(title) ? "Condiments" : title);
// Dipping sauces lead, then dressings, then condiments and anything else, in the restaurant's order.
const extrasRank = (title: string) => (/sauce/i.test(title) ? 0 : /dressing/i.test(title) ? 1 : 2);
export const orderExtras = <T extends { title: string }>(groups: T[]) =>
  groups.map((g, i) => ({ g, i })).sort((a, b) => extrasRank(a.g.title) - extrasRank(b.g.title) || a.i - b.i).map(({ g }) => g);
// Two add-on groups that land on the same tab name ("Condiments" and "Salt & Pepper" both read
// "Condiments") become one tab, so the segmented control never shows the same word twice.
export function mergeSameTabs(groups: CustomizeGroup[]): CustomizeGroup[] {
  const byLabel = new Map<string, CustomizeGroup>();
  for (const g of groups) {
    const label = extrasTabLabel(g.title).toLowerCase();
    const prev = byLabel.get(label);
    if (!prev) { byLabel.set(label, g); continue; }
    const keys = new Set(prev.rows.map((r) => r.key));
    const names = new Set(prev.rows.map((r) => r.name));
    const rows = g.rows.filter((r) => !keys.has(r.key) && !(r.name === "None" && names.has("None")));
    byLabel.set(label, { ...prev, rows: [...prev.rows, ...rows], changed: prev.changed || g.changed });
  }
  return [...byLabel.values()];
}
export function extrasLabel(titles: string[]) {
  const words = [...new Set(titles.map(extrasTabLabel))];
  let [first] = words;
  const rest = words.slice(1);
  // Title case, like the other card titles: "Dipping Sauces & Condiments".
  const title = (w: string) => w.replace(/\b\w/g, (c) => c.toUpperCase());
  const tail = rest.map(title);
  if (!first) return "";
  first = title(first);
  return tail.length <= 1 ? [first, ...tail].join(" & ") : `${[first, ...tail.slice(0, -1)].join(", ")} & ${tail[tail.length - 1]}`;
}

// A row's macros for one unit, so sorting doesn't reshuffle rows as their counts change.
export const unitRowMacros = (row: CustomizeRow): Macros =>
  row.control.kind === "stepper" && row.control.count > 1 ? scaleMacros(row.macros, 1 / row.control.count) : row.macros;

// One line of the item island's change list: what differs from the item as it comes.
export type ItemChangeTag = "Extra" | "Swapped" | "Removed" | "Less";
export type ItemChange = { key: string; name: string; image?: string; tag: ItemChangeTag; macros: Macros };

// Ingredient changes against each ingredient's default count. A swap in a one-pick tab is one line
// (the new pick), not a removal plus an addition. Extra and Removed show the difference they make.
export const ZERO_MACROS: Macros = { calories: 0, protein: 0, carbs: 0, totalFat: 0 };

export function ingredientChanges(tabs: ResolvedIngredientTab[], counts: Record<string, number>, restaurantId?: string): ItemChange[] {
  const changes: ItemChange[] = [];
  const seen = new Set<string>();
  // An ingredient can sit in "Included" and in its own one-pick tab (Buns): judge it by the one-pick tab.
  const singleTab = new Map<string, ResolvedIngredientTab>();
  tabs.forEach((tab) => { if (tab.selectionMode === "single") tab.ingredients.forEach((i) => { if (!singleTab.has(i.id)) singleTab.set(i.id, tab); }); });
  tabs.forEach((own) => own.ingredients.forEach((i) => {
    if (seen.has(i.id) || i.isReadOnly || i.isNoneOption) return;
    seen.add(i.id);
    const tab = singleTab.get(i.id) ?? own;
    const c = counts[i.id] ?? i.defaultCount;
    const d = i.defaultCount;
    if (c === d) return;
    const amount = (n: number) => (hasEasyPortion(i) ? ingredientAmountMacros(i, n) : scaleMacros(toMacros(i.nutrition), n));
    const line = (tag: ItemChangeTag, macros: Macros) => changes.push({ key: i.id, name: i.label, image: partImage(i.label, restaurantId), tag, macros });
    if (tab.selectionMode === "single") {
      const options = tab.ingredients.filter((o) => !o.isNoneOption);
      if (c > 0 && d === 0) line(options.some((o) => o.defaultCount > 0) ? "Swapped" : "Extra", amount(c));
      else if (c === 0 && d > 0 && !options.some((o) => o.id !== i.id && (counts[o.id] ?? o.defaultCount) > 0)) line("Removed", subMacros(ZERO_MACROS, amount(d)));
      return;
    }
    if (c === 0) line("Removed", subMacros(ZERO_MACROS, amount(d)));
    else line(c > d ? "Extra" : "Less", subMacros(amount(c), amount(d)));
  }));
  return changes;
}
