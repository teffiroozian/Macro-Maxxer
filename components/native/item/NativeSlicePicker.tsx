"use client";
import { slicesLabel } from "@/lib/pizzaPortions";

const round = "flex size-11 items-center justify-center rounded-full bg-slate-100 dark:bg-surface-hover text-slate-700 dark:text-slate-200 active:opacity-80 disabled:opacity-30 focus-ring";

// How much of the pizza: a slice stepper (1 to N) with a Whole pizza shortcut. Starts on the whole pizza.
export default function NativeSlicePicker({ of, picked, onPick }: { of: number; picked: number; onPick: (slices: number) => void }) {
  const whole = picked >= of;
  return (
    <div className="flex flex-col gap-3 px-5 pb-1">
      <div className="flex items-center gap-3.5">
        <button type="button" onClick={() => onPick(picked - 1)} disabled={picked <= 1} aria-label="One slice less" className={round}>
          <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
        </button>
        <div className="flex-1 text-center" aria-live="polite">
          <div className="font-heading text-[22px] font-bold leading-7 tabular-nums text-slate-900 dark:text-slate-50">{whole ? "Whole pizza" : `${picked} of ${of}`}</div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{whole ? `${slicesLabel(of)}` : "slices"}</div>
        </div>
        <button type="button" onClick={() => onPick(picked + 1)} disabled={whole} aria-label="One slice more" className={round}>
          <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: of }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-150 motion-reduce:transition-none ${i < picked ? "bg-accent-strong" : "bg-slate-200 dark:bg-divider"}`} />
        ))}
      </div>
    </div>
  );
}

export function WholePizzaButton({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`min-h-9 rounded-full border-[1.5px] px-3.5 text-[13px] font-semibold focus-ring ${on ? "border-accent-strong bg-slate-100 dark:bg-surface-hover text-slate-700 dark:text-slate-200" : "border-slate-300 bg-white text-slate-700 dark:bg-surface-card dark:text-slate-200"}`}>
      Whole pizza
    </button>
  );
}

export function EstimateNote({ note }: { note?: string }) {
  return (
    <div role="note" className="mx-3 mt-3 flex items-start gap-2.5 rounded-[18px] bg-amber-50 px-3.5 py-3 text-[13px] leading-[18px] text-amber-900 shadow-[0_0_0_1px_#fde68a]">
      <span className="mt-px shrink-0 rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.04em]">Estimated</span>
      <span>{note ?? "These numbers are our estimate."}</span>
    </div>
  );
}
