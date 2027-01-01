import { useMemo } from "react";
import { getCartItemVariantId } from "@/lib/cart/itemAccessors";
import { cartItemPortion } from "@/lib/pizzaPortions";
import { useCart } from "@/stores/cartStore";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";

type MatchingSignatureInput = {
  restaurantId: string;
  itemId: string;
  variantId?: string;
  optionSelections?: import("@/types/cart").CartSelectionOption[];
  customizations?: import("@/types/cart").CartCustomization[];
  // Slices of a pizza are their own line, apart from the whole pizza.
  portion?: import("@/types/cart").CartSlicePortion;
};

const portionKey = (portion?: import("@/types/cart").CartSlicePortion) => (portion ? `${portion.slices}/${portion.of}` : "");

export function useMenuItemCartAdapter() {
  const { items, updateQuantity } = useCart();
  const { requestAddItem } = useCartAddConfirmation();

  const cartIndex = useMemo(() => {
    const index = new Map<string, (typeof items)[number]>();
    items.forEach((item) => {
      const key = [
        item.restaurantId,
        item.itemId,
        getCartItemVariantId(item) ?? "",
        (item.selection.type === "standard" ? JSON.stringify(item.selection.optionSelections ?? []) : ""),
        JSON.stringify(item.customizations ?? []),
        portionKey(cartItemPortion(item)),
      ].join("::");
      index.set(key, item);
    });
    return index;
  }, [items]);

  const getMatchingItem = (input: MatchingSignatureInput) => {
    const key = [
      input.restaurantId,
      input.itemId,
      input.variantId ?? "",
      JSON.stringify(input.optionSelections ?? []),
      JSON.stringify(input.customizations ?? []),
      portionKey(input.portion),
    ].join("::");

    return cartIndex.get(key);
  };

  return {
    requestAddItem,
    updateQuantity,
    getMatchingItem,
  };
}
