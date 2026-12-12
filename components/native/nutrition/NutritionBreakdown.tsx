"use client";
import { useId, useState } from "react";
import { ChevronDown, Info } from "lucide-react";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import {
  CORE_NUTRITION_KEYS,
  describeNutritionCoverage,
  formatCoveredMacro,
  type CoreNutritionKey,
  type NutritionCoverageTotals,
} from "@/lib/nutrition";
import { formatCalorieNumber } from "@/lib/calorieRounding";

const HEAD: Record<CoreNutritionKey, string> = { calories: "Cal", protein: "Protein", carbs: "Carbs", totalFat: "Fat" };

function cell(key: CoreNutritionKey, value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return key === "calories" ? formatCalorieNumber(value) : `${Math.round(value)}g`;
}

export function NutritionBreakdownTable({ result }: { result: NutritionCoverageTotals }) {
  return (
    <div className="px-1 pb-1">
      <table className="w-full table-fixed border-collapse text-[12.5px] tabular-nums">
        <thead>
          <tr className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
            <th scope="col" className="w-[38%] pb-1.5 text-left font-bold">Item</th>
            {CORE_NUTRITION_KEYS.map((key) => <th key={key} scope="col" className="pb-1.5 text-right font-bold">{HEAD[key]}</th>)}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row) => (
            <tr key={row.key} className="border-t border-surface-well">
              <th scope="row" className="truncate py-1.5 pr-2 text-left font-semibold text-slate-700 dark:text-slate-200">{row.quantity > 1 ? `${row.quantity}× ` : ""}{row.label}</th>
              {CORE_NUTRITION_KEYS.map((key) => (
                <td key={key} className={`py-1.5 text-right font-semibold ${row.values[key] === undefined ? "text-slate-400" : "text-slate-700 dark:text-slate-200"}`}>{cell(key, row.values[key])}</td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-slate-200 dark:border-divider">
            <th scope="row" className="py-1.5 text-left font-extrabold text-slate-900 dark:text-slate-50">Total</th>
            {CORE_NUTRITION_KEYS.map((key) => (
              <td key={key} className={`py-1.5 text-right font-extrabold ${macroColorTokens[key].valueClassName}`}>{formatCoveredMacro(key, result.totals[key], result.coverage[key])}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="mt-1.5 text-[11px] font-medium text-slate-400">— not listed by the restaurant · + at least this much</p>
    </div>
  );
}

// B3: a neutral full-width bar under the total row. Collapsed by default;
// tapping toggles the minimal table. Only the chevron changes when open.
// `tableFirst` puts the table above the bar (bottom islands open upward).
export default function NutritionBreakdown({ result, tableFirst = false, className = "" }: {
  result: NutritionCoverageTotals; tableFirst?: boolean; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (result.isComplete || result.rows.length < 2) return null;
  const summary = describeNutritionCoverage(result);
  const table = open ? <div id={id}><NutritionBreakdownTable result={result} /></div> : null;
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {tableFirst ? table : null}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-left focus-ring dark:bg-app-background"
      >
        <Info size={16} strokeWidth={2.4} className="shrink-0 text-slate-400" aria-hidden="true" />
        <span className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-slate-600 dark:text-slate-300">{summary}</span>
        <ChevronDown size={16} strokeWidth={2.6} aria-hidden="true" className={`shrink-0 text-slate-400 transition-transform duration-150 ${(tableFirst ? !open : open) ? "rotate-180" : ""}`} />
      </button>
      {tableFirst ? null : table}
    </div>
  );
}
