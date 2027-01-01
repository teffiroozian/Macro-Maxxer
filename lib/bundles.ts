import type { BundleConfig, BundleSlot, MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { roundCalories } from "@/lib/calorieRounding";

// Selection per slot: item id -> count. Fixed slots are implied.
export type BundleSelection = Record<string, Record<string, number>>;

// `groupId` is the base item id; `variantLabel` is set for versions of one item.
export type ResolvedBundleOption = { id: string; groupId: string; variantLabel?: string; item: MenuItem; nutrition: Nutrition; exactCalories?: number };

export const VARIANT_SEP = "::";
// Selection key for an option: the first listed version when it has versions.
export function optionKey(slot: BundleSlot, itemId: string): string {
  if (itemId.includes(VARIANT_SEP)) return itemId;
  const option = slot.options.find((o) => o.itemId === itemId);
  return option?.variantIds?.length ? `${itemId}${VARIANT_SEP}${option.variantIds[0]}` : itemId;
}
export type ResolvedBundleSlot = BundleSlot & { resolved: ResolvedBundleOption[] };

const NUTRIENT_KEYS = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"] as const;

const finite = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) ? value : undefined);

// FDA calorie rounding lives in lib/calorieRounding (shared with every calorie display).
export { roundCalories };

// "Chalupa Supreme - Chicken" -> "Chalupa Supreme" when the slot holds versions of that item.
function slotTitle(slot: BundleSlot, byId: Map<string, MenuItem>): string {
  for (const option of slot.options) {
    const name = byId.get(option.itemId)?.name;
    if (option.variantIds?.length && name && slot.label.startsWith(`${name} - `)) return name;
  }
  return slot.label;
}

// "Wings (up to 2 flavors)": the limit is a rule the screen enforces, not text it shows (Tef, 2026-12-14).
const KIND_LIMIT = /\s*\((?:pick\s+)?up to (\d+) (?:flavou?rs?|kinds?|types?|sauces?)\)\s*/i;
export function slotKindLimit(slot: BundleSlot): number | undefined {
  if (slot.maxKinds) return slot.maxKinds;
  const match = slot.label.match(KIND_LIMIT);
  return match ? Number(match[1]) : undefined;
}
export const cleanSlotLabel = (label: string) => label.replace(KIND_LIMIT, " ").replace(/\s+/g, " ").trim();

// Pick-your-flavor slots (a mix of flavors, or one flavor for the whole group): the screen starts empty
// and the menu's + opens the item, so nothing is chosen for you (Tef, 2026-12-14). Card numbers still use
// the restaurant's default contents.
export const isFlavorPick = (slot: BundleSlot) => (slot.kind === "mix" || slot.kind === "group") && slot.options.length > 1;
export const bundleNeedsPicks = (item: MenuItem) => Boolean(item.bundle?.slots.some(isFlavorPick));

export function resolveBundleSlots(bundle: BundleConfig, menuItems: MenuItem[]): ResolvedBundleSlot[] {
  const byId = new Map(menuItems.map((m) => [m.id ?? m.name, m]));
  return bundle.slots.map((slot) => ({
    ...slot,
    label: cleanSlotLabel(slotTitle(slot, byId)),
    maxKinds: slotKindLimit(slot),
    resolved: slot.options.flatMap((option) => {
      const item = byId.get(option.itemId);
      if (!item) return [];
      if (option.variantIds?.length) {
        return option.variantIds.flatMap((variantId) => {
          const variant = item.variants?.find((v) => v.id === variantId);
          return variant ? [{ id: `${option.itemId}${VARIANT_SEP}${variantId}`, groupId: option.itemId, variantLabel: variant.label, item, nutrition: resolveMenuItemVariantNutrition(item, variant, NaN), exactCalories: finite(option.exactCaloriesByVariantId?.[variantId]) }] : [];
        });
      }
      const variant = item.variants?.find((v) => v.id === (option.variantId ?? item.defaultVariantId));
      return [{ id: option.itemId, groupId: option.itemId, item, nutrition: resolveMenuItemVariantNutrition(item, variant, NaN), exactCalories: finite(option.exactCalories) }];
    }),
  }));
}

const required = (slot: BundleSlot) => (slot.kind === "choice" ? 1 : slot.kind === "mix" || slot.kind === "group" ? slot.quantity ?? 1 : 0);

