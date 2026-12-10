import { useEffect, useRef } from "react";
import { ArrowDown, ArrowUp, Droplet, Drumstick, Flame, Leaf, SlidersHorizontal, Sparkles, Wheat, Zap, type LucideIcon } from "lucide-react";
import type { FullMenuDirection, FullMenuMetric } from "@/lib/native/fullMenu";
import type { SearchRanking } from "@/lib/native/searchResults";

// Each sort ranks one fixed way, like the restaurant menu sorts.
export const SEARCH_SORTS: { metric: FullMenuMetric; direction: FullMenuDirection; label: string; Icon: LucideIcon }[] = [
  { metric: "score", direction: "high", label: "Protein Score", Icon: Zap },
  { metric: "protein", direction: "high", label: "High protein", Icon: Drumstick },
  { metric: "calories", direction: "low", label: "Lowest calories", Icon: Flame },
  { metric: "carbs", direction: "low", label: "Lowest carbs", Icon: Wheat },
  { metric: "fat", direction: "low", label: "Lowest fat", Icon: Droplet },
  { metric: "fiber", direction: "high", label: "High fiber", Icon: Leaf },
];

// The Items tab's sort row, styled like the restaurant menu's category nav: one
// white bar, plain dark icons, the active sort filled green. Filters lead.
export default function NativeSearchSortBar({ ranking, filterCount, filtersButtonRef, onRanking, onOpenFilters }: {
  ranking: SearchRanking;
  filterCount: number;
  filtersButtonRef: React.RefObject<HTMLButtonElement | null>;
  onRanking: (ranking: SearchRanking) => void;
  onOpenFilters: () => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const active = ranking?.metric ?? "best";
  useEffect(() => {
    const track = rail.current;
    const pill = track?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!track || !pill) return;
    const left = pill.offsetLeft - track.offsetLeft;
    if (left < track.scrollLeft || left + pill.offsetWidth > track.scrollLeft + track.clientWidth) {
      track.scrollLeft = left - (track.clientWidth - pill.offsetWidth) / 2;
    }
  }, [active]);
  const chip = (on: boolean) => `relative flex h-10 shrink-0 cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-full px-3.5 text-[15px] font-bold transition-colors duration-150 motion-reduce:transition-none focus-ring ${on ? "bg-accent-strong text-white shadow-[0_4px_10px_rgb(4_120_87/0.25)] dark:bg-accent-strong dark:text-white" : "text-slate-800 active:bg-slate-900/[.06] dark:text-slate-200 dark:active:bg-surface-hover"}`;

  return (
    <div className="mx-3.5 mt-2.5 flex items-center gap-0.5 rounded-[26px] bg-surface-card p-[5px] shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_4px_14px_rgb(15_23_42/0.08)] dark:shadow-[0_0_0_1px_var(--border-hairline)]">
      <button ref={filtersButtonRef} type="button" onClick={onOpenFilters} aria-label={filterCount ? `Filters, ${filterCount} active` : "Filters"} className="relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-700 active:bg-slate-200 dark:bg-surface-hover dark:text-slate-300 focus-ring">
        <SlidersHorizontal size={18} strokeWidth={2.2} aria-hidden="true" />
        {filterCount ? <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex size-[18px] items-center justify-center rounded-full bg-accent-strong text-[11px] font-bold text-white dark:bg-accent-strong dark:text-white">{filterCount}</span> : null}
      </button>
      <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-slate-200 dark:bg-divider" />
      <div ref={rail} role="group" aria-label="Sort by" className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button type="button" aria-pressed={!ranking} onClick={() => onRanking(null)} className={chip(!ranking)}>
          <Sparkles size={17} strokeWidth={2.2} aria-hidden="true" />Best match
        </button>
        {SEARCH_SORTS.map(({ metric, direction, label, Icon }) => {
          const on = ranking?.metric === metric;
          const Arrow = direction === "high" ? ArrowDown : ArrowUp;
          return (
            <button key={metric} type="button" aria-pressed={on} onClick={() => onRanking(on ? null : { metric, direction })} className={chip(on)}>
              <Icon size={17} strokeWidth={2.2} aria-hidden="true" />{label}
              {on ? <Arrow size={14} strokeWidth={3} className="-ml-0.5" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
