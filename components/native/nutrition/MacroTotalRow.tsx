"use client";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import type { NutritionCoverageTotals } from "@/lib/nutrition";

// Island and Order bar totals on the kit macro display (A2.1): M, with
// dividers, read aloud when they change. "+" = known minimum, "—" = unlisted.
export default function MacroTotalRow({ result, muted = false }: { result: NutritionCoverageTotals; muted?: boolean }) {
  return <MacroStack values={result.totals} coverage={result.coverage} dividers live muted={muted} />;
}

// Protein Score is hidden whenever protein or calories carry a "+".
export function canScoreProtein(result: NutritionCoverageTotals) {
  return result.coverage.protein === "complete" && result.coverage.calories === "complete" && result.totals.calories > 0;
}
