"use client";
import { useState } from "react";
import Link from "@/components/native/NativeLink";
import { ChevronRight, Minus, Plus } from "lucide-react";
import Button from "@/components/native/kit/Button";
import { ContentSheet } from "@/components/native/kit/Sheet";
import type { NativeRestaurantSummary } from "@/lib/restaurants/useNativeRecentRestaurants";
import NativeFavoritesReorderList from "./NativeFavoritesReorderList";
import NativeRestaurantLogo from "./NativeRestaurantLogo";

export type FavoritesSheetMode = "all" | "edit";

const listCard = "rounded-3xl border border-black/8 bg-surface-card shadow-elev-2 dark:border-hairline";

export default function NativeFavoritesSheet({ mode, favorites, others, onMode, onToggle, onMove, onClose }: {
  mode: FavoritesSheetMode;
  favorites: NativeRestaurantSummary[];
  others: NativeRestaurantSummary[];
  onMode: (mode: FavoritesSheetMode) => void;
  onToggle: (id: string) => void;
  onMove: (id: string, targetId: string) => void;
  onClose: () => void;
}) {
  const editing = mode === "edit";
  // Changes save as you make them, so there is one way out: Done. It goes back to the list when that is
  // where Edit was tapped, else it closes.
  const [startedIn] = useState(mode);
  const done = () => (startedIn === "all" && favorites.length ? onMode("all") : onClose());
  return (
    <ContentSheet
      title={editing ? "Edit favorites" : "Favorites"}
      tall
      onClose={onClose}
      extra={<Button kind="text" onClick={editing ? done : () => onMode("edit")} className="text-base">{editing ? "Done" : "Edit"}</Button>}
    >
      <div>
        {editing ? (
          <>
            {favorites.length ? (
              <>
                <p id="native-favorites-hint" className="text-[15px] leading-5 text-slate-600 dark:text-slate-300">Drag to reorder. Home uses this order.</p>
                <NativeFavoritesReorderList
                  favorites={favorites}
                  className={`mt-3.5 ${listCard}`}
                  onMove={onMove}
                  renderRemove={(restaurant) => (
                    <button type="button" onClick={() => onToggle(restaurant.id)} aria-label={`Remove ${restaurant.name} from favorites`} className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-ring">
                      <span className="flex size-6 items-center justify-center rounded-full bg-error text-white"><Minus size={14} strokeWidth={3.4} aria-hidden="true" /></span>
                    </button>
                  )}
                />
              </>
            ) : null}
            {others.length ? (
              <>
                <h3 className={`text-lg font-bold ${favorites.length ? "mt-[22px]" : "mt-1"}`}>{favorites.length ? "Add a restaurant" : "Pick your favorites"}</h3>
                <ul className={`mt-3 overflow-hidden ${listCard}`}>
                  {others.map((restaurant, index) => (
                    <li key={restaurant.id} className={index ? "border-t border-slate-200 dark:border-divider" : ""}>
                      <button type="button" onClick={() => onToggle(restaurant.id)} aria-label={`Add ${restaurant.name} to favorites`} className="flex h-14 w-full cursor-pointer items-center px-1.5 text-left active:bg-slate-50 dark:active:bg-surface-hover focus-ring">
                        <span className="flex size-11 shrink-0 items-center justify-center"><span className="flex size-6 items-center justify-center rounded-full bg-accent-strong text-white dark:bg-accent-strong dark:text-white"><Plus size={14} strokeWidth={3.4} aria-hidden="true" /></span></span>
                        <NativeRestaurantLogo src={restaurant.logo} size={40} />
                        <span className="min-w-0 flex-1 truncate px-3 text-base font-semibold">{restaurant.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : (
          <ul className={`mt-1 overflow-hidden ${listCard}`}>
            {favorites.map((restaurant, index) => (
              <li key={restaurant.id} className={index ? "border-t border-slate-200 dark:border-divider" : ""}>
                <Link href={`/restaurant/${restaurant.id}`} className="flex h-[68px] items-center gap-3 px-3.5 active:bg-slate-50 dark:active:bg-surface-hover focus-ring">
                  <NativeRestaurantLogo src={restaurant.logo} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold">{restaurant.name}</span>
                    {restaurant.itemCount ? <span className="block text-[13px] text-slate-500 dark:text-slate-400">{restaurant.itemCount} items</span> : null}
                  </span>
                  <ChevronRight size={18} strokeWidth={2.4} className="shrink-0 text-slate-400" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ContentSheet>
  );
}
