import type { ReactNode } from "react";
import OrderMacroBar from "@/components/native/order/OrderMacroBar";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import { formatCoveredMacro, type MacroCoverage } from "@/lib/nutrition";

// The one macro display (audit A2.1). Always stacked: number on top, label
// under it, both centered, title-case labels, the same colors everywhere.
// Unknown values show "—", a known minimum shows "+". Sizes:
//   L  MacroTotal  big calories, split bar, 3-up grams (Your meal, Order overview)
//   item MacroStack size "l": 20px numbers, 13px labels (item page header)
//   M  MacroStack  16px numbers, 12px labels (cards, islands, Order bar)
//   S  MacroStack  13px numbers, 11px labels (rows, grid tiles, choices)
//   Row MacroStack 11px numbers, 10px labels (builder ingredient cards)
//   XS MacroStack  10px numbers, 10px labels (build review rows)

export type MacroKey = "calories" | "protein" | "carbs" | "totalFat";
// Fiber only appears when a menu is sorted by fiber (Calories, Protein, Fiber).
export type StackKey = MacroKey | "fiber";
export type MacroValues = Partial<Record<StackKey, number | undefined>>;
export type MacroCoverages = Partial<Record<StackKey, MacroCoverage>>;

export const MACRO_KEYS: MacroKey[] = ["calories", "protein", "carbs", "totalFat"];
export const MACRO_LABELS: Record<StackKey, string> = { calories: "Calories", protein: "Protein", carbs: "Carbs", totalFat: "Fat", fiber: "Fiber" };
// Each column is at least as wide as its number, so a number is never cut off (Tef, 2026-12-14).
const COLUMNS = { 3: "grid-cols-[repeat(3,minmax(max-content,1fr))] gap-x-2", 4: "grid-cols-[repeat(4,minmax(max-content,1fr))] gap-x-2" } as const;

const SIZES = {
  // Item page header: the item's own numbers read first (Tef, 2026-12-14: 16 felt too small).
  l: { value: "text-[20px] leading-6", label: "text-[13px] leading-4", gap: "gap-0.5" },
  m: { value: "text-base leading-5", label: "text-xs leading-4", gap: "gap-0.5" },
  s: { value: "text-[13px] leading-4", label: "text-[11px] leading-[14px]", gap: "gap-px" },
  // S on narrow cards (2-column grids): a notch smaller so four values fit.
  tile: { value: "text-xs leading-[15px]", label: "text-[10px] leading-[13px]", gap: "gap-px" },
  // Builder ingredient cards (Tef's pick S2, 2026-12-23).
  row: { value: "text-[11px] leading-[14px]", label: "text-[10px] leading-3", gap: "gap-0" },
  // Build review rows: 10px numbers and labels (Tef's pick D1, 2026-12-23).
  xs: { value: "text-[10px] leading-[13px]", label: "text-[10px] leading-[13px]", gap: "gap-0" },
} as const;

function text(key: StackKey, values: MacroValues, coverage?: MacroCoverages) {
  const value = values[key];
  return formatCoveredMacro(key as MacroKey, typeof value === "number" ? value : NaN, typeof value === "number" ? coverage?.[key] ?? "complete" : "none");
}

export function macroSummary(values: MacroValues, coverage?: MacroCoverages, keys: readonly StackKey[] = MACRO_KEYS) {
  return keys.map((key) => `${text(key, values, coverage)} ${MACRO_LABELS[key].toLowerCase()}`).join(", ");
}

// M and S. "spread" fills the width in four equal columns; "start" packs the
// columns to the left with even gaps (each still centered over its label).
export function MacroStack({ values, coverage, keys = MACRO_KEYS, size = "m", align = "spread", dividers = false, muted = false, delta, live = false, compact = false, className = "" }: {
  values: MacroValues;
  coverage?: MacroCoverages;
  // Which columns to show; the default is the four macros.
  keys?: readonly StackKey[];
  size?: "l" | "m" | "s" | "row" | "xs";
  // "left": packed at the start, a little closer (rows, reviews, saved cards). Every number is
  // always centered over its own label, whatever the align (Tef, 2026-12-23).
  align?: "spread" | "start" | "left";
  // Thin lines between columns, for totals that sit on their own (islands).
  dividers?: boolean;
  // Greyed out while nothing is picked yet.
  muted?: boolean;
  // Change against another choice, shown small under each label ("+120", "−4g").
  delta?: MacroValues | null;
  // Reads changes aloud (running totals).
  live?: boolean;
  // Narrow cards (2-column grid tiles): "Cal" and slightly smaller type so the four fit.
  compact?: boolean;
  className?: string;
}) {
  const sizes = SIZES[compact && size === "s" ? "tile" : size];
  return (
    <div
      className={`${align === "left" ? `flex ${size !== "m" && size !== "l" ? "gap-3.5" : "gap-4"}` : align === "start" ? "flex gap-4" : compact ? "flex justify-between gap-1" : `grid ${COLUMNS[keys.length === 3 ? 3 : 4]}`} ${className}`}
      aria-live={live ? "polite" : undefined}
      aria-atomic={live || undefined}
      aria-label={live ? macroSummary(values, coverage, keys) : undefined}
      aria-hidden={live ? undefined : true}
    >
      {keys.map((key, index) => {
        const shown = text(key, values, coverage);
        const known = shown !== "—";
        return (
          <span key={key} className={`flex flex-col items-center text-center ${sizes.gap} ${size === "xs" || size === "row" ? "min-w-6" : ""} ${dividers && index > 0 ? "border-l border-surface-well" : ""}`}>
            <span className={`block whitespace-nowrap font-heading font-bold tracking-[-0.02em] tabular-nums ${sizes.value} ${muted || !known ? "text-slate-400" : macroColorTokens[key].valueClassName}`}>{shown}</span>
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

function formatDelta(key: StackKey, value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value) || Math.round(value) === 0) return "";
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)}${key === "calories" ? "" : "g"}`;
}

// Tables (an item's versions, the order breakdown): the four macros as columns, each number centered
// under its own heading. Every native macro table uses these two (Tef, 2026-12-23).
export function MacroHeadCells({ className = "" }: { className?: string }) {
  return MACRO_KEYS.map((key) => <th key={key} scope="col" className={`text-center ${className}`}>{key === "calories" ? "Cal" : MACRO_LABELS[key]}</th>);
}

// `plain` keeps the numbers neutral, so a colored total row stands out.
export function MacroCells({ values, coverage, plain = false, className = "", lastClassName = "" }: {
  values: MacroValues;
  coverage?: MacroCoverages;
  plain?: boolean;
  className?: string;
  lastClassName?: string;
}) {
  return MACRO_KEYS.map((key, index) => {
    const shown = text(key, values, coverage);
    const tone = shown === "—" ? "text-slate-400" : plain ? "text-slate-700 dark:text-slate-200" : macroColorTokens[key].valueClassName;
    return <td key={key} className={`text-center tabular-nums ${tone} ${className} ${index === MACRO_KEYS.length - 1 ? lastClassName : ""}`}>{shown}</td>;
  });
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
            <span className={`block whitespace-nowrap font-heading text-xl font-bold leading-[26px] tracking-[-0.02em] tabular-nums ${text(key, values, coverage) === "—" ? "text-slate-400" : macroColorTokens[key].valueClassName}`}>{text(key, values, coverage)}</span>
            <span className="block text-[13px] text-slate-500 dark:text-slate-400">{MACRO_LABELS[key]}</span>
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}
