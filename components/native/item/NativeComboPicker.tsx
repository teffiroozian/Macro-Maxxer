"use client";
import { useState } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { getDefaultVariantId } from "@/lib/menuItemCalculations";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import type { MenuItem } from "@/types/menu";
import { NO_DRINK_OPTION, NO_SIDE_OPTION } from "@/lib/comboMeals";
import NativeChoiceSet, { type ChoiceEntry } from "./NativeChoiceLayout";
import { toMacros } from "./nativeItemModel";

type GroupProps = {
  title: string;
  options: MenuItem[];
  selectedId?: string;
  selectedVariantId?: string;
  onSelect: (id: string) => void;
  onSelectVariant: (variantId: string) => void;
};

function SizeControl({ option, selectedVariantId, onSelectVariant }: { option: MenuItem; selectedVariantId?: string; onSelectVariant: (id: string) => void }) {
  const variants = option.variants ?? [];
  if (variants.length < 2 || option.hideVariantSelector || option.disableVariantSelector) return null;
  return (
    <div role="radiogroup" aria-label={`${option.name} size`} className="flex rounded-xl bg-[#f1f5f9] p-[3px]">
      {variants.map((variant) => {
        const selected = variant.id === selectedVariantId;
        return (
          <button key={variant.id} type="button" role="radio" aria-checked={selected} onClick={() => onSelectVariant(variant.id)}
            className={`min-h-8 rounded-[9px] px-[11px] py-1.5 text-[12.5px] font-bold transition-[background-color,color,box-shadow] duration-200 motion-reduce:transition-none ${selected ? "bg-white text-slate-900 shadow-[0_1px_4px_rgba(15,23,42,0.14)]" : "text-slate-500"} focus-ring`}>
            {variant.label}
          </button>
        );
      })}
    </div>
  );
}

// Same sort control as a full-menu section, without ranks. Defaults to lowest calories.
type ChoiceSort = "lowest-calories" | "highest-protein" | "lowest-carbs" | "menu-order";
const CHOICE_SORTS: { value: ChoiceSort; label: string }[] = [
  { value: "lowest-calories", label: "Lowest calories" },
  { value: "highest-protein", label: "High protein" },
  { value: "lowest-carbs", label: "Lowest carbs" },
  { value: "menu-order", label: "Menu order" },
];

function sortEntries(entries: ChoiceEntry[], sort: ChoiceSort): ChoiceEntry[] {
  if (sort === "menu-order") return entries;
  const value = (e: ChoiceEntry) => sort === "lowest-calories" ? e.macros.calories : sort === "lowest-carbs" ? e.macros.carbs : -e.macros.protein;
  // "No side" / "No drink" stay first.
  return [...entries].sort((a, b) => Number(!!b.none) - Number(!!a.none) || (a.none ? 0 : value(a) - value(b)));
}

