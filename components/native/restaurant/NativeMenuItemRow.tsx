"use client";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getDefaultMenuItemNutrition } from "@/lib/nutrition";
import { getProteinScore } from "@/lib/native/fullMenu";
import type { MenuItem } from "@/types/menu";
import { bundleCalorieRangeText, bundlePickPrompt, UNKNOWN_NUTRITION } from "@/lib/bundles";
import NativeMacroRow from "./NativeMacroRow";
import NativeProteinScorePill from "./NativeProteinScorePill";
import { roundCalories } from "@/lib/calorieRounding";

const press = "transition-transform duration-120 active:scale-[.99] motion-reduce:active:scale-100 focus-ring";

export function itemLabel(rank: number, item: MenuItem) {
  const prompt = bundlePickPrompt(item);
  if (prompt) return `#${rank} ${item.name}, ${bundleCalorieRangeText(item).replace("–", " to ").replace(" cal", " calories") || "calories depend on your picks"}, ${prompt}`;
  const n = getDefaultMenuItemNutrition(item);
  return `#${rank} ${item.name}, ${roundCalories(n.calories ?? 0)} calories, ${Math.round(n.protein ?? 0)} grams protein`;
}

export default function NativeMenuItemRow({ item, rank, onOpen, onAdd }: { item: MenuItem; rank: number; onOpen: () => void; onAdd: () => void }) {
  const prompt = bundlePickPrompt(item);
  const nutrition = prompt ? UNKNOWN_NUTRITION : getDefaultMenuItemNutrition(item, NaN);
  const score = getProteinScore(item);
  return (
    <li className="relative rounded-[20px] border border-black/8 bg-white shadow-elev-2 dark:border-hairline dark:bg-surface-card">
      <button type="button" onClick={onOpen} aria-label={itemLabel(rank, item)} className={`flex w-full flex-col gap-3 rounded-[20px] p-[14px] text-left ${press}`}>
        <span className="flex items-start gap-3 pr-11" aria-hidden="true">
          <span className="relative block size-[68px] shrink-0">
            <RestaurantItemImage src={item.image} alt="" imagePresentation={item.imagePresentation} containerClassName="size-[68px] overflow-hidden rounded-[14px] bg-slate-100" />
            <span className="absolute -left-1.5 -top-1.5 flex h-[22px] min-w-6 items-center justify-center rounded-[11px] bg-white px-[7px] text-[11.5px] font-bold text-accent-strong shadow-[0_1px_4px_rgba(15,23,42,0.2)] dark:bg-surface-card">#{rank}</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-[3px] pt-0.5">
            <span className="line-clamp-2 font-heading text-[15px] font-bold leading-[1.25] tracking-[-0.02em] text-slate-900 dark:text-slate-50">{item.name}</span>
            {score === undefined ? null : <span className="mt-[3px]"><NativeProteinScorePill score={score} /></span>}
          </span>
        </span>
        <span className="border-t border-slate-100 pt-3 dark:border-divider"><NativeMacroRow nutrition={nutrition} variant="standard" />{prompt ? <span className="mt-2 inline-flex min-h-8 items-center gap-1.5 self-start rounded-full bg-[#e5f2ec] px-3 text-[13px] font-bold text-accent-strong">{prompt}{bundleCalorieRangeText(item) ? ` · ${bundleCalorieRangeText(item)}` : ""}<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></span> : null}</span>
      </button>
      <button type="button" onClick={prompt ? onOpen : onAdd} aria-label={`Add ${item.name}`} className="absolute right-[3px] top-[9px] flex size-11 items-center justify-center focus-ring">
        <span className="flex size-[34px] items-center justify-center rounded-full bg-accent-strong">
          <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></svg>
        </span>
      </button>
    </li>
  );
}
