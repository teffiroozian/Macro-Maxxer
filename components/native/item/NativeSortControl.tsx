"use client";
import { Droplet, Drumstick, Flame, Wheat, Zap } from "lucide-react";
import { NativeSortRow, type SortChoice } from "@/components/native/NativeSectionSort";
import type { Macros } from "./nativeItemModel";

// The menu's section sorts, minus the ones a side or a sauce can't rank by.
export type ChoiceSort = "highest-protein-score" | "highest-protein" | "lowest-calories" | "lowest-carbs" | "lowest-fat";
export const CHOICE_SORTS: SortChoice<ChoiceSort>[] = [
  { value: "highest-protein-score", label: "High Protein Score", Icon: Zap },
  { value: "highest-protein", label: "High protein", Icon: Drumstick },
  { value: "lowest-calories", label: "Lowest calories", Icon: Flame },
  { value: "lowest-carbs", label: "Lowest carbs", Icon: Wheat },
  { value: "lowest-fat", label: "Lowest fat", Icon: Droplet },
];

// Pinned entries ("No side", "None") stay first; unlisted macros sort last.
export function sortByMacros<T>(items: T[], sort: ChoiceSort, macros: (item: T) => Macros, pinned: (item: T) => boolean = () => false): T[] {
  // Protein Score is protein per 100 calories; zero-calorie entries have none and sort last.
  const raw = (m: Macros) => (sort === "highest-protein-score" ? (m.calories > 0 ? -(m.protein / m.calories) : Number.NaN)
    : sort === "lowest-calories" ? m.calories : sort === "lowest-carbs" ? m.carbs : sort === "lowest-fat" ? m.totalFat : -m.protein);
  const value = (item: T) => { const v = raw(macros(item)); return Number.isFinite(v) ? v : Number.POSITIVE_INFINITY; };
  return [...items].sort((a, b) => Number(pinned(b)) - Number(pinned(a)) || (pinned(a) ? 0 : value(a) - value(b)));
}

// For lists with no section title to tap (customize tabs, the sauces sheet).
export default function NativeSortControl({ title, sort, onChange, className = "px-5" }: { title: string; sort: ChoiceSort; onChange: (s: ChoiceSort) => void; className?: string }) {
  return <NativeSortRow title={title} value={sort} options={CHOICE_SORTS} onChange={onChange} className={className} />;
}
