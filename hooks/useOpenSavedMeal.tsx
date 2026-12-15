"use client";
import { useState, type ReactNode } from "react";
import type { CartItem } from "@/types/cart";
import { formatOrderDate } from "@/components/native/home/orderPresentation";
import MealSheet, { type MealSheetAction, type MealSheetTarget } from "@/components/native/saved/MealSheet";
import { mealMeta } from "@/lib/native/savedLibrary";
import type { RestaurantIndexEntry } from "@/types/restaurant";

// Tapping a saved meal or recent order card opens the meal as a sheet where you are
// (Tef, 2026-12-15). Render the returned sheet node next to the cards.
export function useOpenSavedMeal(restaurants: RestaurantIndexEntry[]): [(meal: { items: CartItem[]; name?: string; placedAt?: number; actions?: MealSheetAction[] }) => void, ReactNode] {
  const [meal, setMeal] = useState<MealSheetTarget | null>(null);
  const open = ({ items, name, placedAt, actions }: { items: CartItem[]; name?: string; placedAt?: number; actions?: MealSheetAction[] }) => {
    if (!items.length) return;
    const title = name ?? (placedAt ? `Order from ${formatOrderDate(placedAt)}` : "Your order");
    setMeal({ title, subtitle: mealMeta(items, restaurants), logo: restaurants.find((r) => r.id === items[0].restaurantId)?.logo, items, actions });
  };
  return [open, meal ? <MealSheet meal={meal} onClose={() => setMeal(null)} /> : null];
}
