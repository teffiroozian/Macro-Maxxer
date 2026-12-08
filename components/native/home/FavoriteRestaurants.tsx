"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import NativeFavoritesSheet, { type FavoritesSheetMode } from "@/components/native/restaurants/NativeFavoritesSheet";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { useFavoriteRestaurants } from "@/hooks/useHomeCollections";
import { sortRestaurants } from "@/lib/native/restaurantDirectory";
import type { RestaurantIndexEntry } from "@/types/restaurant";

// Favorites row. The title opens the full list, which has Edit for removing,
// reordering and adding. With none picked yet it opens straight to Edit.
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
      {picks.length ? (
        <>
          <h2 className="text-xl font-bold text-slate-900">
            <button type="button" onClick={() => setSheet("all")} aria-label={`Favorites, see all ${picks.length}`} className="flex h-11 cursor-pointer items-center gap-1.5 px-0.5 active:opacity-70 focus-ring">
              Favorites
              <span className="text-[15px] font-normal text-slate-500">{picks.length}</span>
              <ChevronRight size={18} strokeWidth={2.4} className="text-slate-400" aria-hidden="true" />
            </button>
          </h2>
          <div className="native-home-carousel">
            {picks.map((r) => (
              <Link key={r.id} href={`/restaurant/${r.id}`} className="flex w-[calc((100%_-_30px)/4)] shrink-0 snap-start flex-col items-center gap-2 active:opacity-70 focus-ring">
                <span className="flex rounded-full shadow-elev-2"><NativeRestaurantLogo src={r.logo} size={72} /></span>
                <span className="block w-full truncate text-center text-xs font-semibold text-slate-600">{r.name}</span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <>
          <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900">Favorites</h2>
          <button type="button" onClick={() => setSheet("edit")} className="block w-full cursor-pointer rounded-[28px] border border-black/8 bg-white px-3 py-4 active:bg-slate-50 focus-ring">
            <span className="grid grid-cols-4 justify-items-center gap-2" aria-hidden="true">
              {[1, 0.75, 0.5, 0.3].map((opacity, index) => (
                <span key={opacity} style={{ opacity }} className="flex size-[68px] items-center justify-center rounded-full border-[1.5px] border-dashed border-slate-500 text-slate-500">
                  {index === 0 ? <Plus size={22} strokeWidth={2} /> : null}
                </span>
              ))}
            </span>
            <span className="mt-3.5 block text-center text-[15px] font-semibold text-slate-600">Pick your favorite restaurants</span>
          </button>
        </>
      )}
      {sheet ? <NativeFavoritesSheet mode={sheet} favorites={picks} others={others} onMode={setSheet} onToggle={toggle} onMove={move} onClose={closeSheet} /> : null}
    </section>
  );
}
