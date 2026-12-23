"use client";
import type { ReactNode } from "react";
import AppleMenu from "@/components/native/kit/AppleMenu";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";

// One sort control for every list in the app: menu sections, sides, drinks,
// customize tabs and sauces. A plain underlined "Sort: …" trigger opens Apple's menu.
export type SortChoice<V extends string> = { value: V; label: string; Icon: LucideIcon };

export function NativeSortRow<V extends string>({ title, value, options, onChange, label, className = "" }: {
  title: string; value: V; options: SortChoice<V>[]; onChange: (value: V) => void;
  // Shown on the trigger when the value isn't one of the options (the menu's "Custom").
  label?: string; className?: string;
}) {
  const current = label ?? options.find((o) => o.value === value)?.label;
  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <span className="text-[13px] text-slate-500 dark:text-slate-400">Sort</span>
      <span className="relative flex h-8 items-center gap-1 rounded text-[13px] font-semibold text-slate-900 underline decoration-slate-300 underline-offset-[3px] focus-within:ring-2 focus-within:ring-accent-strong dark:text-slate-50">
        <span aria-hidden="true">{current}</span><ChevronDown size={11} strokeWidth={3} className="text-slate-500 dark:text-slate-400" aria-hidden="true" />
        <AppleMenu label={`Sort ${title}`} selected={value} onSelect={(id) => onChange(id as V)} options={options.map((option) => ({ id: option.value, label: option.label }))} />
      </span>
    </div>
  );
}

// A section title (with its count) that opens a sort row under it. The whole
// title row is the button, not just the arrow.
export function NativeSectionSort<V extends string>({ title, count, open, onToggle, value, options, onChange, label, highlighted = false, headingClassName, trailing, rowTrailing, rowClassName = "" }: {
  title: string; count?: number; open: boolean; onToggle: () => void;
  value: V; options: SortChoice<V>[]; onChange: (value: V) => void; label?: string;
  // Green arrow when the section sorts differently from its default.
  highlighted?: boolean; headingClassName: string; trailing?: ReactNode; rowClassName?: string;
  // Shown at the right of the sort row, only while it's open ("Sizes linked").
  rowTrailing?: ReactNode;
}) {
  return (
    <>
      <div className={`flex items-center justify-between gap-3 ${headingClassName}`}>
        <h3 className="min-w-0">
          <button type="button" aria-expanded={open} aria-label={`${title}${count !== undefined ? `, ${count}` : ""}. Sort: ${label ?? options.find((o) => o.value === value)?.label}`} onClick={onToggle}
            className="flex min-h-8 cursor-pointer items-center gap-2 text-left focus-ring">
            <span>{title}</span>
            {count !== undefined ? <span className="text-[15px] font-normal text-slate-500 dark:text-slate-400">{count}</span> : null}
            <span className={`-ml-0.5 flex size-6 items-center justify-center ${highlighted ? "text-accent-strong" : "text-slate-400"}`}>
              {open ? <ChevronUp size={15} strokeWidth={3} aria-hidden="true" /> : <ChevronDown size={15} strokeWidth={3} aria-hidden="true" />}
            </span>
          </button>
        </h3>
        {trailing}
      </div>
      {/* A fixed height animates both ways in every WebKit, so the row slides instead of jumping. */}
      <div inert={!open} className={`transition-[height,opacity] duration-200 ease-out motion-reduce:transition-none ${open ? "h-[42px] opacity-100" : "h-0 opacity-0"} overflow-hidden`}>
        <div className={`flex items-center justify-between gap-3 pb-2.5 ${rowClassName}`}>
          <NativeSortRow title={title} value={value} options={options} onChange={onChange} label={label} />
          {rowTrailing}
        </div>
      </div>
    </>
  );
}
