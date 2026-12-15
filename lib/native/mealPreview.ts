"use client";
import { useEffect, useSyncExternalStore } from "react";
import type { CartItem } from "@/types/cart";

// A saved meal or recent order opened in its restaurant without going into the order yet
// (Tef, 2026-12-14). The restaurant's floating island shows its totals with Clear and
// Add to order. Anything added by hand meanwhile goes into the order as usual; Add puts
// these items in too, Clear drops only these.
export type MealPreview = { id: number; restaurantId: string; title: string; items: CartItem[] };

let current: MealPreview | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function showMealPreview(preview: Omit<MealPreview, "id">) {
  current = { ...preview, id: nextId++ };
  emit();
}

export function clearMealPreview(restaurantId?: string) {
  if (!current || (restaurantId && current.restaurantId !== restaurantId)) return;
  current = null;
  emit();
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function useMealPreview(restaurantId?: string): MealPreview | null {
  const preview = useSyncExternalStore(subscribe, () => current, () => null);
  return preview && (!restaurantId || preview.restaurantId === restaurantId) ? preview : null;
}

// Leaving the restaurant drops its preview. Counted, and checked a tick later, so a quick
// remount (React's dev double-mount, a menu ↔ Explore switch) doesn't drop it.
const mounted = new Map<string, number>();
export function useMealPreviewScope(restaurantId: string) {
  useEffect(() => {
    mounted.set(restaurantId, (mounted.get(restaurantId) ?? 0) + 1);
    return () => {
      mounted.set(restaurantId, (mounted.get(restaurantId) ?? 1) - 1);
      setTimeout(() => { if (!mounted.get(restaurantId)) clearMealPreview(restaurantId); }, 0);
    };
  }, [restaurantId]);
}
