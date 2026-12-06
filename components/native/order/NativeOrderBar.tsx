"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import NativeStepper from "@/components/native/item/NativeStepper";
import MacroTotalRow from "@/components/native/nutrition/MacroTotalRow";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCartItemImagePresentation } from "@/lib/cart/cartItemLookup";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";

// The order, always in reach while you browse: item count and live totals above the
// tab bar. Tap it to review every item (change a count, or take one off with the trash
// at 1) and go to the full order. It replaces the "Just added" sheet and the Undo toast.
export default function NativeOrderBar() {
  const router = useRouter();
  const { items, updateQuantity, removeItem } = useCart();
  const [open, setOpen] = useState(false);
  const coverage = useMemo(() => buildCartNutritionCoverage(items), [items]);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (count === 0) return null;
  const expanded = open && items.length > 0;
  return (
    <>
      {/* Keeps the last menu cards clear of the bar. */}
      <div aria-hidden="true" className="h-[104px]" />
      {expanded ? <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-[29] bg-slate-900/40" /> : null}
      <section aria-label={`Your order, ${count} ${count === 1 ? "item" : "items"}`}
        className="fixed inset-x-[10px] bottom-[calc(var(--native-nav-bottom)+72px)] z-30 mx-auto flex max-w-[464px] flex-col gap-2 rounded-[26px] bg-white px-2 pb-2.5 pt-1.5 text-slate-900 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6]">
        <button type="button" aria-expanded={expanded} onClick={() => setOpen(!open)} className="flex h-10 cursor-pointer items-center gap-2 rounded-[20px] pl-1.5 pr-2 text-left focus-ring">
          {expanded ? null : (
            <span aria-hidden="true" className="flex pl-2">
              {items.slice(0, 4).map((item) => (
                <RestaurantItemImage key={item.id} src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} containerClassName="-ml-2 size-7 overflow-hidden rounded-full border-2 border-white bg-slate-100 shadow-[0_1px_2px_rgb(15_23_42/0.2)]" fallback={<CutleryIcon className="size-3 text-slate-400" />} />
              ))}
            </span>
          )}
          <span className={`min-w-0 flex-1 truncate ${expanded ? "pl-1.5 font-heading text-[17px] font-bold tracking-[-0.02em]" : "text-sm font-bold"}`}>
            {count} {count === 1 ? "item" : "items"}
          </span>
          <span className="flex shrink-0 items-center gap-[3px] text-sm font-extrabold text-accent-strong">
            {expanded ? "Hide" : "Review"}{expanded ? <ChevronDown size={16} strokeWidth={2.8} aria-hidden="true" /> : <ChevronUp size={16} strokeWidth={2.8} aria-hidden="true" />}
          </span>
        </button>

        {expanded ? (
          <ul aria-label="In your order" className="-mt-1 overflow-y-auto overscroll-contain px-2" style={{ maxHeight: "max(180px, calc(var(--app-viewport-height) - var(--safe-area-top) - var(--native-nav-bottom) - 340px))" }}>
            {items.map((item) => <Row key={item.id} item={item} onQuantity={(q) => (q <= 0 ? removeItem(item.id) : updateQuantity(item.id, q))} />)}
          </ul>
        ) : null}

        <div className="mx-2 h-px bg-[#eef2f6]" />
        <MacroTotalRow result={coverage} />
        {expanded ? (
          <button type="button" onClick={() => { setOpen(false); router.push("/cart"); }}
            className="mt-1 h-[50px] cursor-pointer rounded-[25px] bg-accent-strong text-[16px] font-bold text-white shadow-elev-brand transition-transform duration-120 active:scale-[0.98] motion-reduce:active:scale-100 focus-ring">
            View order
          </button>
        ) : null}
      </section>
    </>
  );
}

function Row({ item, onQuantity }: { item: CartItem; onQuantity: (quantity: number) => void }) {
  const name = formatCartItemName(item);
  const n = item.nutritionPerItem;
  const value = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * item.quantity) : "—");
  return (
    <li className="flex items-center gap-2.5 border-t border-[#eef2f6] py-2 first:border-t-0">
      <RestaurantItemImage src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} containerClassName="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100" fallback={<CutleryIcon className="size-4 text-slate-400" />} />
      <span className="block min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold">{name}</span>
        <span className="mt-0.5 flex gap-2 text-xs font-extrabold tabular-nums">
          <span className={macroColorTokens.calories.valueClassName}>{value(n?.calories)} cal</span>
          <span className={macroColorTokens.protein.valueClassName}>{value(n?.protein)} P</span>
          <span className={macroColorTokens.carbs.valueClassName}>{value(n?.carbs)} C</span>
          <span className={macroColorTokens.totalFat.valueClassName}>{value(n?.totalFat)} F</span>
        </span>
      </span>
      <NativeStepper name={name} count={item.quantity} max={9} onDecrement={() => onQuantity(item.quantity - 1)} onIncrement={() => onQuantity(item.quantity + 1)} />
    </li>
  );
}
