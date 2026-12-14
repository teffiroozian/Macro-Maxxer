import { MacroStack } from "@/components/native/kit/MacroDisplay";

// Home carousels on the kit macro display (A2.1). Missing data on a meal
// shows calories as a known minimum ("+"), like everywhere else.
export default function HomeMacroRow({ totals, approximate = false, align = "spread" }: {
  totals: { calories: number; protein: number; carbs: number; totalFat: number };
  approximate?: boolean;
  align?: "spread" | "start";
}) {
  return <MacroStack values={totals} coverage={approximate ? { calories: "partial" } : undefined} align={align} />;
}
