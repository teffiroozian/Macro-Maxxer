"use client";
import { useRef, useState, type ReactNode } from "react";
import { useNoScrollBehind, useRubberBand } from "@/hooks/useRubberBand";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";

// One sort control for every list in the app: menu sections, sides, drinks,
// customize tabs and sauces. A plain underlined "Sort: …" trigger opens a menu
// of icon rows with radio marks.
export type SortChoice<V extends string> = { value: V; label: string; Icon: LucideIcon };

export function NativeSortRow<V extends string>({ title, value, options, onChange, label, className = "", onMenuChange, menuAlign = "left" }: {
  title: string; value: V; options: SortChoice<V>[]; onChange: (value: V) => void;
  // Shown on the trigger when the value isn't one of the options (the menu's "Custom").
  label?: string; className?: string; onMenuChange?: (open: boolean) => void;
  // "right": the row sits at the right edge (beside a section title), so the menu opens leftwards.
  menuAlign?: "left" | "right";
}) {
  const [menu, setMenu] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  useRubberBand(list, menu);
  useNoScrollBehind(behind, menu);
  const toggle = (next: boolean) => { setMenu(next); onMenuChange?.(next); };
  const current = label ?? options.find((o) => o.value === value)?.label;
  return (
    <div className={`relative flex items-center gap-1.5 ${className}`}>
      <span className="text-[13px] text-slate-500 dark:text-slate-400">Sort</span>
      <button type="button" aria-haspopup="listbox" aria-expanded={menu} aria-label={`Sort ${title}, ${current}`} onClick={() => toggle(!menu)}
        className="flex h-8 cursor-pointer items-center gap-1 text-[13px] font-semibold text-slate-900 underline decoration-slate-300 underline-offset-[3px] focus-ring dark:text-slate-50">
        {current}<ChevronDown size={11} strokeWidth={3} className="text-slate-500 dark:text-slate-400" aria-hidden="true" />
      </button>
      {menu ? (
        <>
          <div ref={behind} aria-hidden="true" className="fixed inset-0 z-[5]" onClick={() => toggle(false)} />
          <div ref={list} role="radiogroup" aria-label={`Sort ${title}`} className={`native-menu-pop absolute ${menuAlign === "right" ? "native-menu-pop-right right-0" : "left-6"} top-full z-10 -mt-1 w-[232px] rounded-[18px] bg-white px-3 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_16px_32px_-12px_rgb(15_23_42/0.35)] dark:bg-surface-card`}>
            {options.map(({ value: option, label: optionLabel, Icon }) => {
              const on = option === value;
              return (
                <button key={option} type="button" role="radio" aria-checked={on} onClick={() => { toggle(false); onChange(option); }}
                  className="flex h-11 w-full cursor-pointer items-center gap-2.5 border-t border-slate-100 text-left first:border-t-0 focus-ring dark:border-divider">
                  <Icon size={18} strokeWidth={on ? 2.4 : 2.1} className={`shrink-0 ${on ? "text-accent-strong" : "text-slate-500 dark:text-slate-400"}`} aria-hidden="true" />
                  <span className={`min-w-0 flex-1 truncate text-[14px] ${on ? "font-bold text-slate-900 dark:text-slate-50" : "font-medium text-slate-700 dark:text-slate-200"}`}>{optionLabel}</span>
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
  const [menu, setMenu] = useState(false);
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
      <div inert={!open} className={`transition-[height,opacity] duration-200 ease-out motion-reduce:transition-none ${open ? "h-[42px] opacity-100" : "h-0 opacity-0"} ${menu ? "overflow-visible" : "overflow-hidden"}`}>
        <div className={`flex items-center justify-between gap-3 pb-2.5 ${rowClassName}`}>
          <NativeSortRow title={title} value={value} options={options} onChange={onChange} label={label} onMenuChange={setMenu} />
          {rowTrailing}
        </div>
      </div>
    </>
  );
}
