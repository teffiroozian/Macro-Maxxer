"use client";
import { useRef, useState } from "react";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import type { ItemImagePresentation, ItemVariant, MenuItem } from "@/types/menu";
import NativeImageWell from "./NativeImageWell";
import { formatDelta, formatMacro, MACRO_KEYS, subMacros, type Macros } from "./nativeItemModel";
import { CARD_RING, CARD_RING_SELECTED, CheckBadge, Radio, ringTransition } from "./NativeSectionCard";

// One choice set for every restaurant: item options, sides and drinks all use it.
// 2–4 choices → 2-column cards (all visible). 5+ → rows, first 5 + "Show all".
export const CARD_LAYOUT_MAX = 4;
const LIST_PREVIEW = 5;

export type ChoiceEntry = {
  id: string;
  label: string;
  image?: string;
  presentation?: ItemImagePresentation;
  macros: Macros;
  none?: "side" | "drink";
};

const MACRO_WORD: Record<string, string> = { calories: "calories", protein: "protein", carbs: "carbs", totalFat: "fat" };

// Compact macro row: number on top, small lowercase label under it.
export function NativeMacroLine({ macros, delta, align = "between" }: { macros: Macros; delta?: Macros | null; align?: "between" | "start" }) {
  return (
    <div className={`flex ${align === "start" ? "gap-4" : "justify-between gap-1"}`} aria-hidden="true">
      {MACRO_KEYS.map((key) => (
        <div key={key} className="flex min-w-0 flex-col items-center gap-[3px]">
          <span className={`font-heading text-[11.5px] font-bold leading-none tabular-nums ${macroColorTokens[key].valueClassName}`}>{formatMacro(key, macros[key])}</span>
          <span className="text-[9.5px] leading-none text-slate-500 dark:text-slate-400">{MACRO_WORD[key]}</span>
          {delta !== undefined ? (
            <span className={`min-h-[10px] text-[9.5px] font-semibold leading-none tabular-nums opacity-60 ${macroColorTokens[key].valueClassName}`}>{delta ? formatDelta(key, delta[key]) : ""}</span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

// Faint side or drink outline under a "none" symbol, so empty choices aren't blank.
export function NativeNoneArt({ kind, size = 56 }: { kind: "side" | "drink" | "meat" | "plain"; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g opacity="0.35">
        {kind === "side"
          ? <><path d="M22 32h20l-2.5 18h-15z" fill="#94a3b8" /><path d="M25 32l-1-11M30 32V19M35 32v-12M40 32l1-10" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" /></>
          : kind === "drink"
            ? <><path d="M23 22h18l-2.5 28h-13z" fill="#94a3b8" /><path d="M33 22l4-9" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" /></>
            : kind === "meat"
              // A drumstick across the slash: meaty end top-left, bone bottom-right.
              ? <><ellipse cx="27" cy="27" rx="13" ry="10.5" transform="rotate(45 27 27)" fill="#94a3b8" /><path d="M35 35l8 8" stroke="#94a3b8" strokeWidth="5" strokeLinecap="round" /><circle cx="46" cy="42" r="3.6" fill="#94a3b8" /><circle cx="42" cy="46" r="3.6" fill="#94a3b8" /></>
              : null}
      </g>
      <circle cx="32" cy="32" r="26" fill="none" stroke="#94a3b8" strokeWidth="3.5" />
      <path d="M14 50L50 14" stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

// Quiet "See difference" link with a small switch: shows each option's macros against the current pick.
export function NativeDiffToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="flex h-7 items-center gap-2 text-[12.5px] font-medium text-slate-500 focus-ring dark:text-slate-400">
      <span className="underline decoration-slate-300 underline-offset-[3px]">See difference</span>
      <span aria-hidden="true" className={`relative h-[16px] w-[28px] rounded-full transition-colors duration-200 motion-reduce:transition-none ${on ? "bg-accent-strong" : "bg-slate-300"}`}>
        <span className={`absolute left-[2px] top-[2px] size-3 rounded-full bg-white shadow-sm transition-transform duration-200 motion-reduce:transition-none dark:bg-surface-card ${on ? "translate-x-3" : ""}`} />
      </span>
    </button>
  );
}

function Art({ entry, className }: { entry: ChoiceEntry; className: string }) {
  if (entry.none) return <span className={`flex items-center justify-center bg-[#f1f5f9] dark:bg-surface-hover ${className}`}><NativeNoneArt kind={entry.none} /></span>;
  return <NativeImageWell src={entry.image} presentation={entry.presentation} className={className} />;
}

export default function NativeChoiceSet({ label, entries, selectedId, onSelect, compare = false, rows = false }: {
  label: string; entries: ChoiceEntry[]; selectedId?: string; onSelect: (id: string) => void; compare?: boolean;
  // Sides and drinks always use rows, so the layout doesn't change with the list's length.
  rows?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const selected = entries.find((e) => e.id === selectedId);
  const deltaFor = (entry: ChoiceEntry) => (!compare ? undefined : !selected || entry.id === selected.id ? null : subMacros(entry.macros, selected.macros));

  if (!rows && entries.length <= CARD_LAYOUT_MAX) {
    return (
      <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-[10px] px-5">
        {entries.map((entry) => {
          const isSelected = entry.id === selectedId;
          return (
            <button key={entry.id} type="button" role="radio" aria-checked={isSelected} onClick={() => onSelect(entry.id)}
              className={`relative flex min-w-0 flex-col gap-[10px] rounded-[22px] bg-white px-2 pb-3 pt-2 text-left dark:bg-surface-card ${ringTransition} ${isSelected ? CARD_RING_SELECTED : CARD_RING} focus-ring`}>
              <Art entry={entry} className="h-[84px] rounded-[15px] p-3" />
              <CheckBadge selected={isSelected} size={22} className="right-2 top-2" />
              <span className="line-clamp-2 px-1 font-heading text-[13px] font-bold leading-[1.2] text-slate-900 dark:text-slate-50">{entry.label}</span>
              <span className="px-1">
                {entry.none && !compare
                  ? <span className="text-[12px] text-slate-500 dark:text-slate-400">0 cal</span>
                  : <NativeMacroLine macros={entry.macros} delta={deltaFor(entry)} />}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  // Rows: always keep the selected choice visible in the preview. Picking from the full
  // list folds it back up, so nobody has to scroll past 40 drinks to reach the next step.
  const pick = (id: string) => {
    onSelect(id);
    if (!expanded) return;
    setExpanded(false);
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };
  let visible = entries;
  if (!expanded) {
    visible = entries.slice(0, LIST_PREVIEW);
    if (selected && !visible.includes(selected)) visible = [...visible.slice(0, LIST_PREVIEW - 1), selected];
  }
  return (
    <div ref={listRef} className="flex scroll-mb-[200px] scroll-mt-24 flex-col gap-2 px-5">
      <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
        {visible.map((entry) => {
          const isSelected = entry.id === selectedId;
          return (
            <button key={entry.id} type="button" role="radio" aria-checked={isSelected} onClick={() => pick(entry.id)}
              className={`flex w-full items-center gap-3 rounded-[18px] bg-white text-left dark:bg-surface-card ${entry.none ? "min-h-[52px] px-[10px] py-2" : "min-h-16 p-[10px]"} ${ringTransition} ${isSelected ? CARD_RING_SELECTED : CARD_RING} focus-ring`}>
              {entry.none
                ? <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-[#f1f5f9] dark:bg-surface-hover"><NativeNoneArt kind={entry.none} size={32} /></span>
                : <Art entry={entry} className="size-14 flex-none rounded-xl p-1.5" />}
              {entry.none ? (
                <span className="flex-1 font-heading text-[13px] font-bold text-slate-900 dark:text-slate-50">{entry.label}</span>
              ) : (
                <span className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="truncate font-heading text-[13px] font-bold leading-[1.2] text-slate-900 dark:text-slate-50">{entry.label}</span>
                  <NativeMacroLine macros={entry.macros} delta={deltaFor(entry)} align="start" />
                </span>
              )}
              <Radio selected={isSelected} />
            </button>
          );
        })}
      </div>
      {entries.length > LIST_PREVIEW ? (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="min-h-11 text-sm font-bold text-accent-strong focus-ring">
          {expanded ? "Show less" : `Show all ${entries.length}`}
        </button>
      ) : null}
    </div>
  );
}

// Section title: the official group name when the data has one, else a guess from the labels.
export function optionsTitle(item: MenuItem, variants: ItemVariant[]): string {
  if (item.variantGroupLabel?.trim()) return item.variantGroupLabel.trim();
  const labels = variants.map((v) => v.label.toLowerCase());
  const all = (re: RegExp) => labels.length > 0 && labels.every((l) => re.test(l));
  if (all(/\b(\d+\s*(ct|count|pc|pcs|piece|pieces))\b/)) return "Count";
  if (all(/\b(kids?|small|medium|large|regular|short|tall|grande|venti|trenta|mini|\d+\s*(oz|fl oz))\b/)) return "Size";
  if (item.servingType === "drink" || item.categories?.some((c) => /drink|beverage|shake|soda|tea|coffee/i.test(c))) return "Flavor";
  return "Options";
}