// startEmpty: flavor picks start with nothing chosen (the item page); totals elsewhere still use the defaults.
export function defaultBundleSelection(slots: BundleSlot[], { startEmpty = false }: { startEmpty?: boolean } = {}): BundleSelection {
  const selection: BundleSelection = {};
  for (const slot of slots) {
    const picks: Record<string, number> = {};
    if (startEmpty && isFlavorPick(slot)) { selection[slot.id] = picks; continue; }
    if (slot.kind === "fixed") picks[slot.options[0]?.itemId] = slot.quantity ?? 1;
    else if (slot.kind === "group") {
      const id = slot.defaultItemIds?.[0];
      if (id) picks[optionKey(slot, id)] = slot.quantity ?? 1;
    } else if (slot.kind === "choice" || slot.kind === "mix") {
      for (const id of (slot.defaultItemIds ?? []).slice(0, required(slot))) { const key = optionKey(slot, id); picks[key] = (picks[key] ?? 0) + 1; }
    }
    // addon: always starts empty (sauces never on by default)
    selection[slot.id] = picks;
  }
  return selection;
}

export const slotPicked = (selection: BundleSelection, slotId: string) =>
  Object.values(selection[slotId] ?? {}).reduce((a, b) => a + b, 0);

export function isBundleComplete(slots: BundleSlot[], selection: BundleSelection) {
  return slots.every((slot) => slotPicked(selection, slot.id) >= required(slot));
}

// A group needs one default id (it fills every unit); a choice one; a mix one per unit.
export const hasBundleDefaults = (slots: BundleSlot[]) =>
  slots.every((slot) => slot.kind === "fixed" || slot.kind === "addon" || (slot.defaultItemIds?.length ?? 0) >= (slot.kind === "group" ? 1 : required(slot)));

// Items still to pick before the bundle has a full total (for "Pick 4 drinks").
export function bundleRemaining(slots: BundleSlot[], selection: BundleSelection) {
  return slots.reduce((sum, slot) => sum + Math.max(0, required(slot) - slotPicked(selection, slot.id)), 0);
}

// Sum of chosen slot items. Never invents numbers: missing values stay missing.
// Calories: when every pick has an exact value, sum those and round once.
export function bundleTotal(slots: ResolvedBundleSlot[], selection: BundleSelection): Nutrition {
  const total: Record<string, number | undefined> = { calories: 0, protein: 0, carbs: 0, totalFat: 0 };
  let exact: number | undefined = 0;
  let picked = 0;
  for (const slot of slots) {
    for (const [id, count] of Object.entries(selection[slot.id] ?? {})) {
      const option = slot.resolved.find((o) => o.id === id);
      if (!option || count <= 0) continue;
      picked += count;
      exact = exact !== undefined && option.exactCalories !== undefined ? exact + option.exactCalories * count : undefined;
      for (const key of NUTRIENT_KEYS) {
        const value = option.nutrition[key];
        if (typeof value === "number" && Number.isFinite(value)) total[key] = (total[key] ?? 0) + value * count;
      }
    }
  }
  if (picked > 0 && exact !== undefined) total.calories = roundCalories(exact);
  return total as Nutrition;
}

// choice: 1 of the pick; group: the pick fills all `quantity` units at once.
export function setChoice(selection: BundleSelection, slotId: string, itemId: string, quantity = 1): BundleSelection {
  return { ...selection, [slotId]: { [itemId]: quantity } };
}

// mix: exactly `quantity`; addon: no cap unless it sets one (BK's Jr treat: at most 1, the toy when none).
// fixed: the parts a meal comes with can be taken out (no fries, no toast), never added past what it includes.
export const isSlotFull = (selection: BundleSelection, slot: BundleSlot) =>
  (slot.kind === "mix" || slot.kind === "fixed" || (slot.kind === "addon" && slot.quantity !== undefined)) && slotPicked(selection, slot.id) >= (slot.quantity ?? 1);

// "Up to 2 flavors": once two are in, a third can't start.
export function isKindLimitReached(selection: BundleSelection, slot: BundleSlot) {
  const limit = slotKindLimit(slot);
  return limit !== undefined && Object.values(selection[slot.id] ?? {}).filter((count) => count > 0).length >= limit;
}

export function stepCount(selection: BundleSelection, slot: BundleSlot, itemId: string, delta: 1 | -1): BundleSelection {
  if (slot.kind === "group" || slot.kind === "choice") return selection;
  const picks = { ...(selection[slot.id] ?? {}) };
  const current = picks[itemId] ?? 0;
  const next = current + delta;
  if (next < 0) return selection;
  if (delta > 0) {
    if (isSlotFull(selection, slot)) return selection;
    if (slot.maxPerOption && next > slot.maxPerOption) return selection;
    if (current === 0 && isKindLimitReached(selection, slot)) return selection;
  }
  if (next === 0) delete picks[itemId]; else picks[itemId] = next;
  return { ...selection, [slot.id]: picks };
}

// From this many on, one tap on a flavor fills the pick instead of adding one piece (10 wings = 1 tap).
export const FILL_FROM = 5;
export const fillsWithOneTap = (slot: BundleSlot) => slot.kind === "mix" && (slot.quantity ?? 1) >= FILL_FROM;

