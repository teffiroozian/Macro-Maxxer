"use client";
import Link from "next/link";
import { useState } from "react";
import { getCleanMenuItemName } from "@/lib/menuItemCard/titlePresentation";
import { HOME_COLLECTIONS_EVENT, ORDER_HISTORY_KEY, SAVED_ITEMS_KEY, SAVED_MEALS_KEY } from "@/lib/native/homeCollections";
import { getDefaultMenuItemNutrition } from "@/lib/nutrition";
import type { CartCustomization, CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";

type Menu = Record<string, MenuItem | null>;
const DAY = 86_400_000;
const PLACE: Record<string, string> = { fiberBowl: "chipotle", lowCalBowl: "chipotle", chicken: "chipotle", steak: "chipotle", muffin: "mcdonalds" };

export default function SavedSample({ menu }: { menu: Menu }) {
  const [message, setMessage] = useState("");
  const item = (key: string, quantity = 1, customizations?: CartCustomization[]): CartItem[] => {
    const source = menu[key];
    if (!source) return [];
    const nutrition = getDefaultMenuItemNutrition(source);
    const { calories = 0, protein = 0, carbs = 0, totalFat = 0 } = nutrition;
    const variant = source.variants?.find((v) => v.id === source.defaultVariantId);
    return [{
      id: crypto.randomUUID(), restaurantId: PLACE[key] ?? "chickfila", itemId: source.id ?? source.name, name: getCleanMenuItemName(source.name), image: variant?.image || source.image || "",
      imagePresentation: source.imagePresentation, quantity, customizations, nutritionPerItem: nutrition,
      macrosPerItem: { calories: calories ?? 0, protein: protein ?? 0, carbs: carbs ?? 0, totalFat: totalFat ?? 0 },
      selection: { type: "standard", variantId: variant?.id, variantLabel: variant?.label },
    }];
  };
  const write = (key: string, entries: unknown[] | null) => {
    if (entries) window.localStorage.setItem(key, JSON.stringify({ version: 1, entries }));
    else window.localStorage.removeItem(key);
  };
  const load = () => {
    const now = Date.now();
    const id = () => crypto.randomUUID();
    write(SAVED_MEALS_KEY, [
      { id: id(), name: "Leg day bowl", savedAt: now - DAY, items: [...item("fiberBowl"), ...item("steak")] },
      { id: id(), name: "Low-cal lunch", savedAt: now - 3 * DAY, items: item("lowCalBowl") },
      { id: id(), name: "Cutting day combo", savedAt: now - 6 * DAY, items: [...item("nuggets"), ...item("fruit"), ...item("kale")] },
      { id: id(), name: "Split dinner", savedAt: now - 9 * DAY, items: [...item("lowCalBowl"), ...item("nuggets")] },
      { id: id(), name: "Cheat Friday", savedAt: now - 15 * DAY, items: [...item("spicy"), ...item("fries")] },
    ]);
    const saved = (key: string, days: number, customizations?: CartCustomization[]) => item(key, 1, customizations).map((entry) => ({ id: id(), savedAt: now - days * DAY, item: entry }));
    write(SAVED_ITEMS_KEY, [
      ...saved("spicy", 1, [{ action: "remove", kind: "ingredient", ingredientId: "pepper-jack", ingredientLabel: "Pepper Jack Cheese" }, { action: "add", kind: "ingredient", ingredientId: "bacon", ingredientLabel: "Bacon" }]),
      ...saved("fiberBowl", 2), ...saved("sandwich", 4), ...saved("nuggets", 6), ...saved("muffin", 8), ...saved("egg", 12),
    ]);
    const order = (days: number, hours: number, items: CartItem[]) => ({ id: id(), placedAt: new Date(now - days * DAY).setHours(hours, 40), items });
    write(ORDER_HISTORY_KEY, [
      order(1, 12, item("lowCalBowl")),
      order(2, 18, [...item("spicy"), ...item("fries"), ...item("nuggets")]),
      order(2, 9, item("egg")),
      order(4, 13, [...item("fiberBowl"), ...item("chicken")]),
      order(8, 12, [...item("nuggets"), ...item("fruit")]),
      order(12, 8, item("muffin", 2)),
      order(31, 19, item("fiberBowl")),
    ]);
    window.dispatchEvent(new Event(HOME_COLLECTIONS_EVENT));
    setMessage("Sample data loaded.");
  };
  const clear = () => {
    for (const key of [SAVED_MEALS_KEY, SAVED_ITEMS_KEY, ORDER_HISTORY_KEY]) write(key, null);
    window.dispatchEvent(new Event(HOME_COLLECTIONS_EVENT));
    setMessage("Saved meals, saved items and order history cleared.");
  };
  const button = "flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl text-base font-bold focus-ring";
  return (
    <main className="native-nav-page mx-auto flex min-h-[var(--app-viewport-height)] max-w-md flex-col gap-3 bg-slate-50 px-5 pt-[calc(var(--safe-area-top)+24px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
      <h1 className="font-heading text-xl font-bold">Saved sample data</h1>
      <p className="text-base">Replaces the saved meals, saved items and order history in this browser.</p>
      <button type="button" onClick={load} className={`${button} bg-accent-strong text-white dark:bg-accent-strong dark:text-white`}>Load sample data</button>
      <button type="button" onClick={clear} className={`${button} bg-slate-200 dark:bg-surface-hover`}>Clear it</button>
      <Link href="/saved" className={`${button} text-accent-strong`}>Open Saved</Link>
      <p role="status" className="text-base">{message}</p>
    </main>
  );
}
