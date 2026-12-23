"use client";
import { ChevronsUpDown } from "lucide-react";
import { roundCalories } from "@/lib/calorieRounding";

export type PortionChoice = { id: string; label: string; calories?: number; disabled?: boolean };

// The portion of a picked ingredient, changed in place: a grey pill (Tef's S2, 2026-12-23) with a real
// <select> on top, so iOS opens its own menu with the checkmark. The card never changes height.
export default function PortionMenu({ label, options, selected, onSelect }: { label: string; options: PortionChoice[]; selected?: string; onSelect: (id: string) => void }) {
  const current = options.find((option) => option.id === selected);
  return (
    <span className="relative inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-slate-100 pl-3 pr-2 text-xs font-semibold text-slate-700 transition-colors focus-within:ring-2 focus-within:ring-accent-strong active:bg-slate-200 dark:bg-surface-hover dark:text-slate-200">
      <span aria-hidden="true">{current?.label ?? "Regular"}</span>
      <ChevronsUpDown size={13} strokeWidth={2.4} aria-hidden="true" className="shrink-0" />
      {/* 16px type keeps iOS from zooming in; the -inset gives a 44px tap area. */}
      <select aria-label={label} value={selected} onChange={(event) => onSelect(event.target.value)} className="absolute -inset-x-1.5 -inset-y-2 w-[calc(100%+12px)] cursor-pointer appearance-none text-base opacity-0">
        {options.map((option) => (
          <option key={option.id} value={option.id} disabled={option.disabled}>{option.label}{option.calories !== undefined ? ` · ${roundCalories(option.calories).toLocaleString("en-US")} cal` : ""}</option>
        ))}
      </select>
    </span>
  );
}
