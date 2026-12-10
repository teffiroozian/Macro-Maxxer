import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import { formatCoveredMacro } from "@/lib/nutrition";
import type { CartItem } from "@/types/cart";

const MACROS = [["calories", "Calories"], ["protein", "Protein"], ["carbs", "Carbs"], ["totalFat", "Fat"]] as const;
const VALUE = { sm: "text-sm", md: "text-[17px]", lg: "text-[19px]" };

const INLINE = { calories: "cal", protein: "pro", carbs: "carb", totalFat: "fat" };

function macroValues(items: CartItem[]) {
  const { totals, coverage } = buildCartNutritionCoverage(items);
  return MACROS.map(([key, label]) => ({
    key, label,
    value: formatCoveredMacro(key, totals[key], coverage[key]),
    color: macroColorTokens[key].valueClassName,
  }));
}

export function SavedInlineMacros({ items, className = "" }: { items: CartItem[]; className?: string }) {
  return (
    <span className={`flex flex-wrap gap-x-2.5 text-[13px] leading-[18px] tabular-nums ${className}`}>
      {macroValues(items).map(({ key, value, color }) => (
        <span key={key} className="whitespace-nowrap"><span className={`font-bold ${color}`}>{value}</span> <span className="text-slate-500 dark:text-slate-400">{INLINE[key]}</span></span>
      ))}
    </span>
  );
}

// "start" packs the four cells to the left with even gaps; each cell stays centered.
export default function SavedMacros({ items, size, align = "spread", className = "" }: { items: CartItem[]; size: keyof typeof VALUE; align?: "spread" | "start"; className?: string }) {
  return (
    <span className={`${align === "start" ? "flex gap-4" : "grid grid-cols-4"} ${className}`}>
      {macroValues(items).map(({ key, label, value, color }) => (
        <span key={key} className="block min-w-0 text-center">
          <span className={`block truncate font-heading font-bold leading-tight tracking-[-0.02em] tabular-nums ${VALUE[size]} ${color}`}>{value}</span>
          <span className={`mt-0.5 block text-slate-500 dark:text-slate-400 ${size === "lg" ? "text-[13px]" : "text-xs"}`}>{label}</span>
        </span>
      ))}
    </span>
  );
}
