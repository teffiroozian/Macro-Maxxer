import type { MenuItem } from "@/types/menu";

// An item to open once its restaurant page has arrived. Continue browsing uses it so a tapped item opens
// over its menu, and swiping the item away lands on the menu instead of Home (Tef, 2026-12-14).
type Pending = { restaurantId: string; item: MenuItem; variantId?: string };
let pending: Pending | null = null;

export function openOnArrival(next: Pending) { pending = next; }
export function takePendingItem(restaurantId: string): Pending | null {
  if (!pending || pending.restaurantId !== restaurantId) return null;
  const found = pending;
  pending = null;
  return found;
}
