// CENTRAL PLACE FOR CART INFO

"use client";

import { useMemo, useSyncExternalStore } from "react";
import { buildCartMacroTotals, hasPartialCartNutritionData } from "@/lib/cart/nutrition";
import { CART_STORAGE_KEY, deserializeCartItems, serializeCartItems } from "@/lib/cart/persistence";
import type { CartItem, CartState } from "@/types/cart";
import { findSameCartItemIndex } from "@/lib/cart/sameItem";
import { hapticLight, hapticSuccess } from "@/lib/native/haptics";
import { loadImportedMenus } from "@/lib/restaurantImports/catalog";
export type { CartItem, CartMacros, CartState } from "@/types/cart";

let cartState: CartState = {
  items: [],
  lastAddedItemId: null,
  lastAddedAt: null,
  lastAddedEventId: null,
  lastAddedPreviewDismissedEventId: null,
};

// SSR and the client's hydration pass must see the same immutable snapshot.
// Local storage is intentionally applied only after React subscribes.
const serverCartSnapshot: CartState = {
  items: [],
  lastAddedItemId: null,
  lastAddedAt: null,
  lastAddedEventId: null,
  lastAddedPreviewDismissedEventId: null,
};

let hasHydratedFromStorage = false;

const persistCartItems = () => {
  if (typeof window === "undefined" || !hasHydratedFromStorage) return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, serializeCartItems(cartState.items));
  } catch {
    // Storage may be unavailable in private browsing or under a strict quota.
    // The in-memory cart should continue to work in that case.
  }
};

const hydrateCartFromStorage = () => {
  if (hasHydratedFromStorage) return;
  hasHydratedFromStorage = true;
  if (typeof window === "undefined") return;

  try {
    const serialized = window.localStorage.getItem(CART_STORAGE_KEY);
    if (serialized === null) return;
    const items = deserializeCartItems(serialized);
    if (items === null) return;

    cartState = {
      ...cartState,
      items,
      // Preview state is intentionally session-only. A restored cart should
      // not reopen the just-added drawer after a reload.
      lastAddedItemId: null,
      lastAddedAt: null,
      lastAddedEventId: null,
      lastAddedPreviewDismissedEventId: null,
    };
    ensureCartMenus();
  } catch {
    // Leave the current in-memory state intact if storage cannot be read.
  }
};

// On the website, imported restaurant menus load on demand. Cart details
// (customizations, breakdowns, images) read them synchronously, so load the
// menus the cart needs and refresh the cart once they arrive. Copying the
// items gives every memoized lookup a new input to recompute from.
const ensureCartMenus = () => {
  if (typeof window === "undefined") return;
  void loadImportedMenus(cartState.items.map((item) => item.restaurantId)).then((arrived) => {
    if (!arrived) return;
    cartState = { ...cartState, items: cartState.items.map((item) => ({ ...item })) };
    notify();
  });
};

// store all components listening to cart changes
const listeners = new Set<() => void>();

// tells all those components change has been made to cart
const notify = () => {
  for (const listener of listeners) {
    listener();
  }
};

const onCartStorage = (event: StorageEvent) => {
  if (event.key !== CART_STORAGE_KEY) return;
  const items = event.newValue === null ? [] : deserializeCartItems(event.newValue);
  if (items === null) return;
  cartState = {
    ...cartState,
    items,
    lastAddedItemId: null,
    lastAddedAt: null,
    lastAddedEventId: null,
    lastAddedPreviewDismissedEventId: null,
  };
  notify();
  ensureCartMenus();
};

// updates the cart when changes are made and calls notify
const getNextLastAddedEventId = (prev: CartState) => (prev.lastAddedEventId ?? 0) + 1;

const setCartState = (updater: (prev: CartState) => CartState) => {
  // A user action can happen before React installs the first subscription.
  // Read saved data first so the initial empty state can never overwrite it.
  hydrateCartFromStorage();
  const next = updater(cartState);
  const recent = next.items.find((item) => item.id === next.lastAddedItemId && item.quantity > 0);
  cartState = recent ? next : { ...next, lastAddedItemId: null, lastAddedAt: null, lastAddedEventId: null, lastAddedPreviewDismissedEventId: null };
  persistCartItems();
  notify();
  ensureCartMenus();
};

// lets React components subscribe to the cart store
const subscribe = (listener: () => void) => {
  const isFirstListener = listeners.size === 0;
  listeners.add(listener);
  hydrateCartFromStorage();
  if (isFirstListener && typeof window !== "undefined") window.addEventListener("storage", onCartStorage);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") window.removeEventListener("storage", onCartStorage);
  };
};

// returns current cartState
const getSnapshot = () => cartState;

// cart nutrition totals are calculated in lib/cart/nutrition.ts.
const computeTotals = buildCartMacroTotals;
const computeHasPartialNutritionData = hasPartialCartNutritionData;

// add item
const addItem = (item: CartItem) => {
  if (!item.id || !Number.isFinite(item.quantity) || item.quantity <= 0) return;
  hapticSuccess();
  setCartState((prev) => {
    // checks for existing items in the cart
    const existingIndex = findSameCartItemIndex(prev.items, item);

    // if it doesn't exist add as new item
    if (existingIndex === -1) {
      return {
        ...prev,
        items: [...prev.items, item],
        lastAddedItemId: item.id,
        lastAddedAt: Date.now(),
        lastAddedEventId: getNextLastAddedEventId(prev),
      };
    }

    const updatedItems = [...prev.items];
    const existingItem = updatedItems[existingIndex];

    // if it exists increase the quantity
    updatedItems[existingIndex] = {
      ...existingItem,
      quantity: existingItem.quantity + item.quantity,
    };

    const updatedItem = updatedItems[existingIndex];

    return {
      ...prev,
      items: updatedItems,
      lastAddedItemId: updatedItem.id,
      lastAddedAt: Date.now(),
      lastAddedEventId: getNextLastAddedEventId(prev),
    };
  });
};

