import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import { getRankingCardMacroKeys, type CardDisplayMode } from "@/lib/menuItemCard/rankingMacroDisplay";
import type { Nutrition } from "@/types/nutrition";
import { roundCalories } from "@/lib/calorieRounding";

const TILE_LABELS = { calories: "cal", protein: "protein", carbs: "carbs", totalFat: "fat", fiber: "fiber" } as const;
const LABELS = { calories: "Calories", protein: "Protein", carbs: "Carbs", totalFat: "Fat", fiber: "Fiber" } as const;

export default function MenuMacros({ nutrition, mode = "standard", columns = 4, roomy = false, tile = false, className = "" }: {
  nutrition: Nutrition;
  mode?: CardDisplayMode;
  columns?: 2 | 4;
  // Grid tiles: every macro on one row, small numbers.
  tile?: boolean;
  // Featured picks: larger numbers, small medium-weight labels.
  roomy?: boolean;
  className?: string;
}) {
  if (tile) {
    return (
      <span aria-hidden="true" className={`flex justify-between gap-1 ${className}`}>
        {getRankingCardMacroKeys(undefined, mode).map((key) => {
          const value = nutrition[key];
          const known = typeof value === "number" && Number.isFinite(value);
          return (
            <span key={key} className="flex min-w-0 flex-col items-center text-center">
              <span className={`block font-heading text-[12px] font-bold leading-[15px] tabular-nums ${known ? macroColorTokens[key].valueClassName : "text-slate-400"}`}>{known ? `${(key === "calories" ? roundCalories(value) : Math.round(value)).toLocaleString("en-US")}${key === "calories" ? "" : "g"}` : "—"}</span>
              <span className="block text-[9px] leading-[12px] text-slate-500 dark:text-slate-400">{TILE_LABELS[key]}</span>
            </span>
          );
        })}
      </span>
    );
  }
  return (
    // Columns size to their content and sit left; each number centers over its label.
    <span aria-hidden="true" className={`grid justify-start ${columns === 4 ? roomy ? "grid-cols-4 gap-x-1" : "grid-cols-[repeat(4,auto)] gap-x-3" : mode === "fiber" ? "grid-cols-[repeat(3,auto)] gap-x-3" : "grid-cols-[repeat(2,auto)] gap-x-5 gap-y-1.5"} ${className}`}>
      {getRankingCardMacroKeys(undefined, mode).map((key) => {
        const value = nutrition[key];
        const known = typeof value === "number" && Number.isFinite(value);
        return (
          <span key={key} className={`flex min-w-0 flex-col items-center text-center ${roomy ? "" : "min-w-[52px]"}`}>
            <span className={`block truncate font-heading font-bold tracking-[-0.02em] tabular-nums ${roomy ? "text-[15.5px] leading-5" : "text-sm leading-[18px]"} ${known ? macroColorTokens[key].valueClassName : "text-slate-400"}`}>{known ? `${(key === "calories" ? roundCalories(value) : Math.round(value)).toLocaleString("en-US")}${key === "calories" ? "" : "g"}` : "—"}</span>
            <span className={`mt-px block leading-[15px] text-slate-500 dark:text-slate-400 ${roomy ? "text-[11px] font-medium" : "text-[10.5px] min-[360px]:text-xs"}`}>{LABELS[key]}</span>
          </span>
        );
      })}
    </span>
  );
}
