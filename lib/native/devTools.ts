// Developer page (Profile, hidden; audit A3.6/3.7 walk-through). Puts the app
// into known states for checking screens, and always keeps a copy of the
// phone's own data first so "Restore my data" puts it back exactly.
import { buildStandardCartItemPayload } from "@/lib/cart/standardItemConfiguration";
import { serializeCartItems, CART_STORAGE_KEY } from "@/lib/cart/persistence";
import { isStandaloneMenuItem } from "@/lib/menuItemCalculations";
import { FAVORITES_KEY, ORDER_HISTORY_KEY, SAVED_ITEMS_KEY, SAVED_MEALS_KEY, serializeEntries } from "@/lib/native/homeCollections";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { getRestaurantData } from "@/lib/restaurants";
import type { CartItem } from "@/types/cart";

export const ONBOARDED_KEY = "macro-maxxer:onboarded";
export const DEV_UNLOCK_KEY = "macro-maxxer:developer";
const BACKUP_KEY = "macro-maxxer:developer-backup";
// Never part of a backup or a reset: the backup itself and the unlock.
const KEEP = new Set([BACKUP_KEY, DEV_UNLOCK_KEY]);

// Shown without the unlock while running `npm run dev:ios`.
export const devPageAlwaysOn = process.env.NODE_ENV !== "production";

export const hasBackup = () => { try { return localStorage.getItem(BACKUP_KEY) !== null; } catch { return false; } };

function appKeys() {
  return Object.keys(localStorage).filter((key) => !KEEP.has(key));
}

// The first sample or reset saves the phone's data; later ones keep that copy.
function backUp() {
  if (hasBackup()) return;
  localStorage.setItem(BACKUP_KEY, JSON.stringify(Object.fromEntries(appKeys().map((key) => [key, localStorage.getItem(key)]))));
}

function clearApp() {
  for (const key of appKeys()) localStorage.removeItem(key);
}

export function restoreBackup() {
  const raw = localStorage.getItem(BACKUP_KEY);
  if (raw === null) return;
  clearApp();
  for (const [key, value] of Object.entries(JSON.parse(raw) as Record<string, string>)) localStorage.setItem(key, value);
  localStorage.removeItem(BACKUP_KEY);
}

export function replayOnboarding() {
  localStorage.removeItem(ONBOARDED_KEY);
}

// A fresh install that skipped onboarding: no order, nothing saved.
export function loadEmptyState() {
  backUp();
  clearApp();
  localStorage.setItem(ONBOARDED_KEY, String(Date.now()));
}

// A restaurant's top-protein single servings (200-900 cal, so no party packs), as cart items.
async function topItems(restaurantId: string, count: number): Promise<CartItem[]> {
  const data = await getRestaurantData(restaurantId);
  if (!data) return [];
  return data.items
    .filter((item) => isStandaloneMenuItem(item) && (item.nutrition?.calories ?? 0) >= 200 && (item.nutrition?.calories ?? 0) <= 900)
    .sort((a, b) => (b.nutrition?.protein ?? 0) - (a.nutrition?.protein ?? 0))
    .slice(0, count)
    .map((item) => {
      // The size a menu card adds, so a sample item and a quick add count as the same item.
      const selectedVariant = item.variants?.find((variant) => variant.id === item.defaultVariantId) ?? item.variants?.[0];
      return {
        id: crypto.randomUUID(),
        restaurantId,
        itemId: item.id ?? item.name,
        ...buildStandardCartItemPayload({ item, selectedVariant, quantity: 1, nutritionPerItem: resolveMenuItemVariantNutrition(item, selectedVariant) }),
      };
    });
}

const DAY = 86_400_000;

// A regular user: 4 favorites, a 2-item order, 3 saved meals, 4 saved items
// and 6 past orders over the last few weeks.
export async function loadSampleState() {
  const [cfa, wendys, cava, canes] = await Promise.all([topItems("chickfila", 4), topItems("wendys", 3), topItems("cava", 2), topItems("canes", 2)]);
  backUp();
  clearApp();
  const now = Date.now();
  const copy = (item: CartItem) => ({ ...item, id: crypto.randomUUID() });
  const meal = (name: string, items: CartItem[], age: number) => ({ id: crypto.randomUUID(), name, savedAt: now - age, items: items.map(copy) });
  localStorage.setItem(ONBOARDED_KEY, String(now));
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(["chickfila", "chipotle", "wendys", "cava"]));
  localStorage.setItem(CART_STORAGE_KEY, serializeCartItems(cfa.slice(0, 2).map(copy)));
  localStorage.setItem(SAVED_MEALS_KEY, serializeEntries([
    meal("Post-gym lunch", cfa.slice(0, 2), DAY),
    meal("Late night", wendys.slice(0, 2), 4 * DAY),
    meal("Office bowl", cava.slice(0, 1), 9 * DAY),
  ]));
  localStorage.setItem(SAVED_ITEMS_KEY, serializeEntries([...cfa.slice(2, 4), wendys[2], canes[0]].filter(Boolean).map((item, i) => ({ id: crypto.randomUUID(), savedAt: now - i * 2 * DAY, item: copy(item) }))));
  localStorage.setItem(ORDER_HISTORY_KEY, serializeEntries([
    [cfa[0], cfa[1]], [wendys[0]], [cava[0], cava[1]], [canes[0], canes[1]], [cfa[2]], [wendys[1], wendys[2]],
  ].map((items, i) => ({ id: crypto.randomUUID(), placedAt: now - (i * 3 + 1) * DAY, items: items.filter(Boolean).map(copy) })).filter((order) => order.items.length)));
}