// remove item 
const removeItem = (id: string) => {
  hapticLight();
  setCartState((prev) => {
    const isRemovingLastAddedItem = prev.lastAddedItemId === id;

    return {
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
      lastAddedItemId: isRemovingLastAddedItem ? null : prev.lastAddedItemId,
      lastAddedAt: isRemovingLastAddedItem ? null : prev.lastAddedAt,
      lastAddedEventId: isRemovingLastAddedItem ? null : prev.lastAddedEventId,
      lastAddedPreviewDismissedEventId: isRemovingLastAddedItem ? null : prev.lastAddedPreviewDismissedEventId,
    };
  });
};

// update quantity
const updateQuantity = (id: string, quantity: number, options?: { markAsJustAdded?: boolean }) => {
  if (quantity <= 0) {
    removeItem(id);
    return;
  }
  hapticLight();
  setCartState((prev) => {
    const markAdded = options?.markAsJustAdded === true && quantity > (prev.items.find((item) => item.id === id)?.quantity ?? Infinity);
    let matched = false;
    // if id matches, return a copy with new quantity
    const items = prev.items.map((item) => {
      if (item.id !== id) return item;
      matched = true;
      return { ...item, quantity };
    });

    if (!matched) {
      return { ...prev, items };
    }

    return {
      ...prev,
      items,
      lastAddedItemId: markAdded ? id : prev.lastAddedItemId,
      lastAddedAt: markAdded ? Date.now() : prev.lastAddedAt,
      lastAddedEventId: markAdded ? getNextLastAddedEventId(prev) : prev.lastAddedEventId,
    };
  });
};

// updates customziation to an item
const updateItem = (
  id: string,
  // don't touch id or restaurantId
  updates: Partial<Omit<CartItem, "id" | "restaurantId">>,
  options?: { markAsJustAdded?: boolean }
) => {
  setCartState((prev) => {
    const markAdded = options?.markAsJustAdded === true && (updates.quantity ?? 0) > (prev.items.find((item) => item.id === id)?.quantity ?? Infinity);
    let updatedItem: CartItem | null = null;
    const items = prev.items.map((item) => {
      if (item.id !== id) return item;

      updatedItem = {
        ...item,
        ...updates,
      };
      return updatedItem;
    });

    if (!updatedItem) {
      return {
        ...prev,
        items,
      };
    }

    return {
      ...prev,
      items,
      lastAddedItemId: markAdded ? id : prev.lastAddedItemId,
      lastAddedAt: markAdded ? Date.now() : prev.lastAddedAt,
      lastAddedEventId: markAdded ? getNextLastAddedEventId(prev) : prev.lastAddedEventId,
    };
  });
};

// empties the cart
const clearCart = () => {
  setCartState((prev) => ({
    ...prev,
    items: [],
    lastAddedItemId: null,
    lastAddedAt: null,
    lastAddedEventId: null,
    lastAddedPreviewDismissedEventId: null,
  }));
};

// Rewrites the cart in one step, for undoing a change. Nothing counts as just
// added, so the preview stays closed.
const changeItems = (change: (items: CartItem[]) => CartItem[]) => {
  setCartState((prev) => ({
    ...prev,
    items: change(prev.items),
    lastAddedItemId: null,
    lastAddedAt: null,
    lastAddedEventId: null,
    lastAddedPreviewDismissedEventId: null,
  }));
};

const dismissLastAddedPreview = () => {
  setCartState((prev) => {
    if (prev.lastAddedEventId === null || prev.lastAddedPreviewDismissedEventId === prev.lastAddedEventId) {
      return prev;
    }

    return {
      ...prev,
      lastAddedItemId: null,
      lastAddedAt: null,
      lastAddedPreviewDismissedEventId: prev.lastAddedEventId,
    };
  });
};

export const __cartStoreTestUtils = {
  getSnapshot,
  getServerSnapshot: () => serverCartSnapshot,
  resetCartState(nextState?: Partial<CartState>) {
    cartState = {
      items: [],
      lastAddedItemId: null,
      lastAddedAt: null,
      lastAddedEventId: null,
      lastAddedPreviewDismissedEventId: null,
      ...nextState,
    };
    notify();
  },
  addItem,
  updateItem,
  removeItem,
  updateQuantity,
  clearCart,
  changeItems,
  dismissLastAddedPreview,
  resetPersistenceForTests() {
    hasHydratedFromStorage = false;
  },
  hydrateCartFromStorage,
};

// Items in the order right now, for code outside React (the fly-to-bag animation).
export const getCartCount = () => getSnapshot().items.reduce((sum, item) => sum + item.quantity, 0);

// public api for the cart store for current cart data and functions to change cart
export const useCart = () => {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => serverCartSnapshot);

  const totals = useMemo(() => computeTotals(state.items), [state.items]);
  const hasPartialNutritionData = useMemo(() => computeHasPartialNutritionData(state.items), [state.items]);
  const lastAddedItem = useMemo(
    () => state.items.find((item) => item.id === state.lastAddedItemId) ?? null,
    [state.items, state.lastAddedItemId],
  );

  return {
    items: state.items,
    totals,
    hasPartialNutritionData,
    lastAddedItem,
    lastAddedAt: state.lastAddedAt,
    lastAddedEventId: state.lastAddedEventId,
    lastAddedPreviewDismissedEventId: state.lastAddedPreviewDismissedEventId,
    dismissLastAddedPreview,
    addItem,
    removeItem,
    updateQuantity,
    updateItem,
    clearCart,
    changeItems,
  };
};
