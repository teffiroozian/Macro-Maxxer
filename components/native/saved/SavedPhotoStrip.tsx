import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCartItemImagePresentation } from "@/lib/cart/cartItemLookup";
import { brandCoverColor } from "@/lib/native/brandColors";
import type { CartItem } from "@/types/cart";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { coverItems } from "./SavedCover";

const MAX = 4;

// A row of small photos for an order (Saved › Recents, design T1, Tef 2026-12-14).
// Past four, the last tile counts the rest.
export default function SavedPhotoStrip({ items, restaurants, className = "" }: { items: CartItem[]; restaurants: RestaurantIndexEntry[]; className?: string }) {
  const photos = coverItems(items);
  const shown = photos.slice(0, MAX);
  const total = items.reduce((sum, item) => sum + Math.max(1, item.quantity), 0);
  const before = shown.slice(0, MAX - 1).reduce((sum, item) => sum + Math.max(1, item.quantity), 0);
  const rest = total - before;
  const counted = photos.length > MAX || total > shown.reduce((sum, item) => sum + Math.max(1, item.quantity), 0);
  return (
    <span aria-hidden="true" className={`flex gap-1.5 ${className}`}>
      {shown.map((item, index) => {
        const color = brandCoverColor(item.restaurantId, restaurants.find((r) => r.id === item.restaurantId)?.coverColor);
        const last = counted && index === shown.length - 1 && shown.length === MAX;
        return (
          <span key={`${item.id}-${index}`} className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl" style={{ backgroundColor: color }}>
            <RestaurantItemImage src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} fallbackClassName="object-contain" containerClassName="flex size-[42px] items-center justify-center overflow-hidden" />
            {last ? <span className="absolute inset-0 flex items-center justify-center bg-slate-900/50 font-heading text-sm font-bold text-white">+{rest}</span> : null}
          </span>
        );
      })}
    </span>
  );
}
