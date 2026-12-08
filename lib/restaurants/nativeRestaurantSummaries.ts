import { getAllRestaurants, getRestaurantData } from "@/lib/restaurants";
import { getCanonicalMenuItemCount } from "@/lib/restaurantMenuCount";
import type { NativeRestaurantSummary } from "./useNativeRecentRestaurants";

// Live restaurants with their item counts, for the native directory in Search.
export async function getNativeRestaurantSummaries(): Promise<NativeRestaurantSummary[]> {
  const live = getAllRestaurants().filter((restaurant) => !restaurant.isComingSoon);
  const menus = await Promise.all(live.map((restaurant) => getRestaurantData(restaurant.id)));
  return menus.flatMap((menu) =>
    menu ? [{ id: menu.id, name: menu.name, logo: menu.logo, itemCount: getCanonicalMenuItemCount(menu.items) }] : [],
  );
}
