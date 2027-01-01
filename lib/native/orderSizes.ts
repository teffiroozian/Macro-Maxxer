import { findCartMenuItem, getCartRestaurantMenu } from "@/lib/cart/cartItemLookup";
import { buildStandardCartItemPayload } from "@/lib/cart/standardItemConfiguration";
import { personalSizes, recipeSizes } from "@/lib/native/linkedSizes";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { cartItemPortion } from "@/lib/pizzaPortions";
import type { CartItem } from "@/types/cart";
import type { ItemVariant, MenuItem } from "@/types/menu";

// Switching an order row's size in place (Q2, Tef 2026-12-15): 8 ct -> 5 ct from the Review panel.
// Only plain items (no changes or picks), so a switch never drops a customization; anything else
// opens the item.
function sourceOf(item: CartItem): MenuItem | null {
  if (item.customizations?.length) return null;
  const selection = item.selection as { type?: string; optionSelections?: unknown[] } | undefined;
  // Slices of a pizza show how many ("3 of 8 slices"), which a size switch would turn into whole pizzas.
  if (cartItemPortion(item)) return null;
  if (selection && (selection.type !== "standard" || selection.optionSelections?.length)) return null;
  const menu = getCartRestaurantMenu(item.restaurantId);
  const found = menu ? findCartMenuItem(menu, item.itemId) : null;
  return found && "variants" in found ? (found as MenuItem) : null;
}

export function orderSizeChoices(item: CartItem): { item: MenuItem; sizes: ItemVariant[]; current?: ItemVariant } | null {
  const source = sourceOf(item);
  if (!source) return null;
  const sizes = personalSizes(source, recipeSizes(source, item.variantId ?? source.defaultVariantId), item.variantId ?? source.defaultVariantId);
  if (sizes.length < 2) return null;
  return { item: source, sizes, current: sizes.find((size) => size.id === (item.variantId ?? source.defaultVariantId)) };
}

export function withSize(item: CartItem, source: MenuItem, variant: ItemVariant): Partial<CartItem> {
  return buildStandardCartItemPayload({ item: source, selectedVariant: variant, quantity: item.quantity, nutritionPerItem: resolveMenuItemVariantNutrition(source, variant) }) as Partial<CartItem>;
}

export const sizeText = (label: string) => label.trim().replace(/\bCt\b/g, "ct");
