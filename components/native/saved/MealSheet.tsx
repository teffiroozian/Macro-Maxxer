"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Plus, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { kitButtonClass } from "@/components/native/kit/Button";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import { ContentSheet } from "@/components/native/kit/Sheet";
import NutritionSheet from "@/components/native/order/NutritionSheet";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import MealItemRow from "@/components/native/saved/MealItemRow";
import { useYoursPageOrder } from "@/hooks/useYoursPage";
import { buildCartNutritionTotals } from "@/lib/cart/nutrition";
import { slideForward } from "@/lib/native/pageTransition";
import { copyItems, countLabel, itemCount } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";

export type MealSheetAction = { label: string; icon: LucideIcon; run: () => void };
// logo: the restaurant's, shown left of the title.
export type MealSheetTarget = { title: string; subtitle?: string; logo?: string; items: CartItem[]; actions?: MealSheetAction[] };

// Tapping a saved meal or recent order opens it right here (Tef, 2026-12-15): totals, each item
// with its own stepper, Nutrition (label + macro breakdown), and Add to order. Looking is just this sheet; nothing goes
// in the order until you add, so restaurant pages have no "viewing" state.
export default function MealSheet({ meal, onClose }: { meal: MealSheetTarget; onClose: () => void }) {
  const router = useRouter();
  const { inOrder, addOne, removeOne } = useYoursPageOrder();
  const { requestAddItems, pendingRepeat, pendingConflict } = useCartAddConfirmation();
  const { dismissLastAddedPreview } = useCart();
  const [breakdown, setBreakdown] = useState(false);
  // While the nutrition sheet is on top, a close (Escape, a tap outside) belongs to it alone.
  const covered = useRef(false);
  const asking = Boolean(pendingRepeat || pendingConflict);
  useEffect(() => { covered.current = breakdown || asking; }, [breakdown, asking]);
  const close = useCallback(() => { if (!covered.current) onClose(); }, [onClose]);
  const totals = buildCartNutritionTotals(meal.items);
  const count = itemCount(meal.items);
  const restaurantId = meal.items[0]?.restaurantId;
  // Add all puts the meal in the order and opens its restaurant, where the Order bar shows it.
  const addAll = () => requestAddItems(copyItems(meal.items), () => {
    dismissLastAddedPreview();
    onClose();
    if (restaurantId) slideForward(() => router.push(`/restaurant/${restaurantId}`));
  }, meal.title);

  return (
    <>
    <ContentSheet title={meal.title} subtitle={meal.subtitle ?? countLabel(count)} lead={meal.logo ? <span className="flex"><NativeRestaurantLogo src={meal.logo} size={44} /></span> : undefined} onClose={close} tall={meal.items.length > 3}>
      <MacroStack values={{ calories: totals.calories, protein: totals.protein, carbs: totals.carbs, totalFat: totals.totalFat }} size="m" align="left" className="pb-3.5 pt-1" />
      <ul className="flex flex-col gap-2.5">
        {meal.items.map((item) => <MealItemRow key={item.id} card item={item} count={inOrder(item)} onAdd={() => addOne(item)} onRemove={() => removeOne(item)} />)}
      </ul>
      <button type="button" onClick={addAll} className={`mt-4 ${kitButtonClass({ size: "l", block: true })}`}><Plus size={18} strokeWidth={2.8} aria-hidden="true" />Add to order</button>
      {meal.actions?.length ? (
        <div className="mt-2 flex gap-2">
          {meal.actions.map(({ label, icon: Icon, run }) => (
            <button key={label} type="button" onClick={() => { onClose(); run(); }} className={`flex-1 gap-2 ${kitButtonClass({ kind: "secondary" })}`}><Icon size={17} strokeWidth={2.3} aria-hidden="true" />{label}</button>
          ))}
        </div>
      ) : null}
      <button type="button" aria-haspopup="dialog" onClick={() => setBreakdown(true)} className="mx-auto mt-2 flex h-11 cursor-pointer items-center gap-0.5 px-3 text-sm font-semibold text-slate-500 active:opacity-70 focus-ring dark:text-slate-400">
        Full label & macro breakdown<ChevronRight size={16} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </ContentSheet>
    {/* On top of the meal sheet, which stays put underneath: closing lands back on it without a jump. */}
    {breakdown ? <NutritionSheet items={meal.items} onClose={() => setBreakdown(false)} /> : null}
    </>
  );
}
