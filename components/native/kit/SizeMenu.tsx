"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronsUpDown } from "lucide-react";
import { useNoScrollBehind, useRubberBand } from "@/hooks/useRubberBand";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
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
  const [place, setPlace] = useState<{ left: number; top: number; height: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  useRubberBand(list, open);
  useNoScrollBehind(behind, open);
  // Always opens below the pill, over the order island if it has to; a long list scrolls (Tef, 2026-12-16).
  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const want = Math.min(320, sizes.length * 48 + 8);
    // Too close to the bottom: bring the pill up first so the list has room below it.
    const room = window.innerHeight - button.current.getBoundingClientRect().bottom - 22;
    if (room < want) window.scrollBy({ top: want - room, behavior: "instant" });
    const r = button.current.getBoundingClientRect();
    const top = r.bottom + 6;
    setPlace({ left: r.left, top, height: Math.max(120, window.innerHeight - top - 16) });
  }, [open, sizes.length]);
  // Flavors with their own photos (a Float's sodas) show a small photo by each name.
  const photos = new Set(sizes.map((size) => size.image).filter(Boolean)).size > 1;
  const label = current ? sizeText(current.label) : "Size";
  return (
    <>
      <button ref={button} type="button" data-no-swipe="" aria-haspopup="listbox" aria-expanded={open} aria-label={`${name} size: ${label}. Change size`} onClick={() => setOpen(!open)}
        className={`pointer-events-auto relative z-[1] inline-flex h-[26px] w-fit cursor-pointer items-center gap-1 rounded-full bg-slate-100 pl-2.5 pr-[7px] text-[12px] font-semibold leading-none text-slate-700 transition-colors active:bg-slate-200 dark:bg-surface-hover dark:text-slate-200 focus-ring ${className}`}>
        {label}<ChevronsUpDown size={13} strokeWidth={2.4} aria-hidden="true" className="shrink-0" />
      </button>
      {open && typeof document !== "undefined" ? createPortal(
        <>
          <div ref={behind} aria-hidden="true" className="fixed inset-0 z-[90]" onClick={() => setOpen(false)} />
          <div ref={list} role="radiogroup" aria-label={`${name} size`} style={place ? { left: Math.min(place.left, window.innerWidth - (photos ? 288 : 244)), top: place.top, maxHeight: Math.min(320, place.height) } : { visibility: "hidden" }}
            className={`native-menu-pop fixed z-[91] ${photos ? "w-[272px]" : "w-[228px]"} overflow-y-auto overscroll-contain rounded-[18px] bg-white px-3 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_16px_32px_-12px_rgb(15_23_42/0.35)] dark:bg-surface-card`}>
            {sizes.map((size) => {
              const on = size.id === current?.id;
              const calories = resolveMenuItemVariantNutrition(item, size).calories;
              return (
                <button key={size.id} type="button" role="radio" aria-checked={on} onClick={() => { setOpen(false); if (!on) onPick(size); }}
                  className={`flex w-full cursor-pointer items-center gap-2.5 border-t border-slate-100 text-left first:border-t-0 focus-ring dark:border-divider ${photos ? "h-12" : "h-11"}`}>
                  {photos ? (
                    <RestaurantItemImage src={size.image ?? item.image} alt="" imagePresentation={item.imagePresentation} fitFood
                      containerClassName="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-slate-100 dark:bg-image-placeholder" />
                  ) : null}
                  <span className={`min-w-0 flex-1 truncate text-[14px] ${on ? "font-bold text-slate-900 dark:text-slate-50" : "font-medium text-slate-700 dark:text-slate-200"}`}>{sizeText(size.label)}</span>
                  {typeof calories === "number" ? <span className="shrink-0 text-[13px] font-medium tabular-nums text-slate-500 dark:text-slate-400">{roundCalories(calories).toLocaleString("en-US")} cal</span> : null}
                  <span aria-hidden="true" className={`size-[18px] shrink-0 rounded-full ${on ? "border-[6px] border-accent-strong bg-white dark:border-accent dark:bg-surface-card" : "border-2 border-control bg-surface-card"}`} />
                </button>
              );
            })}
          </div>
        </>, document.body) : null}
    </>
  );
}
