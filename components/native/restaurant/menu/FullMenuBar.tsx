import { useEffect, useRef } from "react";
import { ArrowDown, ArrowUp, Droplet, Drumstick, Flame, LayoutGrid, LayoutList, Leaf, ListOrdered, Rows3, SlidersHorizontal, Wheat, Zap, type LucideIcon } from "lucide-react";
import { getNaturalRankDirection, getRankState, isDefaultOrderSort, SORT_OPTION_VALUES, toRankSort, type RankMetric, type SortOption } from "@/lib/menuSections/sortOptions";
import type { MenuLayout } from "./MenuDisplaySheet";

const SORTS: { metric: RankMetric; name: string; Icon: LucideIcon }[] = [
  { metric: "protein", name: "protein", Icon: Drumstick },
  { metric: "protein-score", name: "Protein Score", Icon: Zap },
  { metric: "calories", name: "calories", Icon: Flame },
  { metric: "carbs", name: "carbs", Icon: Wheat },
  { metric: "fat", name: "fat", Icon: Droplet },
  { metric: "fiber", name: "fiber", Icon: Leaf },
];
const sortLabel = (metric: RankMetric, name: string, direction: "highest" | "lowest") =>
  metric === "protein-score" ? (direction === "highest" ? "Protein Score" : "Low Protein Score") : `${direction === "highest" ? "High" : "Low"} ${name}`;

// The Full menu's bar (F1, Tef 2026-12-15): the search page's scrolling sort chips, then the count in
// plain grey with Grid, Categories and Nutrition on the right. Tapping the active chip flips high/low.
export default function FullMenuBar({ count, total, noun = "items", sort, hasFiber, nutritionCount, layout, onSort, onLayout, onCategories, onNutrition }: {
  count: number;
  total?: number;
  noun?: string;
  sort: SortOption;
  hasFiber: boolean;
  nutritionCount: number;
  layout: MenuLayout;
  onSort: (sort: SortOption) => void;
  onLayout: (layout: MenuLayout) => void;
  onCategories: () => void;
  onNutrition: () => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const ranked = !isDefaultOrderSort(sort);
  const { metric: active, direction } = getRankState(sort);
  useEffect(() => {
    const track = rail.current;
    const pill = track?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!track || !pill) return;
    const left = pill.offsetLeft - track.offsetLeft;
    if (left < track.scrollLeft || left + pill.offsetWidth > track.scrollLeft + track.clientWidth) track.scrollLeft = left - (track.clientWidth - pill.offsetWidth) / 2;
  }, [sort]);
  const chip = (on: boolean) => `relative flex h-10 shrink-0 cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-full px-3.5 text-[15px] font-bold transition-colors duration-150 motion-reduce:transition-none focus-ring ${on ? "bg-accent-strong text-white shadow-[0_4px_10px_rgb(4_120_87/0.25)] dark:bg-accent-strong dark:text-white" : "text-slate-800 active:bg-slate-900/[.06] dark:text-slate-200 dark:active:bg-surface-hover"}`;
  const round = "relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-700 active:bg-slate-200 dark:bg-surface-hover dark:text-slate-200 focus-ring";
  const Layout = layout === "grid" ? Rows3 : LayoutGrid;
  return (
    <div role="toolbar" aria-label="Menu controls" className="pb-1.5 pt-1">
      <div className="mx-3 flex rounded-[26px] bg-surface-card p-[5px] shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_4px_14px_rgb(15_23_42/0.08)] dark:shadow-[0_0_0_1px_var(--border-hairline)]">
        <div ref={rail} role="group" aria-label="Sort by" className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SORTS.filter((s) => s.metric !== "fiber" || hasFiber).map(({ metric, name, Icon }) => {
            const on = ranked && active === metric;
            const shown = on ? direction : getNaturalRankDirection(metric);
            const Arrow = shown === "highest" ? ArrowDown : ArrowUp;
            return (
              <button key={metric} type="button" aria-pressed={on}
                onClick={() => onSort(toRankSort(metric, on ? (direction === "highest" ? "lowest" : "highest") : getNaturalRankDirection(metric)))}
                className={chip(on)}>
                <Icon size={17} strokeWidth={2.2} aria-hidden="true" />{sortLabel(metric, name, shown)}
                {on ? <Arrow size={14} strokeWidth={3} className="-ml-0.5" aria-hidden="true" /> : null}
              </button>
            );
          })}
          <button type="button" aria-pressed={!ranked} onClick={() => onSort(SORT_OPTION_VALUES.DEFAULT_ORDER)} className={chip(!ranked)}>
            <ListOrdered size={17} strokeWidth={2.2} aria-hidden="true" />Menu order
          </button>
        </div>
      </div>
      <div className="flex items-center gap-2 pb-1 pl-5 pr-3 pt-2.5">
        <p role="status" className="min-w-0 flex-1 truncate text-[14px] font-medium text-slate-500 dark:text-slate-400">
          {total !== undefined && total !== count ? `${count} of ${total} ${noun}` : `${count} ${count === 1 ? noun.replace(/s$/, "") : noun}`}
        </p>
        <button type="button" aria-label={layout === "grid" ? "Show as list" : "Show as grid"} onClick={() => onLayout(layout === "grid" ? "list" : "grid")} className={round}>
          <Layout size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button type="button" aria-haspopup="dialog" aria-label="Categories" onClick={onCategories} className={round}>
          <LayoutList size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button type="button" aria-haspopup="dialog" aria-label={nutritionCount ? `Nutrition, ${nutritionCount} set` : "Nutrition"} onClick={onNutrition} className={round}>
          <SlidersHorizontal size={18} strokeWidth={2.2} aria-hidden="true" />
          {nutritionCount ? <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex size-[18px] items-center justify-center rounded-full bg-accent-strong text-[11px] font-bold text-white">{nutritionCount}</span> : null}
        </button>
      </div>
    </div>
  );
}
