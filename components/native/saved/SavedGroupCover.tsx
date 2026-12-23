import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCartItemImagePresentation } from "@/lib/cart/cartItemLookup";
import { brandCoverColor } from "@/lib/native/brandColors";
import type { CartItem } from "@/types/cart";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { coverItems } from "./SavedCover";

const BIG = 3;
const SMALL = 3;

function Photo({ item, className }: { item: CartItem; className: string }) {
  return (
    <RestaurantItemImage src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} fallbackClassName="object-contain"
      containerClassName={`flex items-center justify-center overflow-hidden ${className}`} />
  );
}

// Saved meal / order cover, design B (Tef, 2026-12-14): the meal's photos
// grouped on one panel in the first restaurant's color, at most 3 large.
// The rest go in a chip of small round photos along the bottom, below the
// large ones so nothing covers them.
export default function SavedGroupCover({ items, restaurants, className = "" }: { items: CartItem[]; restaurants: RestaurantIndexEntry[]; className?: string }) {
  const photos = coverItems(items);
  const first = items[0]?.restaurantId ?? "";
  const color = brandCoverColor(first, restaurants.find((r) => r.id === first)?.coverColor);
  const big = photos.slice(0, BIG);
  const rest = photos.slice(BIG);
  // Counts every item past the large photos, quantities and photo-less items included.
  const total = items.reduce((sum, item) => sum + Math.max(1, item.quantity), 0);
  const shownCount = big.reduce((sum, item) => sum + Math.max(1, item.quantity), 0);
  const more = Math.max(0, total - shownCount);
  // One item fills the panel like a menu photo, so it reads as the meal itself.
  const size = big.length === 1 && !more ? "h-[104%] aspect-square" : big.length === 1 ? "size-[150px]" : big.length === 2 ? "size-[132px]" : more ? "size-[100px]" : "size-[112px]";
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ backgroundColor: color }} aria-hidden="true">
      <div className={`absolute inset-x-0 top-0 flex items-center justify-center ${more ? "bottom-[54px] pt-3" : "bottom-0"}`}>
        {big.map((item, index) => (
          <Photo key={`${item.id}-${index}`} item={item} className={`${size} shrink-0 ${index ? "-ml-3" : ""} ${index % 2 ? "translate-y-1.5" : ""}`} />
        ))}
      </div>
      {more ? (
        <span className="absolute bottom-3 left-3.5 flex h-[38px] items-center gap-2 rounded-full bg-white/95 pl-1 pr-3 text-[13px] font-bold text-slate-900">
          {rest.length ? (
            <span className="flex">
              {rest.slice(0, SMALL).map((item, index) => (
                <span key={`${item.id}-${index}`} className={`flex size-[30px] items-center justify-center overflow-hidden rounded-full border-2 border-white ${index ? "-ml-2.5" : ""}`} style={{ backgroundColor: color }}>
                  <Photo item={item} className="size-[24px]" />
                </span>
              ))}
            </span>
          ) : null}
          + {more} more
        </span>
      ) : null}
    </div>
  );
}