function SortControl({ title, sort, onChange }: { title: string; sort: ChoiceSort; onChange: (s: ChoiceSort) => void }) {
  const [open, setOpen] = useState(false);
  const label = CHOICE_SORTS.find((o) => o.value === sort)?.label;
  return (
    <div className="relative flex items-center gap-2 px-5">
      <span className="text-[13px] text-slate-500">Sort</span>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`Sort ${title}, ${label}`} onClick={() => setOpen((v) => !v)}
        className="flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-2.5 text-[13px] font-semibold text-slate-900 focus-ring">
        {label}<ChevronDown size={11} strokeWidth={3} className="text-slate-500" aria-hidden="true" />
      </button>
      {open ? (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[5]" onClick={() => setOpen(false)} />
          <ul role="listbox" aria-label={`Sort ${title}`} className="native-menu-pop absolute left-14 top-full z-10 mt-1 w-[190px] rounded-[14px] bg-white p-1 text-[13px] shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_16px_32px_-12px_rgb(15_23_42/0.35)]">
            {CHOICE_SORTS.map((option) => (
              <li key={option.value}>
                <button type="button" role="option" aria-selected={option.value === sort} onClick={() => { setOpen(false); onChange(option.value); }}
                  className={`flex h-9 w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 text-left focus-ring ${option.value === sort ? "bg-slate-100 font-bold" : "active:bg-slate-100"}`}>
                  {option.label}{option.value === sort ? <Check size={14} strokeWidth={3} className="text-accent-strong" aria-hidden="true" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function ChoiceGroup({ title, options, selectedId, selectedVariantId, onSelect, onSelectVariant, className = "", sortable = false }: GroupProps & { className?: string; sortable?: boolean }) {
  const [sort, setSort] = useState<ChoiceSort>("lowest-calories");
  const [sortOpen, setSortOpen] = useState(false);
  if (options.length === 0) return null;
  const canSort = sortable && options.length > 2;
  const selected = options.find((o) => (o.id ?? o.name) === selectedId);
  const currentLabel = selected?.variants?.find((v) => v.id === selectedVariantId)?.label;
  const entries: ChoiceEntry[] = options.map((option) => {
    const id = option.id ?? option.name;
    const variants = option.variants ?? [];
    const variant = (id === selectedId ? variants.find((v) => v.id === selectedVariantId) : variants.find((v) => v.label === currentLabel))
      ?? variants.find((v) => v.id === getDefaultVariantId(option));
    const none = id === NO_SIDE_OPTION.id ? "side" as const : id === NO_DRINK_OPTION.id ? "drink" as const : undefined;
    return { id, label: option.name, image: variant?.image ?? option.image, presentation: option.imagePresentation, macros: toMacros(resolveMenuItemVariantNutrition(option, variant)), none };
  });
  return (
    <div className={`flex flex-col gap-[10px] ${className}`}>
      <div className="flex min-h-8 items-center justify-between gap-3 px-5">
        <h3 className="flex items-center gap-1 font-heading text-[15px] font-bold text-slate-900">{title}
          {canSort ? (
            <button type="button" aria-expanded={sortOpen} aria-label={`Sort ${title}`} onClick={() => setSortOpen((v) => !v)}
              className="relative flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-400 before:absolute before:-inset-1.5 focus-ring">
              {sortOpen ? <ChevronUp size={15} strokeWidth={3} aria-hidden="true" /> : <ChevronDown size={15} strokeWidth={3} aria-hidden="true" />}
            </button>
          ) : null}
        </h3>
        {selected ? <SizeControl option={selected} selectedVariantId={selectedVariantId} onSelectVariant={onSelectVariant} /> : null}
      </div>
      {canSort ? (
        // Hidden until the arrow is tapped, sliding open like the menu's section sorts.
        <div inert={!sortOpen} className={`-mt-[10px] transition-[height,opacity] duration-200 ease-out motion-reduce:transition-none ${sortOpen ? "h-[42px] overflow-visible opacity-100" : "h-0 overflow-hidden opacity-0"}`}>
          <div className="pt-[10px]"><SortControl title={title} sort={sort} onChange={setSort} /></div>
        </div>
      ) : null}
      <NativeChoiceSet label={title} entries={sortable ? sortEntries(entries, sort) : entries} selectedId={selectedId} onSelect={onSelect} />
    </div>
  );
}

export default function NativeComboPicker({ sides, drinks, bundles, sideProps, drinkProps, selectedBundleId, onSelectBundle }: {
  sides: MenuItem[]; drinks: MenuItem[]; bundles: MenuItem[];
  sideProps: Omit<GroupProps, "title" | "options">; drinkProps: Omit<GroupProps, "title" | "options">;
  selectedBundleId?: string; onSelectBundle: (id: string) => void;
}) {
  return (
    <>
      <ChoiceGroup title="Side" options={sides} {...sideProps} sortable />
      <ChoiceGroup title="Drink" options={drinks} {...drinkProps} className="pt-4" sortable />
      {bundles.length > 0 ? (
        <ChoiceGroup title="Meal" options={bundles} selectedId={selectedBundleId} onSelect={onSelectBundle} onSelectVariant={() => {}} className="pt-4" />
      ) : null}
    </>
  );
}
