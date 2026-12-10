"use client";
import { useCallback, useState } from "react";
import NativeFavoritesSheet, { type FavoritesSheetMode } from "@/components/native/restaurants/NativeFavoritesSheet";
import NativeFavoritesSection from "@/components/native/restaurants/NativeFavoritesSection";
import { useFavoriteRestaurants } from "@/hooks/useHomeCollections";
import { sortRestaurants } from "@/lib/native/restaurantDirectory";
import type { RestaurantIndexEntry } from "@/types/restaurant";

// Favorites row, shared with Search (NativeFavoritesSection).
export default function FavoriteRestaurants({ restaurants, itemCounts }: {
  restaurants: RestaurantIndexEntry[];
  itemCounts: Record<string, number>;
}) {
  const { favorites, toggle, move } = useFavoriteRestaurants();
  const [sheet, setSheet] = useState<FavoritesSheetMode | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const summaries = sortRestaurants(restaurants.map((r) => ({ id: r.id, name: r.name, logo: r.logo, itemCount: itemCounts[r.id] ?? 0 })));
  const picks = favorites.flatMap((id) => summaries.find((r) => r.id === id) ?? []);
  const others = summaries.filter((r) => !favorites.includes(r.id));

  return (
    <section className="mt-4">
      <NativeFavoritesSection favorites={picks} onSeeAll={() => setSheet("all")} onEdit={() => setSheet("edit")} />
      {sheet ? <NativeFavoritesSheet mode={sheet} favorites={picks} others={others} onMode={setSheet} onToggle={toggle} onMove={move} onClose={closeSheet} /> : null}
    </section>
  );
}
