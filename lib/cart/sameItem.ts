import { formatCartItemName, summarizeItem } from "@/lib/cart/displayLabels";
import { getCartItemCoreMacros } from "@/lib/cart/itemAccessors";
import type { CartItem } from "@/types/cart";

// Two order rows are the same item when a person can't tell them apart: same restaurant,
// item, name, choices and numbers. Each way of adding (menu card, item page, saved meal,
// recent order) makes its own id and may fill optional fields differently, so the id and
// the raw payload can't answer this.
export function cartItemSignature(item: CartItem) {
  const macros = getCartItemCoreMacros(item);
  return [
    item.restaurantId,
    item.itemId,
    formatCartItemName(item),
    summarizeItem(item),
    macros.calories,
    macros.protein,
    macros.carbs,
    macros.totalFat,
  ].join("|");
}

export function findSameCartItemIndex(items: CartItem[], item: CartItem) {
  const byId = items.findIndex((entry) => entry.id === item.id);
  if (byId !== -1) return byId;
  // An item too incomplete to describe (no nutrition) only ever matches by id.
  const signatureOf = (entry: CartItem) => { try { return cartItemSignature(entry); } catch { return null; } };
  const signature = signatureOf(item);
  return signature === null ? -1 : items.findIndex((entry) => signatureOf(entry) === signature);
}

// Undo for an add: takes the added quantities back out. An added item may have merged into
// a row that was already there, so its own id is not always in the order.
export function withoutAdded(current: CartItem[], added: CartItem[]) {
  let rest = current;
  for (const item of added) {
    const index = findSameCartItemIndex(rest, item);
    if (index === -1) continue;
    const left = rest[index].quantity - item.quantity;
    rest = left > 0 ? rest.map((entry, i) => (i === index ? { ...entry, quantity: left } : entry)) : rest.filter((_, i) => i !== index);
  }
  return rest;
}
