"use client";
import { islandAboveTabs, islandCard } from "@/components/native/kit/Island";
import { kitButtonClass } from "@/components/native/kit/Button";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import NativeStepper from "@/components/native/item/NativeStepper";
import OrderClearSheet from "./OrderClearSheet";
import MacroTotalRow from "@/components/native/nutrition/MacroTotalRow";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCartItemImagePresentation } from "@/lib/cart/cartItemLookup";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import { slideForward } from "@/lib/native/pageTransition";
import { clearMealPreview, useMealPreview, type MealPreview } from "@/lib/native/mealPreview";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";

// The order, always in reach while you browse: item count and live totals above the
// tab bar. Tap it to review every item (change a count, or take one off with the trash
// at 1) and go to the full order. It replaces the "Just added" sheet and the Undo toast.
// restaurantId: on a restaurant page the bar only shows that restaurant's order;
// another restaurant's order stays out of the way until you add from here (Tef, 2026-12-14).
export default function NativeOrderBar({ restaurantId }: { restaurantId?: string }) {
  const router = useRouter();
  const { items, updateQuantity, removeItem, clearCart } = useCart();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const coverage = useMemo(() => buildCartNutritionCoverage(items), [items]);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const preview = useMealPreview(restaurantId);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // A saved meal or recent order being looked at takes the island until it's added or cleared.
  if (preview && restaurantId) return <PreviewIsland preview={preview} />;
  if (count === 0) return null;
  if (restaurantId && !items.some((item) => item.restaurantId === restaurantId)) return null;
  const expanded = open && items.length > 0;
  return (
    <>
      {/* Keeps the last menu cards clear of the bar. */}
      <div aria-hidden="true" className="h-[104px]" />
      {expanded ? <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-[29] bg-slate-900/40" /> : null}
      <section aria-label={`Your order, ${count} ${count === 1 ? "item" : "items"}`}
        data-floating-island=""
        className={`${islandAboveTabs} ${islandCard}`}>
        {expanded ? (
          <div className="flex h-10 items-center gap-2 pl-1.5 pr-2">
            <span className="min-w-0 flex-1 truncate pl-1.5 font-heading text-[17px] font-bold tracking-[-0.02em]">{count} {count === 1 ? "item" : "items"}</span>
            <button type="button" onClick={() => setConfirming(true)} className="flex h-10 shrink-0 cursor-pointer items-center px-2 text-sm font-bold text-slate-500 active:opacity-70 focus-ring">Clear</button>
            <button type="button" aria-expanded onClick={() => setOpen(false)} className="flex h-10 shrink-0 cursor-pointer items-center gap-[3px] text-sm font-extrabold text-accent-strong focus-ring">
              Hide<ChevronDown size={16} strokeWidth={2.8} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className="flex h-10 cursor-pointer items-center gap-2 rounded-[20px] pl-1.5 pr-2 text-left focus-ring">
            <span aria-hidden="true" className="flex pl-2">
              {items.slice(0, 4).map((item) => (
                <RestaurantItemImage key={item.id} src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} containerClassName="-ml-2 size-7 overflow-hidden rounded-full border-2 border-white bg-slate-100 shadow-[0_1px_2px_rgb(15_23_42/0.2)]" fallback={<CutleryIcon className="size-3 text-slate-400" />} />
              ))}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-bold">{count} {count === 1 ? "item" : "items"}</span>
            <span className="flex shrink-0 items-center gap-[3px] text-sm font-extrabold text-accent-strong">Review<ChevronUp size={16} strokeWidth={2.8} aria-hidden="true" /></span>
          </button>
        )}

        {expanded ? (
          <ul aria-label="In your order" className="-mt-1 overflow-y-auto overscroll-contain px-2" style={{ maxHeight: "max(180px, calc(var(--app-viewport-height) - var(--safe-area-top) - var(--native-nav-bottom) - 340px))" }}>
            {items.map((item) => <Row key={item.id} item={item} onQuantity={(q) => (q <= 0 ? removeItem(item.id) : updateQuantity(item.id, q))} />)}
          </ul>
        ) : null}

        <div className="mx-2 h-px bg-surface-well dark:bg-app-background" />
        <MacroTotalRow result={coverage} />
        {expanded ? (
          <button type="button" onClick={() => { setOpen(false); slideForward(() => router.push("/cart")); }}
            className={`mt-1 ${kitButtonClass({ size: "l" })}`}>
            View order
          </button>
        ) : null}
      </section>
      {confirming ? (
        <OrderClearSheet count={count} onClose={() => setConfirming(false)} onClear={() => { setConfirming(false); setOpen(false); clearCart(); }} />
      ) : null}
    </>
  );
}

