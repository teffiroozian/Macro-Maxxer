import { ArrowUpNarrowWide, LayoutGrid, Rows3, SlidersHorizontal } from "lucide-react";
import { getRankState, isDefaultOrderSort, type SortOption } from "@/lib/menuSections/sortOptions";
import { METRIC_LABELS } from "@/lib/native/restaurantMenu";
import type { MenuLayout } from "./MenuDisplaySheet";

// The list's controls: what is showing and how it is ranked on the left,
// then the layout switch and Refine (rank, categories, nutrition) on the right.
export default function MenuControlsBar({ count, total, noun = "items", sort, activeCount, layout, onLayout, onRefine }: {
  count: number;
  // Set when limits narrow the list: "8 of 39 items".
  total?: number;
  noun?: string;
  sort: SortOption;
  activeCount: number;
  layout: MenuLayout;
  onLayout: (layout: MenuLayout) => void;
  onRefine: () => void;
}) {
  const ranked = !isDefaultOrderSort(sort);
  const { metric, direction } = getRankState(sort);
  const rank = ranked ? `${direction === "highest" ? "Highest" : "Lowest"} ${metric === "protein-score" ? "Protein Score" : METRIC_LABELS[metric].toLowerCase()}` : "Default order";
  const Layout = layout === "grid" ? Rows3 : LayoutGrid;
  const button = "relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-surface-hover focus-ring";
  return (
    <div role="toolbar" aria-label="Menu controls" className="flex items-center gap-0.5 py-2 pl-[18px] pr-2">
      <div role="status" className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold leading-5">{total !== undefined && total !== count ? `${count} of ${total} ${noun}` : `${count} ${count === 1 ? noun.replace(/s$/, "") : noun}`}</p>
        <p className="flex items-center gap-1.5 truncate text-[13.5px] font-medium leading-[18px] text-slate-500 dark:text-slate-400"><ArrowUpNarrowWide size={14} strokeWidth={2.3} aria-hidden="true" />{rank}</p>
      </div>
      <button type="button" aria-label={layout === "grid" ? "Show as list" : "Show as grid"} onClick={() => onLayout(layout === "grid" ? "list" : "grid")} className={button}>
        <Layout size={21} strokeWidth={2.1} aria-hidden="true" />
      </button>
      <button type="button" aria-haspopup="dialog" aria-label={activeCount ? `Refine, ${activeCount} active` : "Refine"} onClick={onRefine} className={button}>
        <SlidersHorizontal size={21} strokeWidth={2.1} aria-hidden="true" />
        {activeCount ? <span className="absolute right-0.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-strong px-1 text-[10px] font-extrabold text-white">{activeCount}</span> : null}
      </button>
    </div>
  );
}

// Menu / Ingredients switch for restaurants with Build Your Own.
export function MenuModeToggle({ mode, onChange }: { mode: "menu" | "ingredients"; onChange: (mode: "menu" | "ingredients") => void }) {
  const tab = (value: "menu" | "ingredients", label: string) => (
    <button type="button" role="tab" aria-selected={mode === value} onClick={() => onChange(value)}
      className={`h-[34px] cursor-pointer rounded-full px-3.5 text-[13.5px] font-bold focus-ring ${mode === value ? "bg-accent-strong text-white dark:bg-accent-strong dark:text-white" : "text-slate-600 dark:text-slate-300"}`}>{label}</button>
  );
  return (
    <div role="tablist" aria-label="Show" className="flex shrink-0 rounded-full bg-slate-100 p-[3px] dark:bg-surface-hover">
      {tab("menu", "Menu")}{tab("ingredients", "Ingredients")}
    </div>
  );
}
