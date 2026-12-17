"use client";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import Stepper from "@/components/native/kit/Stepper";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import { card as cardSurface } from "@/components/native/saved/savedStyles";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCartItemImagePresentation } from "@/lib/cart/cartItemLookup";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import SizePill from "@/components/native/restaurant/menu/SizePill";
import { sizeLabel } from "@/lib/native/savedLibrary";
import type { CartItem } from "@/types/cart";

// One item of a saved meal or recent order, drawn like a menu card in list view (Tef, 2026-12-15):
// same photo, name and macro sizes, stepper top right (the count is what's in the order now).
// card: its own card (meal sheet); otherwise a row inside a card (a restaurant's Saved / Recents page).
export default function MealItemRow({ item, card = false, first = true, count, onAdd, onRemove }: { item: CartItem; card?: boolean; first?: boolean; count: number; onAdd: () => void; onRemove: () => void }) {
  const itemName = formatCartItemName(item);
  const size = sizeLabel(item);
  const n = item.nutritionPerItem;
  const times = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v * item.quantity : NaN);
  return (
    <li className={`relative flex gap-3.5 ${card ? `rounded-3xl p-3 ${cardSurface}` : `py-3 ${first ? "" : "border-t border-slate-100 dark:border-divider"}`}`}>
      <RestaurantItemImage src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} fitFood
        containerClassName={`flex size-[68px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-slate-100 min-[375px]:size-[84px] ${item.image ? "dark:bg-image-placeholder" : "dark:bg-surface-hover"}`}
        fallback={<CutleryIcon className="size-6 text-slate-400" />} />
      <span className="flex min-w-0 flex-1 flex-col pt-px">
        <span className={`line-clamp-2 font-heading text-[15px] font-bold leading-5 tracking-[-0.02em] text-slate-900 dark:text-slate-50 ${count ? "pr-[92px]" : "pr-10"}`}>{item.quantity > 1 ? `${item.quantity}× ` : ""}{itemName}</span>
        {/* The size as the menu cards' grey pill (S1, Tef 2026-12-16); sizes change in Edit. */}
        {size ? <SizePill label={size} className="mt-1" /> : null}
        <MacroStack values={{ calories: times(n?.calories), protein: times(n?.protein), carbs: times(n?.carbs), totalFat: times(n?.totalFat) }} size="s" align="left" className="mt-auto pt-2" />
      </span>
      <span className={`absolute ${card ? "right-2.5 top-2.5" : "right-0 top-2.5"}`}><Stepper name={itemName} count={count} onIncrement={onAdd} onDecrement={onRemove} addLabel={`Add ${itemName}`} /></span>
    </li>
  );
}
