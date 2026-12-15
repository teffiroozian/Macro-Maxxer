"use client";
import { useRouter } from "next/navigation";
import type { CartItem } from "@/types/cart";
import { formatOrderDate } from "@/components/native/home/orderPresentation";
import { showMealPreview } from "@/lib/native/mealPreview";
import { slideForward } from "@/lib/native/pageTransition";
import { copyItems } from "@/lib/native/savedLibrary";

// Tapping a saved meal or recent order card opens its restaurant with the meal waiting in the
// floating island (its totals, Clear, Add to order), not yet in your order (Tef, 2026-12-14).
// A meal from two restaurants opens the first one; Add puts every item in.
export function useOpenSavedMeal() {
  const router = useRouter();
  return ({ items, name, placedAt }: { items: CartItem[]; name?: string; placedAt?: number }) => {
    const restaurantId = items[0]?.restaurantId;
    if (!restaurantId) return;
    const title = name ?? (placedAt ? `Order from ${formatOrderDate(placedAt)}` : "Your order");
    showMealPreview({ restaurantId, title, items: copyItems(items) });
    slideForward(() => router.push(`/restaurant/${restaurantId}`));
  };
}
