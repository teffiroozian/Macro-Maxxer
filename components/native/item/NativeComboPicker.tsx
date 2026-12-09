"use client";
import { useState } from "react";
import { getDefaultVariantId } from "@/lib/menuItemCalculations";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import type { MenuItem } from "@/types/menu";
import { NO_DRINK_OPTION, NO_SIDE_OPTION } from "@/lib/comboMeals";
import NativeChoiceSet, { type ChoiceEntry } from "./NativeChoiceLayout";
import { toMacros } from "./nativeItemModel";
import { NativeSectionSort } from "@/components/native/NativeSectionSort";
import { CHOICE_SORTS, sortByMacros, type ChoiceSort } from "./NativeSortControl";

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
    <div role="radiogroup" aria-label={`${option.name} size`} className="flex rounded-xl bg-[#f1f5f9] p-[3px] dark:bg-surface-hover">
      {variants.map((variant) => {
        const selected = variant.id === selectedVariantId;
        return (
          <button key={variant.id} type="button" role="radio" aria-checked={selected} onClick={() => onSelectVariant(variant.id)}
            className={`min-h-8 rounded-[9px] px-[11px] py-1.5 text-[12.5px] font-bold transition-[background-color,color,box-shadow] duration-200 motion-reduce:transition-none ${selected ? "bg-white text-slate-900 shadow-[0_1px_4px_rgba(15,23,42,0.14)] dark:bg-surface-card dark:text-slate-50" : "text-slate-500 dark:text-slate-400"} focus-ring`}>
            {variant.label}
          </button>
        );
      })}
    </div>
  );
}

function ChoiceGroup({ title, options, selectedId, selectedVariantId, onSelect, onSelectVariant, className = "", sortable = false }: GroupProps & { className?: string; sortable?: boolean }) {
  // sortable marks the side and drink groups, which always list as rows.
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
      {canSort ? (
        <div>
        <NativeSectionSort title={title} open={sortOpen} onToggle={() => setSortOpen((v) => !v)} value={sort} options={CHOICE_SORTS} onChange={setSort}
          headingClassName="min-h-8 px-5 font-heading text-[15px] font-bold text-slate-900" rowClassName="px-5 pt-1"
          trailing={selected ? <SizeControl option={selected} selectedVariantId={selectedVariantId} onSelectVariant={onSelectVariant} /> : undefined} />
        </div>
      ) : (
        <div className="flex min-h-8 items-center justify-between gap-3 px-5">
          <h3 className="font-heading text-[15px] font-bold text-slate-900 dark:text-slate-50">{title}</h3>
          {selected ? <SizeControl option={selected} selectedVariantId={selectedVariantId} onSelectVariant={onSelectVariant} /> : null}
        </div>
      )}
      <NativeChoiceSet label={title} entries={sortable ? sortByMacros(entries, sort, (e) => e.macros, (e) => Boolean(e.none)) : entries} selectedId={selectedId} onSelect={onSelect} rows={sortable} />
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
