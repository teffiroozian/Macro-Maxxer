export function getOrderCountLabel(count: number) {
  return count === 0 ? "Order" : `Order, ${count} ${count === 1 ? "item" : "items"}`;
}

export function getOrderCountDigit(count: number) {
  return count <= 0 ? "" : count >= 10 ? "9+" : String(count);
}

export function getActiveNativeDestination(pathname: string) {
  if (pathname === "/") return "home";
  // Restaurants live inside Search now, so a restaurant page keeps Search lit.
  if (pathname === "/search" || pathname === "/restaurants" || pathname.startsWith("/restaurant/")) return "search";
  if (pathname === "/saved") return "saved";
  if (pathname === "/cart") return "order";
  return null;
}

// Browser chrome and small viewport changes must not look like a keyboard.
export function isKeyboardViewportReduced(layoutHeight: number, viewportHeight: number) {
  return layoutHeight - viewportHeight > 150;
}
