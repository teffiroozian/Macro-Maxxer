import { brandCoverColor } from "@/lib/native/brandColors";
import type { CartItem } from "@/types/cart";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import SavedPhoto, { leadItem } from "./SavedPhoto";

const MAX_TILES = 4;

// One tile per distinct photographed item (same photo twice shows once).
export function coverItems(items: CartItem[]) {
  const seen = new Set<string>();
  const photographed = items.filter((item) => {
    if (!item.image || seen.has(item.image)) return false;
    seen.add(item.image);
    return true;
  });
  return photographed.length ? photographed : [leadItem(items)].filter(Boolean);
}

// Each photo sits on its restaurant's cover color, like the restaurant page.
function Tile({ item, restaurants, className }: { item: CartItem; restaurants?: RestaurantIndexEntry[]; className: string }) {
  const restaurant = restaurants?.find((entry) => entry.id === item.restaurantId);
  const color = restaurants ? brandCoverColor(item.restaurantId, restaurant?.coverColor) : undefined;
  return (
    <div className={`overflow-hidden ${className}`} style={color ? { backgroundColor: color } : undefined}>
      <SavedPhoto item={item} className={`h-full w-full ${color ? "!bg-transparent" : ""}`} />
    </div>
  );
}

// Meal cover: 1 photo full, 2 side by side, 3 = one large + two stacked,
// 4+ = 2x2 grid with the last tile counting what didn't fit.
export default function SavedCover({ items, restaurants, className, compact = false }: { items: CartItem[]; restaurants?: RestaurantIndexEntry[]; className: string; compact?: boolean }) {
  const all = coverItems(items);
  if (all.length <= 1) return <Tile item={all[0] ?? items[0]} restaurants={restaurants} className={className} />;

  const shown = all.slice(0, MAX_TILES);
  const extra = all.length > MAX_TILES ? all.length - (MAX_TILES - 1) : 0;
  const grid = shown.length === 2
    ? "grid-cols-2 grid-rows-1"
    : "grid-cols-2 grid-rows-2";

  return (
    <div className={`grid ${compact ? "gap-px" : "gap-[2px]"} overflow-hidden bg-white dark:bg-surface-card ${grid} ${className}`}>
      {shown.map((item, index) => {
        const tall = shown.length === 3 && index === 0;
        const last = index === shown.length - 1 && extra > 0;
        return (
          <div key={`${item.id}-${index}`} className={`relative min-h-0 min-w-0 ${tall ? "row-span-2" : ""}`}>
            <Tile item={item} restaurants={restaurants} className="h-full w-full" />
            {last ? (
              <span className={`absolute inset-0 flex items-center justify-center bg-slate-900/45 ${compact ? "text-[13px]" : "text-xl"} font-bold text-white`}>+{extra}</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