// The meal's own totals, not yet in the order. Add puts its items in the order (anything added by
// hand meanwhile is already there); Clear drops only these items (Tef, 2026-12-14).
function PreviewIsland({ preview }: { preview: MealPreview }) {
  const { requestAddItems } = useCartAddConfirmation();
  const { dismissLastAddedPreview } = useCart();
  const coverage = useMemo(() => buildCartNutritionCoverage(preview.items), [preview.items]);
  const count = preview.items.reduce((sum, item) => sum + item.quantity, 0);
  const add = () => requestAddItems(preview.items, () => { dismissLastAddedPreview(); clearMealPreview(); });
  return (
    <>
      <div aria-hidden="true" className="h-[160px]" />
      <section aria-label={`${preview.title}, ${count} ${count === 1 ? "item" : "items"}, not in your order yet`} data-floating-island="" className={`${islandAboveTabs} ${islandCard}`}>
        <div className="flex h-10 items-center gap-2 pl-1.5 pr-2">
          <span aria-hidden="true" className="flex pl-2">
            {preview.items.slice(0, 4).map((item) => (
              <RestaurantItemImage key={item.id} src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} containerClassName="-ml-2 size-7 overflow-hidden rounded-full border-2 border-white bg-slate-100 shadow-[0_1px_2px_rgb(15_23_42/0.2)]" fallback={<CutleryIcon className="size-3 text-slate-400" />} />
            ))}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-bold">{preview.title}</span>
          <span className="shrink-0 text-[13px] font-semibold text-slate-500 dark:text-slate-400">{count} {count === 1 ? "item" : "items"}</span>
        </div>
        <div className="mx-2 h-px bg-surface-well dark:bg-app-background" />
        <MacroTotalRow result={coverage} />
        <div className="mt-1 flex gap-2 px-1 pb-0.5">
          <button type="button" onClick={() => clearMealPreview()} className={`flex-1 ${kitButtonClass({ kind: "secondary" })}`}>Clear</button>
          <button type="button" onClick={add} className={`flex-[2] ${kitButtonClass()}`}>Add to order</button>
        </div>
      </section>
    </>
  );
}

function Row({ item, onQuantity }: { item: CartItem; onQuantity: (quantity: number) => void }) {
  const name = formatCartItemName(item);
  const n = item.nutritionPerItem;
  const value = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v * item.quantity : NaN);
  return (
    <li className="flex items-center gap-2.5 border-t border-surface-well py-2.5 first:border-t-0">
      <RestaurantItemImage src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} containerClassName="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100" fallback={<CutleryIcon className="size-4 text-slate-400" />} />
      <span className="block min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold">{name}</span>
        <span className="mt-1.5 block"><MacroStack values={{ calories: value(n?.calories), protein: value(n?.protein), carbs: value(n?.carbs), totalFat: value(n?.totalFat) }} size="s" align="left" /></span>
      </span>
      <NativeStepper name={name} count={item.quantity} max={9} onDecrement={() => onQuantity(item.quantity - 1)} onIncrement={() => onQuantity(item.quantity + 1)} />
    </li>
  );
}
