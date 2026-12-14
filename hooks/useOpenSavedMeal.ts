"use client";
import { useRouter } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import type { CartItem } from "@/types/cart";
import { slideForward } from "@/lib/native/pageTransition";
import { copyItems } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";

// Tapping a saved meal or previous order card: its items go into the order and
// the restaurant opens as usual, so the floating Order bar shows them, the
// same as adding them there by hand (Tef, 2026-12-14). A meal from two
// restaurants opens the first one.
export function useOpenSavedMeal() {
  const router = useRouter();
  const { requestAddItems } = useCartAddConfirmation();
  const { dismissLastAddedPreview } = useCart();
  // A saved meal or a past order.
  return ({ items }: { items: CartItem[] }) => {
    const restaurantId = items[0]?.restaurantId;
    if (!restaurantId) return;
    requestAddItems(copyItems(items), () => {
      dismissLastAddedPreview();
      slideForward(() => router.push(`/restaurant/${restaurantId}`));
    });
  };
}
