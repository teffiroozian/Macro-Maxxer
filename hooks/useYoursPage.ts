"use client";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";

// The order side of a restaurant's Saved / Recents page: how many of a past item are in the order,
// adding one more, taking one back. An item counts as the same when its restaurant, menu item and
// full name (size and changes) match.
export function useYoursPageOrder() {
  const { items, updateQuantity, removeItem, dismissLastAddedPreview } = useCart();
  const { requestAddItems } = useCartAddConfirmation();
  const same = (a: CartItem, b: CartItem) => a.restaurantId === b.restaurantId && a.itemId === b.itemId && formatCartItemName(a) === formatCartItemName(b);
  const inOrder = (item: CartItem) => items.filter((entry) => same(entry, item)).reduce((sum, entry) => sum + entry.quantity, 0);
  const addOne = (item: CartItem) => requestAddItems([{ ...structuredClone(item), id: crypto.randomUUID(), quantity: 1 }], () => dismissLastAddedPreview());
  const removeOne = (item: CartItem) => {
    const match = [...items].reverse().find((entry) => same(entry, item));
    if (!match) return;
    if (match.quantity > 1) updateQuantity(match.id, match.quantity - 1);
    else removeItem(match.id);
  };
  return { inOrder, addOne, removeOne };
}
