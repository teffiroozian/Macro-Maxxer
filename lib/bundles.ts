import type { BundleConfig, BundleSlot, MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";

// Selection per slot: item id -> count. Fixed slots are implied.
export type BundleSelection = Record<string, Record<string, number>>;

export type ResolvedBundleOption = { id: string; item: MenuItem; nutrition: Nutrition };
export type ResolvedBundleSlot = BundleSlot & { resolved: ResolvedBundleOption[] };

const NUTRIENT_KEYS = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"] as const;

export function resolveBundleSlots(bundle: BundleConfig, menuItems: MenuItem[]): ResolvedBundleSlot[] {
  const byId = new Map(menuItems.map((m) => [m.id ?? m.name, m]));
  return bundle.slots.map((slot) => ({
    ...slot,
    resolved: slot.options.flatMap((option) => {
      const item = byId.get(option.itemId);
      if (!item) return [];
      const variant = item.variants?.find((v) => v.id === (option.variantId ?? item.defaultVariantId));
      return [{ id: option.itemId, item, nutrition: resolveMenuItemVariantNutrition(item, variant, NaN) }];
    }),
  }));
}

const required = (slot: BundleSlot) => (slot.kind === "choice" ? 1 : slot.kind === "mix" ? slot.quantity ?? 1 : 0);

export function defaultBundleSelection(slots: BundleSlot[]): BundleSelection {
  const selection: BundleSelection = {};
  for (const slot of slots) {
    const picks: Record<string, number> = {};
    if (slot.kind === "fixed") picks[slot.options[0]?.itemId] = slot.quantity ?? 1;
    else if (slot.kind === "choice" || slot.kind === "mix") {
      for (const id of (slot.defaultItemIds ?? []).slice(0, required(slot))) picks[id] = (picks[id] ?? 0) + 1;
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

export const hasBundleDefaults = (slots: BundleSlot[]) =>
  slots.every((slot) => slot.kind === "fixed" || slot.kind === "addon" || (slot.defaultItemIds?.length ?? 0) >= required(slot));

// Items still to pick before the bundle has a full total (for "Pick 4 drinks").
export function bundleRemaining(slots: BundleSlot[], selection: BundleSelection) {
  return slots.reduce((sum, slot) => sum + Math.max(0, required(slot) - slotPicked(selection, slot.id)), 0);
}

// Sum of chosen slot items. Never invents numbers: missing values stay missing.
export function bundleTotal(slots: ResolvedBundleSlot[], selection: BundleSelection): Nutrition {
  const total: Record<string, number | undefined> = { calories: 0, protein: 0, carbs: 0, totalFat: 0 };
  for (const slot of slots) {
    for (const [id, count] of Object.entries(selection[slot.id] ?? {})) {
      const option = slot.resolved.find((o) => o.id === id);
      if (!option || count <= 0) continue;
      for (const key of NUTRIENT_KEYS) {
        const value = option.nutrition[key];
        if (typeof value === "number" && Number.isFinite(value)) total[key] = (total[key] ?? 0) + value * count;
      }
    }
  }
  return total as Nutrition;
}

export function setChoice(selection: BundleSelection, slotId: string, itemId: string): BundleSelection {
  return { ...selection, [slotId]: { [itemId]: 1 } };
}

export function stepCount(selection: BundleSelection, slot: BundleSlot, itemId: string, delta: 1 | -1): BundleSelection {
  const picks = { ...(selection[slot.id] ?? {}) };
  const current = picks[itemId] ?? 0;
  const next = current + delta;
  if (next < 0) return selection;
  if (delta > 0) {
    if (slot.kind === "mix" && slotPicked(selection, slot.id) >= (slot.quantity ?? 1)) return selection;
    if (slot.maxPerOption && next > slot.maxPerOption) return selection;
  }
  if (next === 0) delete picks[itemId]; else picks[itemId] = next;
  return { ...selection, [slot.id]: picks };
}

export function isDefaultSelection(slots: BundleSlot[], selection: BundleSelection) {
  const base = defaultBundleSelection(slots);
  return slots.every((slot) => JSON.stringify(Object.entries(base[slot.id]).sort()) === JSON.stringify(Object.entries(selection[slot.id] ?? {}).sort()));
}

// Menu card state: a bundle with no defaults has no total until picked.
export function bundlePickPrompt(item: MenuItem): string | null {
  if (!item.bundle || hasBundleDefaults(item.bundle.slots)) return null;
  const empty = defaultBundleSelection(item.bundle.slots);
  const n = bundleRemaining(item.bundle.slots, empty);
  const slot = item.bundle.slots.find((s) => s.kind === "mix" && slotPicked(empty, s.id) === 0) ?? item.bundle.slots.find((s) => s.kind === "choice");
  const word = (slot?.label ?? "item").toLowerCase();
  return `Pick ${n} ${n === 1 ? word.replace(/s$/, "") : /s$/.test(word) ? word : `${word}s`}`;
}

export const UNKNOWN_NUTRITION = { calories: NaN, protein: NaN, carbs: NaN, totalFat: NaN };
