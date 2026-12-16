"use client";
import { useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useRubberBand } from "@/hooks/useRubberBand";
import { islandCard, islandOnPage } from "@/components/native/kit/Island";
import { kitButtonClass } from "@/components/native/kit/Button";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import MacroTotalRow from "@/components/native/nutrition/MacroTotalRow";
import NutritionBreakdown from "@/components/native/nutrition/NutritionBreakdown";
import { scaleCoverageTotals, type NutritionCoverageTotals } from "@/lib/nutrition";
import NativeImageWell from "./NativeImageWell";
import { scaleMacros, type ItemChange, type ItemChangeTag, type Macros } from "./nativeItemModel";

export const MAX_ORDER_QUANTITY = 9;

const TAG: Record<ItemChangeTag, string> = {
  Extra: "bg-[#ecfdf3] text-accent-strong",
  Swapped: "bg-[#ecfdf3] text-accent-strong",
  Less: "bg-slate-100 text-slate-600 dark:bg-surface-hover dark:text-slate-300",
  Removed: "bg-[#fef2f2] text-[#b91c1c]",
};

// The item's changes from how it comes (E1, Tef 2026-12-16): closed, one line with View; open, each
// change as a compact review-panel row (photo, name in the heading font, tag, 4-macro row) and Reset.
function ChangeList({ changes, onReset }: { changes: ItemChange[]; onReset?: () => void }) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  useRubberBand(list, open);
  const title = `${changes.length} ${changes.length === 1 ? "change" : "changes"}`;
  return (
    <div className="flex flex-col">
      {open ? (
        <div className="native-fade-in flex h-10 items-center gap-2 pl-1.5 pr-2">
          <span className="min-w-0 flex-1 truncate pl-1.5 font-heading text-[17px] font-bold tracking-[-0.02em]">{title}</span>
          {onReset ? <button type="button" onClick={() => { onReset(); setOpen(false); }} className="flex h-10 shrink-0 cursor-pointer items-center px-2 text-sm font-bold text-slate-500 active:opacity-70 focus-ring">Reset</button> : null}
          <button type="button" aria-expanded onClick={() => setOpen(false)} className="flex h-10 shrink-0 cursor-pointer items-center gap-[3px] text-sm font-extrabold text-accent-strong focus-ring">
            Hide<ChevronDown size={16} strokeWidth={2.8} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className="native-fade-in flex h-9 cursor-pointer items-center gap-2 rounded-[20px] pl-3 pr-2 text-left focus-ring">
          <span className="min-w-0 flex-1 truncate text-sm font-bold">{title}</span>
          <span className="flex shrink-0 items-center gap-[3px] text-sm font-bold">View<ChevronUp size={16} strokeWidth={2.8} aria-hidden="true" /></span>
        </button>
      )}
      <div inert={!open} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <ul ref={list} aria-label="Changes" className="min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2" style={{ maxHeight: "max(160px, calc(var(--app-viewport-height) - var(--safe-area-top) - 360px))" }}>
          {changes.map((change) => (
            <li key={change.key} className="flex gap-3 border-t border-surface-well py-2.5 first:border-t-0">
              <NativeImageWell src={change.image} className="size-11 shrink-0 rounded-[13px] p-1" />
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={`truncate font-heading text-[14px] font-bold leading-[18px] tracking-[-0.02em] ${change.tag === "Removed" ? "text-slate-500 dark:text-slate-400" : "text-slate-900 dark:text-slate-50"}`}>{change.name}</span>
                  <span className={`shrink-0 rounded-full px-[7px] py-px text-[11.5px] font-semibold leading-4 ${TAG[change.tag]}`}>{change.tag}</span>
                </span>
                <MacroStack values={change.macros} size="s" align="left" />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function NativeOrderIsland({ perItem, coverage, quantity, onQuantityChange, label, disabled, onSubmit, onRemove, portion, estimated, changes = [], onResetChanges }: {
  perItem: Macros; coverage?: NutritionCoverageTotals; quantity: number; onQuantityChange: (next: number) => void; label: string; disabled: boolean; onSubmit: () => void;
  // Part of a pizza: totals are that share of it, and there's no quantity (one line of slices).
  portion?: { slices: number; of: number };
  estimated?: boolean;
  // What differs from the item as it comes; Reset puts it back.
  changes?: ItemChange[];
  onResetChanges?: () => void;
  // Editing an item already in the order: at one, the minus is a trash can that takes it out.
  onRemove?: () => void;
}) {
  const removes = quantity <= 1 && Boolean(onRemove);
  const factor = portion ? portion.slices / portion.of : quantity;
  const total = scaleMacros(perItem, factor);
  return (
    <div className={`${islandOnPage} ${islandCard}`}>
      {changes.length ? <ChangeList changes={changes} onReset={onResetChanges} /> : null}
      {coverage && !coverage.isComplete ? (
        <>
          <NutritionBreakdown result={scaleCoverageTotals(coverage, factor)} tableFirst className="px-1" />
          <MacroTotalRow result={scaleCoverageTotals(coverage, factor)} />
        </>
      ) : (
      <MacroStack values={total} dividers live />
      )}
      {portion || quantity > 1 || estimated ? (
        <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">
          {[portion ? `${portion.slices} of ${portion.of} slices` : "", estimated ? "Estimated" : ""].filter(Boolean).join(" · ")}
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
        <button type="button" onClick={onSubmit} disabled={disabled} className={`flex-1 ${kitButtonClass({ size: "l" })}`}>{label}</button>
      </div>
    </div>
  );
}
