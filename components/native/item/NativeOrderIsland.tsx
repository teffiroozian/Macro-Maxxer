"use client";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import MacroTotalRow from "@/components/native/nutrition/MacroTotalRow";
import NutritionBreakdown from "@/components/native/nutrition/NutritionBreakdown";
import { scaleCoverageTotals, type NutritionCoverageTotals } from "@/lib/nutrition";
import { formatMacro, MACRO_KEYS, MACRO_LABELS, scaleMacros, type Macros } from "./nativeItemModel";
import { roundCalories } from "@/lib/calorieRounding";

export const MAX_ORDER_QUANTITY = 9;

export default function NativeOrderIsland({ perItem, coverage, quantity, onQuantityChange, label, disabled, onSubmit, onRemove, portion, estimated }: {
  perItem: Macros; coverage?: NutritionCoverageTotals; quantity: number; onQuantityChange: (next: number) => void; label: string; disabled: boolean; onSubmit: () => void;
  // Part of a pizza: totals are that share of it, and there's no quantity (one line of slices).
  portion?: { slices: number; of: number };
  estimated?: boolean;
  // Editing an item already in the order: at one, the minus is a trash can that takes it out.
  onRemove?: () => void;
}) {
  const removes = quantity <= 1 && Boolean(onRemove);
  const factor = portion ? portion.slices / portion.of : quantity;
  const total = scaleMacros(perItem, factor);
  return (
    <div className="absolute inset-x-[10px] bottom-[calc(var(--safe-area-bottom)+22px)] z-30 flex flex-col gap-[10px] rounded-[30px] bg-white px-2 pb-2 pt-3 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6] dark:bg-surface-card">
      {coverage && !coverage.isComplete ? (
        <>
          <NutritionBreakdown result={scaleCoverageTotals(coverage, factor)} tableFirst className="px-1" />
          <MacroTotalRow result={scaleCoverageTotals(coverage, factor)} />
        </>
      ) : (
      <div className="flex" aria-live="polite" aria-atomic="true" aria-label={`${roundCalories(total.calories)} calories`}>
        {MACRO_KEYS.map((key, index) => (
          <div key={key} className={`flex flex-1 flex-col items-center gap-1 ${index > 0 ? "border-l border-surface-well" : ""}`}>
            <span className={`font-heading text-[15px] font-bold leading-none tabular-nums ${macroColorTokens[key].valueClassName}`}>{formatMacro(key, total[key])}</span>
            <span className="text-[9.5px] font-bold uppercase leading-none tracking-[0.06em] text-slate-500 dark:text-slate-400">{MACRO_LABELS[key]}</span>
          </div>
        ))}
      </div>
      )}
      {portion || quantity > 1 || estimated ? (
        <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">
          {[portion ? `${portion.slices} of ${portion.of} slices` : quantity > 1 ? `Total for ${quantity} items` : "", estimated ? "Estimated" : ""].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      <div className="flex gap-1.5">
        {portion ? (onRemove ? (
          <button type="button" onClick={onRemove} aria-label="Remove from order" className="flex h-[52px] w-[52px] items-center justify-center rounded-[26px] bg-slate-100 text-slate-900 focus-ring dark:bg-surface-hover dark:text-slate-50">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        ) : null) : (
        <div className="flex h-[52px] items-center rounded-[26px] bg-slate-100 text-slate-900 dark:bg-surface-hover dark:text-slate-50">
          <button type="button" onClick={() => (removes ? onRemove!() : onQuantityChange(quantity - 1))} disabled={quantity <= 1 && !removes} aria-label={removes ? "Remove from order" : "Decrease quantity"} className="flex h-[52px] w-11 items-center justify-center disabled:opacity-30 focus-ring">
            {removes
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              : <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>}
          </button>
          <span className="min-w-4 text-center text-[17px] font-bold tabular-nums" aria-label={`Quantity ${quantity}`}>{quantity}</span>
          <button type="button" onClick={() => onQuantityChange(quantity + 1)} disabled={quantity >= MAX_ORDER_QUANTITY} aria-label="Increase quantity" className="flex h-[52px] w-11 items-center justify-center disabled:opacity-30 focus-ring">
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
          </button>
        </div>
        )}
        <button type="button" onClick={onSubmit} disabled={disabled} className="h-[52px] flex-1 rounded-[26px] bg-accent-strong text-[16.5px] font-bold text-white shadow-elev-brand transition-transform duration-120 active:scale-[.99] disabled:opacity-50 motion-reduce:active:scale-100 focus-ring">{label}</button>
      </div>
    </div>
  );
}
