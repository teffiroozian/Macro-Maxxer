"use client";
import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, Ellipsis, Plus } from "lucide-react";
import { useCart } from "@/stores/cartStore";
import type { SavedMeal } from "@/lib/native/homeCollections";
import type { CartItem } from "@/types/cart";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import SavedMacros from "./SavedMacros";
import SavedGroupCover from "./SavedGroupCover";
import SavedPlace from "./SavedPlace";
import { addCircle, card, muted } from "./savedStyles";

// One saved meal card for Home's carousel and the Saved tab (Tef, 2026-12-14).
// Tap puts the meal in the order and opens the restaurant, + only adds it,
// the 3 dots hold Rename, Edit, Duplicate and Delete.
export default function SavedMealCard({ meal, ...rest }: Omit<MealCardProps, "title" | "items"> & { meal: SavedMeal }) {
  return <MealCard title={meal.name} items={meal.items} {...rest} />;
}

type MealCardProps = {
  title: string;
  items: CartItem[];
  // Replaces "Restaurant, N items" under the title (a past order's date).
  place?: string;
  restaurants: RestaurantIndexEntry[];
  onOpen: () => void;
  onMenu: () => void;
  onAdd: () => void;
  coverHeight?: string;
  // A past order has no name: the restaurant's logo and name lead, the date and count sit below.
  variant?: "meal" | "order";
  // Orders: the corner button saves the order as a meal (no three dots; Tef, 2026-12-15). Filled once saved.
  saved?: boolean;
  className?: string;
};

// The card itself, also used for Home's Previous orders.
export function MealCard({ title, items, place, restaurants, onOpen, onMenu, onAdd, coverHeight = "190px", variant = "meal", saved = false, className = "" }: MealCardProps) {
  return (
    <article className={`relative overflow-hidden rounded-[28px] ${card} ${className}`} style={{ ["--cover-h" as string]: coverHeight }}>
      <button type="button" aria-label={`Open ${title}`} onClick={onOpen} className="block w-full cursor-pointer rounded-[28px] text-left active:bg-slate-50 dark:active:bg-surface-hover focus-ring">
        <SavedGroupCover items={items} restaurants={restaurants} className="h-[var(--cover-h)] w-full" />
        <span className="block px-[18px] pb-[18px] pt-4">
          {variant === "order" ? (
            <>
              <SavedPlace items={items} restaurants={restaurants} size={24} className="gap-2 pr-12 font-heading text-lg font-bold leading-6 tracking-[-0.02em]" />
              <span className={`mt-1 block truncate pr-12 text-sm ${muted}`}>{place}</span>
            </>
          ) : (
            <>
              <span className="block truncate pr-12 font-heading text-lg font-bold leading-6 tracking-[-0.02em]">{title}</span>
              <SavedPlace items={items} restaurants={restaurants} withCount label={place} className={`mt-1 pr-12 text-sm ${muted}`} />
            </>
          )}
          <SavedMacros items={items} size="m" align="left" className="mt-4" />
        </span>
      </button>
      <button type="button" aria-label={variant === "order" ? (saved ? `${title} is saved as a meal` : `Save ${title} as a meal`) : `More for ${title}`} onClick={onMenu} className="absolute right-2.5 top-2.5 flex size-11 cursor-pointer items-center justify-center rounded-full active:opacity-80 focus-ring">
        <span className="flex size-9 items-center justify-center rounded-full bg-white/90 text-slate-900">{variant === "order" ? <Bookmark size={17} strokeWidth={2.4} fill={saved ? "currentColor" : "none"} aria-hidden="true" /> : <Ellipsis size={19} strokeWidth={2.4} aria-hidden="true" />}</span>
      </button>
      <AddButton title={title} onAdd={onAdd} />
    </article>
  );
}

// The + of a saved meal or recent order. Once the order has grown it turns into a dark check for a
// moment, so the add is seen (Tef, 2026-12-15). Nothing changes if the add did not go through.
function AddButton({ title, onAdd }: { title: string; onAdd: () => void }) {
  const { items } = useCart();
  const total = items.reduce((sum, item) => sum + item.quantity, 0);
  const live = useRef(total);
  const timers = useRef<number[]>([]);
  const [done, setDone] = useState(false);
  useEffect(() => { live.current = total; }, [total]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const add = () => {
    const before = live.current;
    onAdd();
    timers.current.push(window.setTimeout(() => {
      if (live.current <= before) return;
      setDone(true);
      timers.current.push(window.setTimeout(() => setDone(false), 1600));
    }, 60));
  };
  return (
    <button type="button" aria-label={done ? `${title} added to order` : `Add ${title} to order`} onClick={add} style={{ top: "calc(var(--cover-h) + 14px)" }} className="absolute right-3 flex size-11 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 active:scale-90 focus-ring motion-reduce:transition-none">
      <span key={done ? "done" : "add"} className={`size-11 ${done ? "native-add-done flex items-center justify-center rounded-full bg-slate-900 text-white dark:bg-slate-50 dark:text-slate-900" : addCircle}`}>
        {done ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : <Plus size={20} strokeWidth={2.8} aria-hidden="true" />}
      </span>
    </button>
  );
}
