"use client";
import { useCallback, useMemo, useState } from "react";
import { useFavoriteRestaurants } from "@/hooks/useHomeCollections";
import { groupByLetter, sortRestaurants } from "@/lib/native/restaurantDirectory";
import { useNativeRecentRestaurants, type NativeRestaurantSummary } from "@/lib/restaurants/useNativeRecentRestaurants";
import NativeFavoritesSection from "./NativeFavoritesSection";
import NativeFavoritesSheet, { type FavoritesSheetMode } from "./NativeFavoritesSheet";
import NativeRecentRestaurants from "./NativeRecentRestaurants";
import NativeRestaurantCard from "./NativeRestaurantCard";

// Every restaurant, the way you browse before searching: favorites, recently
// visited, then A to Z with letter headings. Search shows it while the field is empty.
export default function NativeRestaurantDirectory({ restaurants }: { restaurants: NativeRestaurantSummary[] }) {
  const sorted = useMemo(() => sortRestaurants(restaurants), [restaurants]);
  const groups = useMemo(() => groupByLetter(sorted), [sorted]);
  const recents = useNativeRecentRestaurants(restaurants);
  const { favorites, toggle, move } = useFavoriteRestaurants();
  const [sheet, setSheet] = useState<FavoritesSheetMode | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const picks = favorites.flatMap((id) => sorted.find((restaurant) => restaurant.id === id) ?? []);
  const others = sorted.filter((restaurant) => !favorites.includes(restaurant.id));

  return (
    <>
      <div className="pt-1">
        <div className="px-[18px]">
          <NativeFavoritesSection favorites={picks} onSeeAll={() => setSheet("all")} onEdit={() => setSheet("edit")} />
        </div>
        {recents.length ? <NativeRecentRestaurants recents={recents} /> : null}
      </div>
      {sorted.length ? (
        <section className="pt-3" aria-label="All restaurants">
          <div className="flex h-11 items-center justify-between px-5">
            <h2 className="text-xl font-bold">All restaurants</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400">{sorted.length}, A–Z</span>
          </div>
          {groups.map((group) => (
            <div key={group.letter}>
              {group.letter ? <h3 className="flex h-9 items-end px-6 pb-1 font-heading text-sm font-bold text-slate-500 dark:text-slate-400">{group.letter}</h3> : null}
              <ul className="flex flex-col gap-2.5 px-[18px] py-1">
                {group.restaurants.map((restaurant) => <li key={restaurant.id}><NativeRestaurantCard restaurant={restaurant} favorite={favorites.includes(restaurant.id)} onToggleFavorite={() => toggle(restaurant.id)} /></li>)}
              </ul>
            </div>
          ))}
        </section>
      ) : null}
      {sheet ? <NativeFavoritesSheet mode={sheet} favorites={picks} others={others} onMode={setSheet} onToggle={toggle} onMove={move} onClose={closeSheet} /> : null}
    </>
  );
}
