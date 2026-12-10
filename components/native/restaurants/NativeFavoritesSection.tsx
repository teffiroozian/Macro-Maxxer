import Link from "@/components/native/NativeLink";
import { ChevronRight, Plus } from "lucide-react";
import type { NativeRestaurantSummary } from "@/lib/restaurants/useNativeRecentRestaurants";
import NativeRestaurantLogo from "./NativeRestaurantLogo";

// Favorites row, the same on Home and Search. The title opens the full list,
// which holds Edit; with none picked yet the empty card opens straight to Edit.
// The parent gives the 18px side padding; the row scrolls edge to edge.
export default function NativeFavoritesSection({ favorites, onSeeAll, onEdit }: {
  favorites: NativeRestaurantSummary[];
  onSeeAll: () => void;
  onEdit: () => void;
}) {
  if (!favorites.length) return (
    <section>
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Favorites</h2>
      <button type="button" onClick={onEdit} className="mt-1 block w-full cursor-pointer rounded-[28px] border border-black/8 bg-surface-card px-3 pb-[18px] pt-4 shadow-elev-2 active:bg-slate-50 dark:border-hairline dark:active:bg-surface-hover focus-ring">
        <span className="grid grid-cols-4 justify-items-center gap-2" aria-hidden="true">
          {[1, 0.75, 0.5, 0.3].map((opacity, index) => (
            <span key={opacity} style={{ opacity }} className="flex aspect-square w-full max-w-[68px] items-center justify-center rounded-full border-[1.5px] border-dashed border-slate-500 text-slate-500 dark:border-slate-400 dark:text-slate-400">
              {index === 0 ? <Plus size={22} strokeWidth={2} /> : null}
            </span>
          ))}
        </span>
        <span className="mt-3.5 block text-center text-[15px] font-semibold text-slate-600 dark:text-slate-300">Pick your favorite restaurants</span>
      </button>
    </section>
  );
  return (
    <section>
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
        <button type="button" onClick={onSeeAll} aria-label={`Favorites, see all ${favorites.length}`} className="flex h-11 cursor-pointer items-center gap-1.5 px-0.5 active:opacity-80 focus-ring">
          Favorites
          <span className="text-[15px] font-normal text-slate-500 dark:text-slate-400">{favorites.length}</span>
          <ChevronRight size={18} strokeWidth={2.4} className="text-slate-400" aria-hidden="true" />
        </button>
      </h2>
      <ul className="native-home-carousel pt-1.5" style={{ gap: 18, paddingBottom: 10 }}>
        {favorites.map((restaurant) => (
          <li key={restaurant.id} className="w-[76px] shrink-0 snap-start">
            <Link href={`/restaurant/${restaurant.id}`} className="flex flex-col items-center gap-2.5 active:opacity-80 focus-ring">
              <span className="flex rounded-full shadow-elev-2"><NativeRestaurantLogo src={restaurant.logo} size={72} /></span>
              <span className="block w-full truncate text-center text-xs font-semibold text-slate-600 dark:text-slate-300">{restaurant.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
