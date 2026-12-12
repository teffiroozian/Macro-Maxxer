"use client";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { MAX_ORDER_QUANTITY } from "@/components/native/item/NativeOrderIsland";
import NativeProteinScorePill from "@/components/native/restaurant/NativeProteinScorePill";
import { NativeMacroLine } from "@/components/native/item/NativeChoiceLayout";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import MacroTotalRow, { canScoreProtein } from "@/components/native/nutrition/MacroTotalRow";
import NutritionBreakdown from "@/components/native/nutrition/NutritionBreakdown";
import { CORE_NUTRITION_KEYS, getProteinPer100Calories, scaleCoverageTotals, sumNutritionWithCoverage } from "@/lib/nutrition";
import type { MenuItem } from "@/types/menu";
import { nutritionOf, type ChipotleBuild } from "./useChipotleBuild";
import { roundCalories } from "@/lib/calorieRounding";

const NOUNS: Record<string, string> = { bowl: "bowl", burrito: "burrito", quesadilla: "quesadilla", salad: "salad", "kids-meal": "kid's meal" };

// The floating macro card. Tapping its top row opens the review in place.
export default function ChipotleBuildIsland({ build, onAdd, submitLabel = "Add to order", initialQuantity = 1 }: { build: ChipotleBuild; onAdd: (quantity: number) => void; submitLabel?: string; initialQuantity?: number }) {
  const [expanded, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(initialQuantity);
  const items = build.selectedIds.flatMap((id) => { const item = build.byId.get(id); return item ? [item] : []; });
  const title = build.entree === "tacos" ? `${build.count} ${build.count === 1 ? "taco" : "tacos"}` : `Your ${NOUNS[build.entree] ?? "build"}`;
  const empty = items.length === 0;
  const open = expanded && !empty;
  // Coverage comes from the listed values; totals stay the builder's (portions applied),
  // which already equal the known minimum for a partially listed macro.
  const listed = sumNutritionWithCoverage(items.map((item) => ({ key: item.id ?? item.name, label: item.name, nutrition: nutritionOf(item) })));
  const coverage = { ...listed, totals: Object.fromEntries(CORE_NUTRITION_KEYS.map((key) => [key, listed.coverage[key] === "none" ? NaN : build.macros[key]])) as typeof listed.totals };
  const islandCoverage = scaleCoverageTotals(coverage, quantity);
  const score = canScoreProtein(coverage) ? getProteinPer100Calories(build.macros.protein, build.macros.calories) : undefined;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const submit = () => {
    onAdd(quantity);
    setQuantity(1);
    setOpen(false);
  };

  return (
    <>
      <div aria-hidden="true" onClick={() => setOpen(false)} className={`fixed inset-0 z-[29] bg-slate-900/40 transition-opacity duration-300 motion-reduce:transition-none ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <section aria-label={open ? `${title}, review` : title} className="fixed inset-x-[10px] bottom-[calc(var(--native-nav-bottom)+72px)] z-30 mx-auto flex max-w-[464px] flex-col gap-2.5 rounded-[30px] bg-white px-2 pb-2 pt-2 text-slate-900 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6] dark:bg-surface-card dark:text-slate-50">
        <button type="button" aria-expanded={open} disabled={empty} onClick={() => setOpen(!open)} className="flex h-11 cursor-pointer items-center gap-2 rounded-[22px] pl-1.5 pr-2 text-left disabled:cursor-default focus-ring">
          {open ? null : (
            <span aria-hidden="true" className="flex pl-2">
              {items.slice(0, 5).map((item) => (
                <RestaurantItemImage key={item.id} src={item.image} alt="" containerClassName="-ml-2 size-7 overflow-hidden rounded-full border-2 border-white bg-slate-100 shadow-[0_1px_2px_rgb(15_23_42/0.2)]" fallback={<CutleryIcon className="size-3 text-slate-400" />} />
              ))}
            </span>
          )}
          <span className={`min-w-0 flex-1 truncate ${open ? "pl-1.5 font-heading text-[17px] font-bold tracking-[-0.02em]" : "text-sm font-bold"}`}>
            {open ? title : empty ? `${title} · Pick your ingredients` : `${title} · ${items.length} ${items.length === 1 ? "item" : "items"}`}
          </span>
          {empty ? null : (
            <span className="flex shrink-0 items-center gap-[3px] text-sm font-extrabold text-accent-strong">
              {open ? "Hide" : "Review"}{open ? <ChevronDown size={16} strokeWidth={2.8} aria-hidden="true" /> : <ChevronUp size={16} strokeWidth={2.8} aria-hidden="true" />}
            </span>
          )}
        </button>

        {/* The review grows open and folds shut (rows 0fr <-> 1fr animate the real height). */}
        {empty ? null : (
          <div inert={!open} className={`-mt-1 grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.25,0.8,0.3,1)] motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "-mb-2.5 grid-rows-[0fr] opacity-0"}`}>
            <div className="min-h-0 overflow-hidden">
              <div className="overflow-y-auto overscroll-contain px-2" style={{ maxHeight: "max(180px, calc(var(--app-viewport-height) - var(--safe-area-top) - var(--native-nav-bottom) - 400px))" }}>
                {score !== undefined ? <div className="mb-1.5"><NativeProteinScorePill score={score} /></div> : null}
                <ul aria-label="In your build">
                  {items.map((item) => <ReviewRow key={item.id} item={item} build={build} />)}
                </ul>
              </div>
            </div>
          </div>
        )}

        <div className="mx-2 h-px bg-surface-well dark:bg-app-background" />
        {empty ? null : <NutritionBreakdown result={islandCoverage} tableFirst className="px-1" />}
        <MacroTotalRow result={islandCoverage} />
        {quantity > 1 ? <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">Total for {quantity}</p> : null}
        <div className="flex gap-1.5">
          <div className="flex h-[52px] items-center rounded-[26px] bg-slate-100 dark:bg-surface-hover">
            <button type="button" onClick={() => setQuantity(quantity - 1)} disabled={quantity <= 1} aria-label="Decrease quantity" className="flex h-[52px] w-11 cursor-pointer items-center justify-center disabled:opacity-30 focus-ring">
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
            <span className="min-w-4 text-center text-[17px] font-bold tabular-nums" aria-label={`Quantity ${quantity}`}>{quantity}</span>
            <button type="button" onClick={() => setQuantity(quantity + 1)} disabled={quantity >= MAX_ORDER_QUANTITY} aria-label="Increase quantity" className="flex h-[52px] w-11 cursor-pointer items-center justify-center disabled:opacity-30 focus-ring">
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
          </div>
          <button type="button" onClick={submit} disabled={empty} className="h-[52px] flex-1 cursor-pointer rounded-[26px] bg-accent-strong text-[16.5px] font-bold text-white shadow-elev-brand transition-transform duration-120 active:scale-[.99] disabled:opacity-50 motion-reduce:active:scale-100 focus-ring">{submitLabel}</button>
        </div>
      </section>
    </>
  );
}

function ReviewRow({ item, build }: { item: MenuItem; build: ChipotleBuild }) {
  const id = item.id ?? "";
  const nutrition = nutritionOf(item);
  const control = build.portionControl(item);
  const fixed = build.isLocked(id) || build.isShell(id);
  const value = (key: "calories" | "protein" | "carbs" | "totalFat") => (Number.isFinite(nutrition[key]) ? (key === "calories" ? roundCalories(nutrition[key] as number) : Math.round(nutrition[key] as number)) : NaN);
  return (
    <li className="flex items-center gap-2.5 border-t border-surface-well py-2.5 first:border-t-0">
      <RestaurantItemImage src={item.image} alt="" imagePresentation={item.imagePresentation} containerClassName="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100" fallback={<CutleryIcon className="size-4 text-slate-400" />} />
      <span className="block min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-bold">{item.name}</span>
        <span className="mt-1.5 block"><NativeMacroLine macros={{ calories: value("calories"), protein: value("protein"), carbs: value("carbs"), totalFat: value("totalFat") }} align="start" /></span>
      </span>
      {control && !control.disabled ? (
        <label className="relative flex h-7 shrink-0 items-center gap-[3px] rounded-full bg-slate-100 pl-2.5 pr-2 text-[12.5px] font-extrabold text-slate-700 focus-within:ring-2 focus-within:ring-accent dark:bg-surface-hover dark:text-slate-200">
          {build.portionLabel(item)}<ChevronDown size={11} strokeWidth={3} aria-hidden="true" />
          <select aria-label={`${item.name} portion`} value={control.selected} onChange={(event) => build.setPortion(item, event.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
            {control.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
      ) : control?.disabled ? (
        <span className="flex h-7 shrink-0 items-center rounded-full bg-slate-100 px-2.5 text-[12.5px] font-extrabold text-slate-700 dark:bg-surface-hover dark:text-slate-200">Half</span>
      ) : fixed ? (
        <span className="flex h-7 shrink-0 items-center rounded-full bg-slate-100 px-2.5 text-[12.5px] font-extrabold text-slate-500 dark:bg-surface-hover dark:text-slate-400">Included</span>
      ) : null}
      {fixed ? <span aria-hidden="true" className="w-7 shrink-0" /> : (
        <button type="button" onClick={() => build.toggle(item)} aria-label={`Remove ${item.name}`} className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 active:bg-slate-100 focus-ring dark:active:bg-surface-hover"><X size={15} strokeWidth={2.6} aria-hidden="true" /></button>
      )}
    </li>
  );
}
