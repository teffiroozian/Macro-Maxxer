"use client";
import { useState } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { kitButtonClass } from "@/components/native/kit/Button";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import { ContentSheet } from "@/components/native/kit/Sheet";
import OrderBreakdownSheet from "@/components/native/order/OrderBreakdownSheet";
import MealItemRow from "@/components/native/saved/MealItemRow";
import { useYoursPageOrder } from "@/hooks/useYoursPage";
import { buildCartNutritionTotals } from "@/lib/cart/nutrition";
import { slideForward } from "@/lib/native/pageTransition";
import { copyItems, countLabel, itemCount } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";

export type MealSheetAction = { label: string; icon: LucideIcon; run: () => void };
export type MealSheetTarget = { title: string; subtitle?: string; items: CartItem[]; actions?: MealSheetAction[] };

// Tapping a saved meal or recent order opens it right here (Tef, 2026-12-15): totals, each item
// with its own stepper, the macro breakdown, and Add all. Looking is just this sheet; nothing goes
// in the order until you add, so restaurant pages have no "viewing" state.
export default function MealSheet({ meal, onClose }: { meal: MealSheetTarget; onClose: () => void }) {
  const router = useRouter();
  const { inOrder, addOne, removeOne } = useYoursPageOrder();
  const { requestAddItems } = useCartAddConfirmation();
  const { dismissLastAddedPreview } = useCart();
  const [breakdown, setBreakdown] = useState(false);
  const totals = buildCartNutritionTotals(meal.items);
  const count = itemCount(meal.items);
  const restaurantId = meal.items[0]?.restaurantId;
  // Add all puts the meal in the order and opens its restaurant, where the Order bar shows it.
  const addAll = () => requestAddItems(copyItems(meal.items), () => {
    dismissLastAddedPreview();
    onClose();
    if (restaurantId) slideForward(() => router.push(`/restaurant/${restaurantId}`));
  });

  if (breakdown) return <OrderBreakdownSheet items={meal.items} onClose={() => setBreakdown(false)} />;
  return (
    <ContentSheet title={meal.title} subtitle={meal.subtitle ?? countLabel(count)} onClose={onClose} tall={meal.items.length > 3}>
      <div className="flex items-end justify-between gap-3 pb-2 pt-1">
        <MacroStack values={{ calories: totals.calories, protein: totals.protein, carbs: totals.carbs, totalFat: totals.totalFat }} size="m" align="left" />
        {meal.items.length > 1 ? (
          <button type="button" onClick={() => setBreakdown(true)} className="-mr-1 flex h-9 shrink-0 cursor-pointer items-center gap-0.5 rounded-full px-1 text-[13px] font-semibold text-slate-500 active:opacity-70 focus-ring dark:text-slate-400">
            Macro breakdown<ChevronRight size={15} strokeWidth={2.4} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <ul className="border-t border-slate-100 dark:border-divider">
        {meal.items.map((item, index) => <MealItemRow key={item.id} item={item} first={!index} count={inOrder(item)} onAdd={() => addOne(item)} onRemove={() => removeOne(item)} />)}
      </ul>
      <button type="button" onClick={addAll} className={`mt-3 ${kitButtonClass({ size: "l", block: true })}`}>Add all {countLabel(count)} to order</button>
      {meal.actions?.length ? (
        <div className="mt-2 flex gap-2">
          {meal.actions.map(({ label, icon: Icon, run }) => (
            <button key={label} type="button" onClick={() => { onClose(); run(); }} className={`flex-1 gap-2 ${kitButtonClass({ kind: "secondary" })}`}><Icon size={17} strokeWidth={2.3} aria-hidden="true" />{label}</button>
          ))}
        </div>
      ) : null}
    </ContentSheet>
  );
}
