import { ChevronRight } from "lucide-react";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import type { ServingRestaurant } from "@/lib/native/searchResults";
import type { RestaurantIndexEntry } from "@/types/restaurant";

// A restaurant with matching items: how many, and a peek at two of them.
export default function NativeServingRow({ serving, query, onSelect }: { serving: ServingRestaurant; query: string; onSelect: (r: RestaurantIndexEntry) => void }) {
  const { restaurant, count, photos } = serving;
  const label = `${count} ${query} ${count === 1 ? "item" : "items"}`;
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(restaurant)}
        aria-label={`${restaurant.name}, ${label}`}
        className="flex h-[72px] w-full cursor-pointer items-center gap-3.5 rounded-3xl border border-black/8 bg-surface-card pl-3.5 pr-4 text-left shadow-elev-2 transition-transform duration-[120ms] active:scale-[.99] motion-reduce:transition-none motion-reduce:active:scale-100 dark:border-hairline focus-ring"
      >
        <span className="flex"><NativeRestaurantLogo src={restaurant.logo} size={46} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold text-slate-900 dark:text-slate-50">{restaurant.name}</span>
          <span className="block truncate text-[13px] text-slate-500 dark:text-slate-400">{label}</span>
        </span>
        <span className="flex shrink-0 gap-1" aria-hidden="true">
          {photos.map((photo) => (
            <RestaurantItemImage key={photo.src} src={photo.src} alt="" imagePresentation={photo.imagePresentation} containerClassName="size-10 overflow-hidden rounded-xl bg-slate-100 dark:bg-surface-hover" />
          ))}
        </span>
        <ChevronRight size={17} strokeWidth={2.4} className="shrink-0 text-slate-400" aria-hidden="true" />
      </button>
    </li>
  );
}
