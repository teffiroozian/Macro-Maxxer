import { Ellipsis, Plus } from "lucide-react";
import type { SavedMeal } from "@/lib/native/homeCollections";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import SavedMacros from "./SavedMacros";
import SavedCover from "./SavedCover";
import SavedPlace from "./SavedPlace";
import { addCircle, card, muted } from "./savedStyles";

// One saved meal card for Home's carousel and the Saved tab (Tef, 2026-12-14).
// Tap puts the meal in the order and opens the restaurant, + only adds it,
// the 3 dots hold Rename, Edit, Duplicate and Delete.
export default function SavedMealCard({ meal, restaurants, onOpen, onMenu, onAdd, coverClassName = "h-[190px]", className = "" }: {
  meal: SavedMeal;
  restaurants: RestaurantIndexEntry[];
  onOpen: () => void;
  onMenu: () => void;
  onAdd: () => void;
  coverClassName?: string;
  className?: string;
}) {
  return (
    <article className={`relative overflow-hidden rounded-[28px] ${card} ${className}`}>
      <button type="button" aria-label={`Open ${meal.name}`} onClick={onOpen} className="block w-full cursor-pointer rounded-[28px] text-left active:bg-slate-50 dark:active:bg-surface-hover focus-ring">
        <SavedCover items={meal.items} restaurants={restaurants} className={`${coverClassName} w-full`} />
        <span className="block px-[18px] pb-[18px] pt-4">
          <span className="block truncate font-heading text-lg font-bold leading-6 tracking-[-0.02em]">{meal.name}</span>
          <SavedPlace items={meal.items} restaurants={restaurants} withCount className={`mt-1 text-sm ${muted}`} />
          <SavedMacros items={meal.items} size="m" align="left" className="mt-4 pr-[52px]" />
        </span>
      </button>
      <button type="button" aria-label={`More for ${meal.name}`} onClick={onMenu} className="absolute right-2.5 top-2.5 flex size-11 cursor-pointer items-center justify-center rounded-full active:opacity-80 focus-ring">
        <span className="flex size-9 items-center justify-center rounded-full bg-white/90 text-slate-900"><Ellipsis size={19} strokeWidth={2.4} aria-hidden="true" /></span>
      </button>
      <button type="button" aria-label={`Add ${meal.name} to order`} onClick={onAdd} className="absolute bottom-3.5 right-3 flex size-11 cursor-pointer items-center justify-center rounded-full active:opacity-80 focus-ring">
        <span className={`size-11 ${addCircle}`}><Plus size={20} strokeWidth={2.8} aria-hidden="true" /></span>
      </button>
    </article>
  );
}
