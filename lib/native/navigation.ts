export function getOrderCountLabel(count: number) {
  return count === 0 ? "Order" : `Order, ${count} ${count === 1 ? "item" : "items"}`;
}

export function getOrderCountDigit(count: number) {
  return count <= 0 ? "" : count >= 10 ? "9+" : String(count);
}

export type NativeDestination = "home" | "search" | "saved" | "profile" | "order";

// A restaurant or item page belongs to the tab it was opened from (Home keeps
// a restaurant opened from Home lit, so tapping Home goes back). With no tab
// to go by, it belongs to Restaurants.
export function getActiveNativeDestination(pathname: string, openedFrom: NativeDestination | null = null): NativeDestination | null {
  if (pathname === "/") return "home";
  if (pathname === "/search" || pathname === "/restaurants") return "search";
  if (pathname.startsWith("/restaurant/")) return openedFrom && openedFrom !== "order" ? openedFrom : "search";
  if (pathname === "/saved") return "saved";
  if (pathname === "/profile") return "profile";
  if (pathname === "/cart") return "order";
  return null;
}

// Browser chrome and small viewport changes must not look like a keyboard.
export function isKeyboardViewportReduced(layoutHeight: number, viewportHeight: number) {
  return layoutHeight - viewportHeight > 150;
}
