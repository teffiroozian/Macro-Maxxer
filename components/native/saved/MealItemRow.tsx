"use client";
import Stepper from "@/components/native/kit/Stepper";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import SavedPhoto from "@/components/native/saved/SavedPhoto";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import type { CartItem } from "@/types/cart";

// One item of a saved meal or recent order with its own stepper (the count is what's in the
// order now). Shared by the meal sheet and a restaurant's Saved / Recents page.
export default function MealItemRow({ item, first, count, onAdd, onRemove }: { item: CartItem; first: boolean; count: number; onAdd: () => void; onRemove: () => void }) {
  const itemName = formatCartItemName(item);
  const n = item.nutritionPerItem;
  const times = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v * item.quantity : NaN);
  return (
    <li className={`flex items-start gap-3 py-2.5 ${first ? "" : "border-t border-slate-100 dark:border-divider"}`}>
      <SavedPhoto item={item} className="size-12 shrink-0 rounded-[15px]" />
      {/* Stepper on the name's line, so the macros get the full width under it. */}
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span className="line-clamp-2 min-w-0 flex-1 pt-1.5 text-[15px] font-bold leading-[19px]">{item.quantity > 1 ? `${item.quantity}× ` : ""}{itemName}</span>
          <Stepper name={itemName} count={count} onIncrement={onAdd} onDecrement={onRemove} addLabel={`Add ${itemName}`} />
        </span>
        <span className="mt-1.5 block"><MacroStack values={{ calories: times(n?.calories), protein: times(n?.protein), carbs: times(n?.carbs), totalFat: times(n?.totalFat) }} size="s" align="left" /></span>
      </span>
    </li>
  );
}
