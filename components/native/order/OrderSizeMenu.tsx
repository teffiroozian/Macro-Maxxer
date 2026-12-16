"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { useNoScrollBehind, useRubberBand } from "@/hooks/useRubberBand";
import { roundCalories } from "@/lib/calorieRounding";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { sizeText } from "@/lib/native/orderSizes";
import type { ItemVariant, MenuItem } from "@/types/menu";

// The grey size label on an order row, with an arrow: tap for every size and its calories, pick one
// and the row switches in place (Review panel Q2, Tef 2026-12-15). Same look as the Sort menu.
export default function OrderSizeMenu({ name, item, sizes, current, onPick }: {
  name: string;
  item: MenuItem;
  sizes: ItemVariant[];
  current?: ItemVariant;
  onPick: (variant: ItemVariant) => void;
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
        className="relative z-[1] mt-1.5 inline-flex h-7 w-fit cursor-pointer items-center gap-[3px] rounded-full bg-slate-100 pl-2.5 pr-2 text-[12.5px] font-semibold text-slate-700 active:bg-slate-200 dark:bg-surface-hover dark:text-slate-200 focus-ring">
        {label}<ChevronDown size={12} strokeWidth={3} aria-hidden="true" className="text-slate-500" />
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
