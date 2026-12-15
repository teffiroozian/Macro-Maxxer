"use client";
import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useNoScrollBehind, useRubberBand } from "@/hooks/useRubberBand";

// More than 4 sizes or flavors on a menu card (floats, flavors): one pill with the picked choice and how
// many there are; tapping opens the Sort menu's look (Round 10 Z3, Tef 2026-12-14).
export default function SizeDropdown({ title, value, options, onChange, className = "" }: {
  title: string;
  value?: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  useRubberBand(list, open);
  useNoScrollBehind(behind, open);
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <div className={`relative ${className}`}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${title}: ${current?.label}. ${options.length} choices`} onClick={() => setOpen(!open)}
        className="flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-full bg-slate-100 pl-3.5 pr-3 text-left active:bg-slate-200 dark:bg-surface-hover focus-ring">
        <span className="min-w-0 truncate text-[13px] font-bold text-slate-900 dark:text-slate-50">{current?.label}</span>
        <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">{options.length}<ChevronDown size={12} strokeWidth={3} aria-hidden="true" /></span>
      </button>
      {open ? (
        <>
          <div ref={behind} aria-hidden="true" className="fixed inset-0 z-[5]" onClick={() => setOpen(false)} />
          <div ref={list} role="radiogroup" aria-label={title} className="native-menu-pop absolute inset-x-0 bottom-full z-10 mb-1 max-h-[300px] min-w-[180px] overflow-y-auto overscroll-contain rounded-[18px] bg-white px-3 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_16px_32px_-12px_rgb(15_23_42/0.35)] dark:bg-surface-card">
            {options.map((option) => {
              const on = option.value === current?.value;
              return (
                <button key={option.value} type="button" role="radio" aria-checked={on} onClick={() => { setOpen(false); onChange(option.value); }}
                  className="flex h-11 w-full cursor-pointer items-center gap-2.5 border-t border-slate-100 text-left first:border-t-0 focus-ring dark:border-divider">
                  <span className={`min-w-0 flex-1 truncate text-[14px] ${on ? "font-bold text-slate-900 dark:text-slate-50" : "font-medium text-slate-700 dark:text-slate-200"}`}>{option.label}</span>
                  <span aria-hidden="true" className={`size-[18px] shrink-0 rounded-full ${on ? "border-[6px] border-accent-strong bg-white dark:border-accent dark:bg-surface-card" : "border-2 border-control bg-surface-card"}`} />
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}
