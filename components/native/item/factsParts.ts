import type { LucideIcon } from "lucide-react";
import { CupSoda, Droplets, PackageOpen, UtensilsCrossed } from "lucide-react";
import { getCategoryIcon } from "@/data/menuCategoryIcons";
import { addonGroupUsesQuantitySelection } from "@/lib/addonGroups";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import type { ItemVariant, MenuItem, ResolvedAddonGroups } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";

// One tab on the Nutrition Facts sheet: the whole meal, or one part of it (entrée, side, drink, a sauce).
export type FactsPart = { key: string; label: string; icon: LucideIcon; nutrition: Nutrition; count: number };

const KEYS = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"] as const;

const scale = (n: Nutrition, by: number): Nutrition =>
  Object.fromEntries(KEYS.map((k) => [k, typeof n[k] === "number" ? (n[k] as number) * by : n[k]])) as Nutrition;

// The entrée is what's left of the total once the side, drink and sauces come off, so it keeps its customizations.
function minus(total: Nutrition, parts: Nutrition[]): Nutrition {
  return Object.fromEntries(KEYS.map((k) => {
    const t = total[k];
    if (typeof t !== "number" || !Number.isFinite(t)) return [k, t];
    let left = t;
    for (const p of parts) {
      const v = p[k];
      if (typeof v !== "number" || !Number.isFinite(v)) return [k, undefined];
      left -= v;
    }
    return [k, Math.max(0, Math.round(left * 10) / 10)];
  })) as Nutrition;
}

// Short tab names: "Chick-fil-A® Nuggets" is "Nuggets", "Freshly-Brewed Unsweetened Iced Tea" is "Iced Tea".
export function shortPartName(name: string, restaurantName: string): string {
  let n = name.replace(/[®™©]/g, "").replace(/\s+w\/.*$/i, "").replace(/\s+/g, " ").trim();
  const brand = restaurantName.replace(/[®™©]/g, "").trim();
  if (brand && n.toLowerCase().startsWith(brand.toLowerCase() + " ")) {
    const rest = n.slice(brand.length).trim();
    // "Chick-fil-A Sauce" keeps the brand: "Sauce" alone says nothing.
    if (!/^sauce$/i.test(rest)) n = rest;
  }
  const words = n.split(" ");
  return n.length > 18 && words.length > 2 ? words.slice(-2).join(" ") : n;
}

const entreeIcon = (item: MenuItem): LucideIcon => {
  for (const c of item.categories ?? []) {
    const key = c.trim().toLowerCase();
    if (key === "wrap") return getCategoryIcon("wraps");
    const icon = getCategoryIcon(key);
    if (icon !== getCategoryIcon("")) return icon;
  }
  return UtensilsCrossed;
};
const sideIcon = (item: MenuItem): LucideIcon => (/fries|fry/i.test(item.name) ? PackageOpen : entreeIcon(item));

export function buildFactsParts(args: {
  item: MenuItem; restaurantName: string; total: Nutrition;
  side?: MenuItem; sideVariant?: ItemVariant; drink?: MenuItem; drinkVariant?: ItemVariant; bundle?: MenuItem;
  addons?: ResolvedAddonGroups; sauceCounts: Record<string, number>;
}): FactsPart[] {
  const { item, restaurantName } = args;
  const name = (m: MenuItem) => shortPartName(m.name, restaurantName);
  const extras: FactsPart[] = [];
  const add = (m: MenuItem | undefined, variant: ItemVariant | undefined, icon: LucideIcon) => {
    if (!m || /^no\b/i.test(m.name)) return;
    extras.push({ key: m.id ?? m.name, label: name(m), icon, nutrition: resolveMenuItemVariantNutrition(m, variant, NaN), count: 1 });
  };
  add(args.bundle, undefined, UtensilsCrossed);
  add(args.side, args.sideVariant, args.side ? sideIcon(args.side) : PackageOpen);
  add(args.drink, args.drinkVariant, CupSoda);
  // Counts are kept by sauce name, and one sauce can sit in two add-on groups: list it once.
  const seenSauces = new Set<string>();
  (item.addonRefs ?? []).forEach((ref) => {
    if (!addonGroupUsesQuantitySelection(ref)) return;
    args.addons?.[ref]?.items.forEach((addon) => {
      const count = args.sauceCounts[addon.name] ?? 0;
      if (count > 0 && seenSauces.has(addon.name)) return;
      seenSauces.add(addon.name);
      if (count > 0) extras.push({ key: `sauce:${addon.id ?? addon.name}`, label: `${count > 1 ? `${count}× ` : ""}${name(addon)}`, icon: Droplets, nutrition: scale(resolveMenuItemVariantNutrition(addon, undefined, NaN), count), count });
    });
  });
  if (extras.length === 0) return [];
  const entree: FactsPart = { key: "entree", label: name(item), icon: entreeIcon(item), nutrition: minus(args.total, extras.map((e) => e.nutrition)), count: 1 };
  const parts = [entree, ...extras];
  return [{ key: "whole", label: "Whole meal", icon: UtensilsCrossed, nutrition: args.total, count: parts.reduce((n, p) => n + p.count, 0) }, ...parts];
}
