"use client";
import { useRouter } from "next/navigation";
import { useCart } from "@/stores/cartStore";
import { bagLandsIn } from "@/lib/native/flyToBag";
import { slideForward } from "@/lib/native/pageTransition";
import type { CartItem } from "@/types/cart";

// Adding a saved meal or a recent order always ends on that restaurant's page (Tef, 2026-12-23), where
// the Order bar shows what was added. A photo still flying to the bag lands first.
export function useOpenRestaurantAfterAdd() {
  const router = useRouter();
  const { dismissLastAddedPreview } = useCart();
  return (items: CartItem[]) => {
    dismissLastAddedPreview();
    const restaurantId = items[0]?.restaurantId;
    if (!restaurantId) return;
    const from = window.location.pathname;
    window.setTimeout(() => {
      // Someone who already moved on is left where they went.
      if (window.location.pathname === from) slideForward(() => router.push(`/restaurant/${restaurantId}`));
    }, bagLandsIn());
  };
}
