import { MacroStack } from "@/components/native/kit/MacroDisplay";
import { getRankingCardMacroKeys, type CardDisplayMode } from "@/lib/menuItemCard/rankingMacroDisplay";
import type { Nutrition } from "@/types/nutrition";

// Menu cards on the kit macro display (A2.1): list cards M packed left,
// grid tiles S with "Cal", featured picks M across the width.
export default function MenuMacros({ nutrition, mode = "standard", roomy = false, tile = false, left = false, size, className = "" }: {
  nutrition: Nutrition;
  mode?: CardDisplayMode;
  // Grid tiles: every macro on one row, small numbers.
  tile?: boolean;
  // Featured picks: spread across the card.
  roomy?: boolean;
  size?: "m" | "s" | "row" | "xs";
  // Columns packed close at the start (build-your-own rows and reviews, Tef 2026-12-14).
  left?: boolean;
  className?: string;
}) {
  return (
    <MacroStack
      values={nutrition}
      keys={getRankingCardMacroKeys(undefined, mode)}
      size={tile ? "s" : size ?? "m"}
      align={left ? "left" : tile || roomy ? "spread" : "start"}
      compact={tile}
      className={className}
    />
  );
}
