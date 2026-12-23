"use client";
import { ChevronsUpDown } from "lucide-react";
import AppleMenu from "@/components/native/kit/AppleMenu";
import { roundCalories } from "@/lib/calorieRounding";

export type PortionChoice = { id: string; label: string; calories?: number; disabled?: boolean };

// A portion or size changed in place: a grey pill with the current one and an up-down icon; a tap opens
// Apple's menu with the calories of each. The card never changes height (Tef's S2, 2026-12-23).
export default function PortionMenu({ label, options, selected, onSelect, fallback = "Regular", className = "" }: {
  label: string; options: PortionChoice[]; selected?: string; onSelect: (id: string) => void;
  // Shown when nothing in the list is current.
  fallback?: string;
  className?: string;
}) {
  const current = options.find((option) => option.id === selected);
  return (
    <span className={`pointer-events-auto relative z-[1] inline-flex h-7 w-fit max-w-full shrink-0 items-center gap-1 rounded-full bg-slate-100 pl-3 pr-2 text-xs font-semibold text-slate-700 transition-colors focus-within:ring-2 focus-within:ring-accent-strong active:bg-slate-200 dark:bg-surface-hover dark:text-slate-200 ${className}`}>
      <span aria-hidden="true" className="min-w-0 truncate">{current?.label ?? fallback}</span>
      <ChevronsUpDown size={13} strokeWidth={2.4} aria-hidden="true" className="shrink-0" />
      <AppleMenu label={label} selected={selected} onSelect={onSelect} className="-inset-x-1.5 -inset-y-2 h-[calc(100%+16px)] w-[calc(100%+12px)]"
        options={options.map(({ id, label: name, calories, disabled }) => ({ id, disabled, label: calories === undefined ? name : `${name} · ${roundCalories(calories).toLocaleString("en-US")} cal` }))} />
    </span>
  );
}
