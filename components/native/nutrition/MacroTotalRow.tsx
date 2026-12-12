"use client";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import { CORE_NUTRITION_KEYS, formatCoveredMacro, type NutritionCoverageTotals } from "@/lib/nutrition";

const LABELS = { calories: "Calories", protein: "Protein", carbs: "Carbs", totalFat: "Fat" } as const;

// The compact 4-up total row used by item details, islands and bundles.
// Incomplete macros show their known minimum with "+"; unlisted ones show "—".
export default function MacroTotalRow({ result, muted = false }: { result: NutritionCoverageTotals; muted?: boolean }) {
  const label = CORE_NUTRITION_KEYS.map((key) => `${formatCoveredMacro(key, result.totals[key], result.coverage[key])} ${LABELS[key].toLowerCase()}`).join(", ");
  return (
    <div className="flex" aria-live="polite" aria-atomic="true" aria-label={label}>
      {CORE_NUTRITION_KEYS.map((key, index) => (
        <div key={key} className={`flex flex-1 flex-col items-center gap-1 ${index > 0 ? "border-l border-surface-well" : ""}`}>
          <span className={`font-heading text-[15px] font-bold leading-none tabular-nums ${muted ? "text-slate-300" : macroColorTokens[key].valueClassName}`}>{formatCoveredMacro(key, result.totals[key], result.coverage[key])}</span>
          <span className="text-[9.5px] font-bold uppercase leading-none tracking-[0.06em] text-slate-500 dark:text-slate-400">{LABELS[key]}</span>
        </div>
      ))}
    </div>
  );
}

// Protein Score is hidden whenever protein or calories carry a "+".
export function canScoreProtein(result: NutritionCoverageTotals) {
  return result.coverage.protein === "complete" && result.coverage.calories === "complete" && result.totals.calories > 0;
}
