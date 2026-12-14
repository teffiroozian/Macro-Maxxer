import type { ReactNode } from "react";
import OrderMacroBar from "@/components/native/order/OrderMacroBar";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import { formatCoveredMacro, type MacroCoverage } from "@/lib/nutrition";

// The one macro display (audit A2.1). Always stacked: number on top, label
// under it, both centered, title-case labels, the same colors everywhere.
// Unknown values show "—", a known minimum shows "+". Three sizes:
//   L  MacroTotal  big calories, split bar, 3-up grams (Your meal, Order overview)
//   M  MacroStack  16px numbers, 12px labels (cards, islands, Order bar)
//   S  MacroStack  13px numbers, 11px labels (rows, grid tiles, choices, review)

export type MacroKey = "calories" | "protein" | "carbs" | "totalFat";
export type MacroValues = Partial<Record<MacroKey, number | undefined>>;
export type MacroCoverages = Partial<Record<MacroKey, MacroCoverage>>;

export const MACRO_KEYS: MacroKey[] = ["calories", "protein", "carbs", "totalFat"];
export const MACRO_LABELS: Record<MacroKey, string> = { calories: "Calories", protein: "Protein", carbs: "Carbs", totalFat: "Fat" };

const SIZES = {
  m: { value: "text-base leading-5", label: "text-xs leading-4", gap: "gap-0.5" },
  s: { value: "text-[13px] leading-4", label: "text-[11px] leading-[14px]", gap: "gap-px" },
} as const;

function text(key: MacroKey, values: MacroValues, coverage?: MacroCoverages) {
  const value = values[key];
  return formatCoveredMacro(key, typeof value === "number" ? value : NaN, typeof value === "number" ? coverage?.[key] ?? "complete" : "none");
}

export function macroSummary(values: MacroValues, coverage?: MacroCoverages) {
  return MACRO_KEYS.map((key) => `${text(key, values, coverage)} ${MACRO_LABELS[key].toLowerCase()}`).join(", ");
}

// M and S. "spread" fills the width in four equal columns; "start" packs the
// columns to the left with even gaps (each still centered over its label).
export function MacroStack({ values, coverage, size = "m", align = "spread", dividers = false, muted = false, delta, live = false, compact = false, className = "" }: {
  values: MacroValues;
  coverage?: MacroCoverages;
  size?: "m" | "s";
  align?: "spread" | "start";
  // Thin lines between columns, for totals that sit on their own (islands).
  dividers?: boolean;
  // Greyed out while nothing is picked yet.
  muted?: boolean;
  // Change against another choice, shown small under each label ("+120", "−4g").
  delta?: MacroValues | null;
  // Reads changes aloud (running totals).
  live?: boolean;
  // Narrow cards (2-column grid tiles): "Cal" instead of "Calories" so the four fit.
  compact?: boolean;
  className?: string;
}) {
  const sizes = SIZES[size];
  return (
    <div
      className={`${align === "start" ? "flex gap-4" : compact ? "flex justify-between gap-1" : "grid grid-cols-4"} ${className}`}
      aria-live={live ? "polite" : undefined}
      aria-atomic={live || undefined}
      aria-label={live ? macroSummary(values, coverage) : undefined}
      aria-hidden={live ? undefined : true}
    >
      {MACRO_KEYS.map((key, index) => {
        const shown = text(key, values, coverage);
        const known = shown !== "—";
        return (
          <span key={key} className={`flex min-w-0 flex-col items-center text-center ${sizes.gap} ${dividers && index > 0 ? "border-l border-surface-well" : ""}`}>
            <span className={`block max-w-full truncate font-heading font-bold tracking-[-0.02em] tabular-nums ${sizes.value} ${muted || !known ? "text-slate-400" : macroColorTokens[key].valueClassName}`}>{shown}</span>
            <span className={`block text-slate-500 dark:text-slate-400 ${sizes.label}`}>{compact && key === "calories" ? "Cal" : MACRO_LABELS[key]}</span>
            {delta !== undefined ? (
              <span className={`block min-h-[14px] text-[11px] font-semibold leading-[14px] tabular-nums opacity-70 ${macroColorTokens[key].valueClassName}`}>{delta ? formatDelta(key, delta[key]) : ""}</span>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

function formatDelta(key: MacroKey, value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value) || Math.round(value) === 0) return "";
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)}${key === "calories" ? "" : "g"}`;
}

// L: the headline total. Big calories, the protein/carbs/fat split bar, then
// the three gram values. Anything extra (Protein Score, breakdown) goes in children.
export function MacroTotal({ values, coverage, className = "", children }: {
  values: MacroValues;
  coverage?: MacroCoverages;
  className?: string;
  children?: ReactNode;
}) {
  const bar = { calories: values.calories ?? 0, protein: values.protein ?? 0, carbs: values.carbs ?? 0, totalFat: values.totalFat ?? 0 };
  return (
    <div className={className}>
      <p aria-live="polite" aria-atomic="true" aria-label={macroSummary(values, coverage)} className="flex items-baseline gap-2">
        <span aria-hidden="true" className="font-heading text-[46px] font-bold leading-[54px] tracking-[-0.03em] tabular-nums">{text("calories", values, coverage)}</span>
        <span aria-hidden="true" className="text-base text-slate-500 dark:text-slate-400">calories</span>
      </p>
      <OrderMacroBar totals={bar} className="mt-3 h-3.5 rounded-full" />
      <div aria-hidden="true" className="mt-3.5 grid grid-cols-3">
        {MACRO_KEYS.slice(1).map((key) => (
          <span key={key} className="flex min-w-0 flex-col items-center gap-px text-center">
            <span className={`block max-w-full truncate font-heading text-xl font-bold leading-[26px] tracking-[-0.02em] tabular-nums ${text(key, values, coverage) === "—" ? "text-slate-400" : macroColorTokens[key].valueClassName}`}>{text(key, values, coverage)}</span>
            <span className="block text-[13px] text-slate-500 dark:text-slate-400">{MACRO_LABELS[key]}</span>
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}
