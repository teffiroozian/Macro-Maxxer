import { MacroStack } from "@/components/native/kit/MacroDisplay";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import type { CartItem } from "@/types/cart";

// Saved meals, orders and history on the kit macro display (A2.1).
// "s" for rows and small cards, "m" for meal cards and sheets.
export default function SavedMacros({ items, size, align = "spread", className = "" }: { items: CartItem[]; size: "s" | "m"; align?: "spread" | "start" | "left"; className?: string }) {
  const { totals, coverage } = buildCartNutritionCoverage(items);
  return <MacroStack values={totals} coverage={coverage} size={size} align={align} className={className} />;
}
