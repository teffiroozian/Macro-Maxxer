"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronsUpDown } from "lucide-react";
import { useNoScrollBehind, useRubberBand } from "@/hooks/useRubberBand";
import { roundCalories } from "@/lib/calorieRounding";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { sizeText } from "@/lib/native/orderSizes";
import type { ItemVariant, MenuItem } from "@/types/menu";

// The size you can change in place: a grey pill with the size and an up-down icon (iOS pop-up button);
// tap for every size and its calories, pick one and the row or card switches (Review panel Q2, Tef
// 2026-12-15; Full menu M2 and Your Order Y1, 2026-12-16). Same look as the Sort menu.
export default function SizeMenu({ name, item, sizes, current, onPick, className = "mt-1.5" }: {
  name: string;
  item: MenuItem;
  sizes: ItemVariant[];
  current?: ItemVariant;
  onPick: (variant: ItemVariant) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  useRubberBand(list, open);
  useNoScrollBehind(behind, open);
  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const r = button.current.getBoundingClientRect();
    const height = sizes.length * 44 + 8;
    // Below the label when it fits, else above it.
    const below = r.bottom + 6 + height < window.innerHeight - 16;
    setPlace(below ? { left: r.left, top: r.bottom + 6 } : { left: r.left, bottom: window.innerHeight - r.top + 6 });
  }, [open, sizes.length]);
  const label = current ? sizeText(current.label) : "Size";
  return (
    <>
      <button ref={button} type="button" data-no-swipe="" aria-haspopup="listbox" aria-expanded={open} aria-label={`${name} size: ${label}. Change size`} onClick={() => setOpen(!open)}
        className={`pointer-events-auto relative z-[1] inline-flex h-7 w-fit cursor-pointer items-center gap-1 rounded-full bg-slate-100 pl-2.5 pr-[7px] text-[12.5px] font-semibold leading-none text-slate-700 transition-colors active:bg-slate-200 dark:bg-surface-hover dark:text-slate-200 focus-ring ${className}`}>
        {label}<ChevronsUpDown size={13} strokeWidth={2.4} aria-hidden="true" className="shrink-0" />
      </button>
      {open && typeof document !== "undefined" ? createPortal(
        <>
          <div ref={behind} aria-hidden="true" className="fixed inset-0 z-[90]" onClick={() => setOpen(false)} />
          <div ref={list} role="radiogroup" aria-label={`${name} size`} style={place ? { left: Math.min(place.left, window.innerWidth - 228), top: place.top, bottom: place.bottom } : { visibility: "hidden" }}
            className="native-menu-pop fixed z-[91] max-h-[300px] w-[212px] overflow-y-auto overscroll-contain rounded-[18px] bg-white px-3 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_16px_32px_-12px_rgb(15_23_42/0.35)] dark:bg-surface-card">
            {sizes.map((size) => {
              const on = size.id === current?.id;
              const calories = resolveMenuItemVariantNutrition(item, size).calories;
              return (
                <button key={size.id} type="button" role="radio" aria-checked={on} onClick={() => { setOpen(false); if (!on) onPick(size); }}
                  className="flex h-11 w-full cursor-pointer items-center gap-2.5 border-t border-slate-100 text-left first:border-t-0 focus-ring dark:border-divider">
                  <span className={`min-w-0 flex-1 truncate text-[14px] ${on ? "font-bold text-slate-900 dark:text-slate-50" : "font-medium text-slate-700 dark:text-slate-200"}`}>
                    {sizeText(size.label)}{typeof calories === "number" ? <span className="font-medium text-slate-500 dark:text-slate-400"> · {roundCalories(calories).toLocaleString("en-US")} cal</span> : null}
                  </span>
                  <span aria-hidden="true" className={`size-[18px] shrink-0 rounded-full ${on ? "border-[6px] border-accent-strong bg-white dark:border-accent dark:bg-surface-card" : "border-2 border-control bg-surface-card"}`} />
                </button>
              );
            })}
          </div>
        </>, document.body) : null}
    </>
  );
}