// A new flavor takes whatever is still open; once the pick is full, the flavors share it evenly
// (10 wings: 10, then 5 + 5, then 4 + 3 + 3). The stepper still moves single pieces.
export function fillFlavor(selection: BundleSelection, slot: BundleSlot, itemId: string): BundleSelection {
  const total = slot.quantity ?? 1;
  const cap = slot.maxPerOption ?? total;
  const picks = Object.fromEntries(Object.entries(selection[slot.id] ?? {}).filter(([, count]) => count > 0));
  if (picks[itemId]) return selection;
  if (slotKindLimit(slot) === 1) return { ...selection, [slot.id]: { [itemId]: Math.min(total, cap) } };
  if (isKindLimitReached(selection, slot)) return selection;
  const open = total - slotPicked(selection, slot.id);
  if (open > 0) return { ...selection, [slot.id]: { ...picks, [itemId]: Math.min(open, cap) } };
  return { ...selection, [slot.id]: shareEvenly([...Object.keys(picks), itemId], total, cap) };
}

// Taking a flavor out hands its pieces to the ones left.
export function dropFlavor(selection: BundleSelection, slot: BundleSlot, itemId: string): BundleSelection {
  const left = Object.keys(selection[slot.id] ?? {}).filter((id) => id !== itemId && selection[slot.id][id] > 0);
  const total = slot.quantity ?? 1;
  return { ...selection, [slot.id]: shareEvenly(left, total, slot.maxPerOption ?? total) };
}

const shareEvenly = (ids: string[], total: number, cap: number) =>
  Object.fromEntries(ids.map((id, index) => [id, Math.min(cap, Math.floor(total / ids.length) + (index < total % ids.length ? 1 : 0))] as const).filter(([, count]) => count > 0));

export function isDefaultSelection(slots: BundleSlot[], selection: BundleSelection, options: { startEmpty?: boolean } = {}) {
  const base = defaultBundleSelection(slots, options);
  return slots.every((slot) => JSON.stringify(Object.entries(base[slot.id]).sort()) === JSON.stringify(Object.entries(selection[slot.id] ?? {}).sort()));
}

// Menu card state: a bundle with no defaults has no total until picked.
export function bundlePickPrompt(item: MenuItem): string | null {
  if (!item.bundle || hasBundleDefaults(item.bundle.slots)) return null;
  const empty = defaultBundleSelection(item.bundle.slots);
  const n = bundleRemaining(item.bundle.slots, empty);
  if (n <= 0) return null;
  const slot = item.bundle.slots.find((s) => s.kind === "mix" && slotPicked(empty, s.id) === 0) ?? item.bundle.slots.find((s) => s.kind === "choice" || s.kind === "group");
  const word = cleanSlotLabel(slot?.label ?? "item").toLowerCase();
  return `Pick ${n} ${n === 1 ? word.replace(/s$/, "") : /s$/.test(word) ? word : `${word}s`}`;
}

// A bundle with no defaults has no single total; its card shows the restaurant-style range instead
// ("0–1,120 cal" for four drinks). Built from the options' exact calories, so it is null when a slot that
// must be filled has an option without them. Optional add-on slots don't count.
export function bundleCalorieRange(item: MenuItem): { min: number; max: number } | null {
  if (!item.bundle) return null;
  let min = 0;
  let max = 0;
  for (const slot of item.bundle.slots) {
    if (slot.kind === "addon") continue;
    const values = slot.options.flatMap((option) => {
      const byVariant = option.exactCaloriesByVariantId ? Object.values(option.exactCaloriesByVariantId) : [];
      return byVariant.length ? byVariant : [option.exactCalories];
    });
    if (!values.length || values.some((value) => typeof value !== "number" || !Number.isFinite(value))) return null;
    const units = slot.quantity ?? 1;
    min += units * Math.min(...(values as number[]));
    max += units * Math.max(...(values as number[]));
  }
  return { min: roundCalories(min), max: roundCalories(max) };
}

// "0–1,120 cal" (or "1,120 cal" when every pick is the same), "" when unknown.
export function bundleCalorieRangeText(item: MenuItem): string {
  const range = bundleCalorieRange(item);
  if (!range) return "";
  const fmt = (value: number) => value.toLocaleString("en-US");
  return range.min === range.max ? `${fmt(range.max)} cal` : `${fmt(range.min)}–${fmt(range.max)} cal`;
}

export const UNKNOWN_NUTRITION = { calories: NaN, protein: NaN, carbs: NaN, totalFat: NaN };

// "Chalupa Supreme (Steak)" for a version, else the item name.
export const optionLabel = (option: ResolvedBundleOption) => option.variantLabel ? `${option.item.name} (${option.variantLabel})` : option.item.name;
