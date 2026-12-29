import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { ALL_RESTAURANTS } from "@/lib/native/savedLibrary";
import type { RestaurantIndexEntry } from "@/types/restaurant";

// All, then each restaurant. Newest first always (Tef dropped the sort
// button, 2026-12-14). The chosen chip gets a dark ring; its text stays the same.
export default function SavedFilterBar({ restaurants, restaurantId, onRestaurant }: {
  restaurants: RestaurantIndexEntry[];
  restaurantId: string;
  onRestaurant: (id: string) => void;
}) {
  const pill = (on: boolean) => `relative flex h-[38px] shrink-0 cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-full bg-surface-card text-[15px] font-medium before:absolute before:-inset-y-1 before:inset-x-0 focus-ring ${on ? "shadow-[inset_0_0_0_2px_#0f172a] dark:shadow-[inset_0_0_0_2px_#f8fafc]" : " shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] dark:shadow-[inset_0_0_0_1px_var(--border-hairline)]"}`;
  return (
    <div className="flex h-14 items-center">
      <div role="group" aria-label="Filter by restaurant" data-no-tab-swipe="" className="flex min-w-0 flex-1 gap-2 overflow-x-auto py-1.5 pl-5 pr-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button type="button" aria-pressed={restaurantId === ALL_RESTAURANTS} onClick={() => onRestaurant(ALL_RESTAURANTS)} className={`${pill(restaurantId === ALL_RESTAURANTS)} px-[15px]`}>All</button>
        {restaurants.map((restaurant) => (
          <button key={restaurant.id} type="button" aria-pressed={restaurantId === restaurant.id} onClick={() => onRestaurant(restaurant.id)} className={`${pill(restaurantId === restaurant.id)} pl-2 pr-[13px]`}>
            <NativeRestaurantLogo src={restaurant.logo} size={22} />
            {restaurant.name}
          </button>
        ))}
      </div>
    </div>
  );
}
