import { ChevronRight } from "lucide-react";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { card, pressable } from "@/components/native/saved/savedStyles";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import type { ExploreCategory } from "@/lib/native/restaurantMenu";
import type { ItemImagePresentation } from "@/types/menu";
import RestaurantPanel from "./RestaurantPanel";

// Explore the menu: one card per category, two to a line, photo above the
// name so long names fit. Picking one opens that category's own page.
export default function RestaurantCategories({ categories, onPick }: { categories: ExploreCategory[]; onPick: (id: string) => void }) {
  if (categories.length < 2) return null;
  return (
    <RestaurantPanel id="restaurant-categories" section="explore" title="Explore the menu">
      <ExploreGrid items={categories.map(({ id, label, count, photo }) => ({ id, label, count, image: photo?.image, imagePresentation: photo?.imagePresentation }))} onPick={onPick} />
    </RestaurantPanel>
  );
}

export type ExploreCard = { id: string; label: string; count?: number; image?: string; imagePresentation?: ItemImagePresentation };

export function ExploreGrid({ items, onPick }: { items: ExploreCard[]; onPick: (id: string) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5">
      {items.map(({ id, label, count, image, imagePresentation }) => (
        // Cards in a row share the taller one's height; a one-line name sits at the bottom.
        <li key={id} className="flex min-w-0">
          <button type="button" aria-label={count === undefined ? label : `${label}, ${count} ${count === 1 ? "item" : "items"}`} onClick={() => onPick(id)}
            className={`flex h-full w-full cursor-pointer flex-col items-center gap-1 rounded-3xl px-2 pb-3 pt-2 text-center focus-ring ${card} ${pressable}`}>
            <RestaurantItemImage src={image} alt="" imagePresentation={imagePresentation} containerClassName="flex size-[84px] shrink-0 items-center justify-center overflow-hidden rounded-2xl dark:bg-image-placeholder" fallback={<CutleryIcon className="size-7 text-slate-400" />} />
            <span className="mt-auto flex w-full items-center justify-center gap-1">
              <span className="line-clamp-2 min-w-0 font-heading text-[15px] font-bold leading-[18px] tracking-[-0.02em] text-slate-900 dark:text-slate-50">{label}</span>
              <ChevronRight size={15} strokeWidth={2.6} className="shrink-0 text-slate-400" aria-hidden="true" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
