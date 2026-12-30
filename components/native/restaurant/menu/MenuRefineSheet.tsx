"use client";
import Tabs from "@/components/native/kit/Tabs";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AlignLeft, ArrowDown, ArrowUp, ArrowUpNarrowWide, Candy, Check, ChevronDown, Drumstick, Info, Droplet, Flame, Hexagon, Leaf, ListChecks, Minus, SlidersHorizontal, Wheat, Zap, type LucideIcon } from "lucide-react";
import { FIBER_COLOR, getDarkRangeColor } from "@/components/nutrition/metricColors";
import { selectCategoryPreset, selectCustomCategories, toggleCategoryMembership } from "@/lib/menuSections/categoryPresets";
import type { Filters } from "@/lib/menuSections/filterOptions";
import { buildNutritionHistogram, getNutritionHistogramBinInclusion, type NutritionDisplayBounds } from "@/lib/menuSections/nutritionDisplayRange";
import { getMobileProteinShortcuts, type NutritionShortcut } from "@/lib/menuSections/nutritionPresets";
import { getNaturalRankDirection, getRankState, isDefaultOrderSort, SORT_OPTION_VALUES, toRankSort, type RankMetric, type SortOption } from "@/lib/menuSections/sortOptions";
import {
  ADVANCED_KEYS, clearNutrition, countActive, menuCategories, METRIC_LABELS, nutritionControlsFor, selectedPreset,
  type NutritionFilterKey, type RestaurantMenu, type RestaurantMenuView,
} from "@/lib/native/restaurantMenu";
import type { MenuItem } from "@/types/menu";
import MenuSheet from "./MenuSheet";

type Section = "rank" | "categories" | "nutrition";

const RANK_ICONS: Record<RankMetric, LucideIcon> = { protein: Drumstick, calories: Flame, "protein-score": Zap, fiber: Leaf, carbs: Wheat, fat: Droplet };
const MAIN_METRICS: RankMetric[] = ["protein", "calories", "protein-score", "fiber"];
const MORE_METRICS: RankMetric[] = ["carbs", "fat"];

const ADVANCED: { key: NutritionFilterKey; label: string; max: number; unit: string; minimum?: boolean; color: string; Icon: LucideIcon }[] = [
  { key: "carbsMax", label: "Max carbs", max: 200, unit: "g", color: "#ca8a04", Icon: Wheat },
  { key: "fatMax", label: "Max fat", max: 100, unit: "g", color: "#2563eb", Icon: Droplet },
  { key: "fiberMin", label: "Min fiber", max: 30, unit: "g", minimum: true, color: FIBER_COLOR, Icon: Leaf },
  { key: "sodiumMax", label: "Max sodium", max: 3000, unit: "mg", color: "#64748b", Icon: Hexagon },
  { key: "sugarMax", label: "Max sugar", max: 100, unit: "g", color: "#be185d", Icon: Candy },
];

const rangeStyle = (color: string, fill: number) => ({ "--range-color": color, "--range-dark-color": getDarkRangeColor(color), "--range-fill-percent": `${fill}%` }) as CSSProperties;

// One sheet for everything that shapes the list: how it is ranked, which
// categories it covers and the nutrition limits. Each part folds away and shows
// its current choice. Shared by the full menu, the Ingredients view and the
// Explore pages (which hide Categories, since they are one category).
export default function MenuRefineSheet({ menu, view, matching, action, disabled, showCategories = true, only, onFilters, onSort, onReset, onClose }: {
  menu: RestaurantMenu;
  view: RestaurantMenuView;
  // Items left after every limit, shown beside each active limit.
  matching: number;
  action: string;
  disabled: boolean;
  showCategories?: boolean;
  // The Full menu's bar opens one part on its own (F1, Tef 2026-12-15).
  only?: "categories" | "nutrition";
  onFilters: (filters: Filters) => void;
  onSort: (sort: SortOption) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  if (only) return <RefinePart part={only} menu={menu} view={view} matching={matching} action={action} disabled={disabled} onFilters={onFilters} onReset={onReset} onClose={onClose} />;
  return <RefineAll menu={menu} view={view} matching={matching} action={action} disabled={disabled} showCategories={showCategories} onFilters={onFilters} onSort={onSort} onReset={onReset} onClose={onClose} />;
}

function RefinePart({ part, menu, view, matching, action, disabled, onFilters, onReset, onClose }: {
  part: "categories" | "nutrition";
  menu: RestaurantMenu;
  view: RestaurantMenuView;
  matching: number;
  action: string;
  disabled: boolean;
  onFilters: (filters: Filters) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const nutritionSet = countActive(view.filters);
  return (
    <MenuSheet title={part === "categories" ? "Categories" : "Nutrition"} badge={part === "nutrition" ? nutritionSet || undefined : undefined} action={action} disabled={disabled}
      onReset={part === "nutrition" ? () => onFilters(clearNutrition(view.filters)) : onReset} onClose={onClose}>
      {part === "categories"
        ? <Categories menu={menu} filters={view.filters} onChange={onFilters} />
        : <Nutrition items={menu.items} filters={view.filters} matching={matching} onChange={onFilters} />}
    </MenuSheet>
  );
}

function RefineAll({ menu, view, matching, action, disabled, showCategories, onFilters, onSort, onReset, onClose }: {
  menu: RestaurantMenu;
  view: RestaurantMenuView;
  matching: number;
  action: string;
  disabled: boolean;
  showCategories: boolean;
  onFilters: (filters: Filters) => void;
  onSort: (sort: SortOption) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  // Everything starts folded: the summaries say what is set.
  const [open, setOpen] = useState<Section | null>(null);
  const { filters, sort } = view;
  const toggle = (section: Section) => setOpen(open === section ? null : section);
  const ranked = !isDefaultOrderSort(sort);
  const { metric, direction } = getRankState(sort);
  const rankSummary = ranked ? `${direction === "highest" ? "Highest" : "Lowest"} ${METRIC_LABELS[metric].toLowerCase()}` : "Default order";
  const preset = selectedPreset(menu, filters);
  const nutritionSet = countActive(filters);
  return (
    <MenuSheet title="Refine" badge={nutritionSet || undefined} action={action} disabled={disabled} onReset={onReset} onClose={onClose}>
      <Fold title="Rank by" Icon={ArrowUpNarrowWide} summary={rankSummary} open={open === "rank"} onToggle={() => toggle("rank")}>
        <RankRows menu={menu} sort={sort} onSort={onSort} />
      </Fold>
      {showCategories ? (
        <Fold title="Categories" Icon={ListChecks} summary={filters.categories?.length || filters.categoryTags?.length ? preset?.id === menu.main.id ? "Main dishes" : preset?.label ?? "Custom" : "None"} open={open === "categories"} onToggle={() => toggle("categories")}>
          <Categories menu={menu} filters={filters} onChange={onFilters} />
        </Fold>
      ) : null}
      <Fold title="Nutrition" Icon={SlidersHorizontal} summary={nutritionSet ? `${nutritionSet} set` : "Any"} open={open === "nutrition"} onToggle={() => toggle("nutrition")} last>
        <Nutrition items={menu.items} filters={filters} matching={matching} onChange={onFilters} />
      </Fold>
    </MenuSheet>
  );
}

// Search's filters: the same Nutrition card as the menu's Refine sheet, open,
// over the items the search found.
export function SearchFiltersSheet({ items, filters, matching, onFilters, onClose }: {
  items: MenuItem[];
  filters: Filters;
  matching: number;
  onFilters: (filters: Filters) => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(true);
  const set = countActive(filters);
  return (
    <MenuSheet title="Filters" badge={set || undefined} action={matching ? `Show ${matching} ${matching === 1 ? "item" : "items"}` : "No items match"} disabled={!matching} onReset={() => onFilters(clearNutrition(filters))} onClose={onClose}>
      <Fold title="Nutrition" Icon={SlidersHorizontal} summary={set ? `${set} set` : "Any"} open={open} onToggle={() => setOpen(!open)} last>
        <Nutrition items={items} filters={filters} matching={matching} onChange={onFilters} />
      </Fold>
    </MenuSheet>
  );
}

// Each part is its own card: a tinted icon and heading-font title, then the
// options below a divider, so the header never blends into its content.
function Fold({ title, Icon, summary, open, onToggle, children }: { title: string; Icon: LucideIcon; summary: string; open: boolean; onToggle: () => void; last?: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-2.5 rounded-3xl bg-white shadow-[0_0_0_1px_rgb(15_23_42/0.07),0_1px_2px_rgb(15_23_42/0.04)] dark:bg-surface-card dark:shadow-[0_0_0_1px_var(--border-hairline)]">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex h-[62px] w-full cursor-pointer items-center gap-3 rounded-3xl px-3.5 text-left focus-ring">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-surface-hover text-slate-700 dark:text-slate-200" aria-hidden="true"><Icon size={18} strokeWidth={2.3} /></span>
        <span className="flex-1 font-heading text-[17px] font-bold tracking-[-0.02em]">{title}</span>
        <span className="max-w-[45%] truncate text-[15px] font-semibold text-accent-strong">{summary}</span>
        <ChevronDown size={18} strokeWidth={2.4} className={`shrink-0 text-slate-400 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open ? <div className="border-t border-slate-200 px-3.5 pb-3.5 pt-1.5 dark:border-divider">{children}</div> : null}
    </section>
  );
}

function RankRows({ menu, sort, onSort }: { menu: RestaurantMenu; sort: SortOption; onSort: (sort: SortOption) => void }) {
  const ranked = !isDefaultOrderSort(sort);
  const { metric: active, direction } = getRankState(sort);
  const available = (metric: RankMetric) => metric !== "fiber" || menu.hasFiber;
  const [more, setMore] = useState(ranked && MORE_METRICS.includes(active));
  const row = (key: string, label: string, Icon: LucideIcon, on: boolean, pick: () => void, metric?: RankMetric) => (
    <div key={key} className="flex items-center gap-2 border-t border-slate-100 first:border-t-0 dark:border-divider">
      <button type="button" role="radio" aria-checked={on} onClick={pick} className="flex h-[52px] min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus-ring">
        <Icon size={18} strokeWidth={on ? 2.4 : 2.1} className={`shrink-0 ${on ? "text-accent-strong" : "text-slate-500 dark:text-slate-400"}`} aria-hidden="true" />
        <span className={`min-w-0 flex-1 truncate text-base ${on ? "font-bold" : "font-medium text-slate-700 dark:text-slate-200"}`}>{label}</span>
      </button>
      {on && metric ? (
        <button type="button" onClick={() => onSort(toRankSort(metric, direction === "highest" ? "lowest" : "highest"))} aria-label={`${direction === "highest" ? "Highest" : "Lowest"} first, tap to flip`}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-slate-100 dark:bg-surface-hover pl-2 pr-2.5 text-[13px] font-bold text-slate-700 dark:text-slate-200 focus-ring">
          {direction === "highest" ? <ArrowDown size={14} strokeWidth={2.6} aria-hidden="true" /> : <ArrowUp size={14} strokeWidth={2.6} aria-hidden="true" />}
          {direction === "highest" ? "Highest" : "Lowest"}
        </button>
      ) : (
        <span aria-hidden="true" className={`size-[22px] shrink-0 rounded-full ${on ? "border-[7px] border-accent-strong bg-white dark:border-accent dark:bg-surface-card" : "border-2 border-control bg-surface-card"}`} />
      )}
    </div>
  );
  const metricRow = (metric: RankMetric) => row(metric, METRIC_LABELS[metric], RANK_ICONS[metric], ranked && active === metric,
    () => { if (!(ranked && active === metric)) onSort(toRankSort(metric, getNaturalRankDirection(metric))); }, metric);
  return (
    <div role="radiogroup" aria-label="Rank by">
      {row("default", "Default order", AlignLeft, !ranked, () => onSort(SORT_OPTION_VALUES.DEFAULT_ORDER))}
      {MAIN_METRICS.filter(available).map(metricRow)}
      <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex h-11 w-full cursor-pointer items-center gap-2 text-left text-[15px] font-semibold text-slate-600 dark:text-slate-300 focus-ring">
        More
        <ChevronDown size={16} strokeWidth={2.5} className={`transition-transform duration-150 motion-reduce:transition-none ${more ? "rotate-180" : ""}`} aria-hidden="true" />
        <span aria-hidden="true" className="h-px flex-1 bg-slate-200 dark:bg-divider" />
      </button>
      {more ? MORE_METRICS.map(metricRow) : null}
    </div>
  );
}

function Categories({ menu, filters, onChange }: { menu: RestaurantMenu; filters: Filters; onChange: (filters: Filters) => void }) {
  const categories = menuCategories(menu, filters);
  const selected = filters.categories ?? menu.allIds;
  const current = selectedPreset(menu, filters);
  const all = menu.presets.find((preset) => preset.id === "all");
  const none = !filters.categories?.length && !filters.categoryTags?.length;
  // Presets are one segmented control, like iOS; clearing is a quiet text action beside it.
  const presets: { label: string; on: boolean; pick: () => void }[] = [
    ...(all ? [{ label: "All items", on: current?.id === "all", pick: () => onChange(selectCategoryPreset(filters, all)) }] : []),
    ...(menu.main.id !== "all" ? [{ label: "Main dishes", on: current?.id === menu.main.id, pick: () => onChange(selectCategoryPreset(filters, menu.main)) }] : []),
  ];
  // Swipe a category left to show only that one. The tip goes away once it's been used.
  const [tip, setTip] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => { try { setTip(localStorage.getItem(SWIPE_TIP_KEY) !== "done"); } catch { /* storage unavailable */ } });
    return () => cancelAnimationFrame(frame);
  }, []);
  const only = (id: string) => {
    onChange(selectCustomCategories(filters, [id]));
    setTip(false);
    try { localStorage.setItem(SWIPE_TIP_KEY, "done"); } catch { /* storage unavailable */ }
  };
  return (
    <>
      {tip ? <p className="mb-2 flex items-center gap-1.5 text-[13px] text-slate-500 dark:text-slate-400"><Info size={15} strokeWidth={2.2} className="shrink-0 text-accent-strong" aria-hidden="true" />Tip: swipe a category left to show only that one.</p> : null}
      <div className="flex items-center gap-3">
        {presets.length ? (
          <div role="group" aria-label="Category presets" className="flex min-w-0 flex-1 rounded-full bg-slate-100 p-[3px] dark:bg-surface-hover">
            {presets.map((preset) => (
              <button key={preset.label} type="button" aria-pressed={preset.on} onClick={preset.pick}
                className={`h-8 flex-1 cursor-pointer rounded-full text-[13.5px] font-semibold transition-colors duration-150 focus-ring ${preset.on ? "bg-white text-slate-900 shadow-[0_1px_3px_rgb(15_23_42/0.14)] dark:bg-surface-card dark:text-slate-50" : "text-slate-600 dark:text-slate-300"}`}>
                {preset.label}
              </button>
            ))}
          </div>
        ) : <span className="flex-1" />}
        <button type="button" disabled={none} onClick={() => onChange(selectCustomCategories(filters, []))}
          className="h-8 shrink-0 cursor-pointer px-1 text-[13.5px] font-semibold text-accent-strong disabled:cursor-default disabled:text-slate-400 focus-ring">
          Clear
        </button>
      </div>
      <ul className="mt-1.5">
        {categories.map((category) => {
          const { state } = category;
          return (
            <li key={category.id} className="relative overflow-hidden border-t border-slate-100 first:border-t-0 dark:border-divider">
              <SwipeOnly label={category.label} onOnly={() => only(category.id)}>
              <button type="button" role="checkbox" aria-checked={state === "some" ? "mixed" : state === "all"} onClick={() => onChange(toggleCategoryMembership(filters, selected, category.id, state))} className="flex h-12 w-full cursor-pointer items-center gap-3 bg-[var(--sheet-row-bg,transparent)] text-left focus-ring">
                <span className={`flex size-[22px] shrink-0 items-center justify-center rounded-[7px] ${state === "all" ? "bg-accent-strong text-white dark:bg-accent-strong dark:text-white" : state === "some" ? "bg-slate-100 dark:bg-surface-hover text-slate-700 dark:text-slate-200 shadow-[inset_0_0_0_1.5px_var(--product-accent)]" : "bg-surface-card shadow-[inset_0_0_0_1.5px_var(--border-control)]"}`} aria-hidden="true">
                  {state === "all" ? <Check size={14} strokeWidth={3.4} /> : state === "some" ? <Minus size={14} strokeWidth={3.4} /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate text-base font-medium">{category.label}</span>
                <span className="text-[15px] tabular-nums text-slate-500 dark:text-slate-400">{category.count}</span>
              </button>
              </SwipeOnly>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const SWIPE_TIP_KEY = "native-refine-swipe-tip";
const SWIPE_ONLY = 72;
// A row that slides left under the finger and reveals "Only"; past the
// threshold, letting go shows only that category. Vertical drags scroll as usual.
function SwipeOnly({ label, onOnly, children }: { label: string; onOnly: () => void; children: ReactNode }) {
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; horizontal?: boolean } | null>(null);
  const swiped = useRef(false);
  const end = () => { swiped.current = Boolean(start.current?.horizontal); if (dx >= SWIPE_ONLY) onOnly(); start.current = null; setDx(0); };
  return (
    <div
      // Pointer events: a finger on the phone, or a mouse drag in a desktop browser.
      onPointerDown={(event) => { start.current = { x: event.clientX, y: event.clientY }; }}
      onPointerMove={(event) => {
        const s = start.current; if (!s) return;
        const x = event.clientX - s.x; const y = event.clientY - s.y;
        if (s.horizontal === undefined && (Math.abs(x) > 8 || Math.abs(y) > 8)) {
          s.horizontal = Math.abs(x) > Math.abs(y) && x < 0;
          if (s.horizontal) event.currentTarget.setPointerCapture(event.pointerId);
        }
        if (s.horizontal) setDx(Math.min(110, Math.max(0, -x)));
      }}
      onPointerUp={end} onPointerCancel={() => { start.current = null; setDx(0); }}
      // A drag that became a swipe must not also tick the checkbox.
      onClickCapture={(event) => { if (swiped.current) { event.stopPropagation(); event.preventDefault(); swiped.current = false; } }}
      style={{ touchAction: "pan-y" }}
      className="relative"
    >
      <span aria-hidden="true" className={`absolute inset-y-0 right-0 flex items-center justify-end rounded-l-xl pr-3 text-sm font-bold transition-colors ${dx >= SWIPE_ONLY ? "bg-accent-strong text-white" : "bg-slate-100 dark:bg-surface-hover text-slate-700 dark:text-slate-200"}`} style={{ width: Math.max(dx, 0) }}>{dx > 30 ? "Only" : ""}</span>
      <div className={`relative bg-white dark:bg-surface-card ${dx ? "" : "transition-transform duration-200 ease-out"}`} style={{ transform: `translateX(${-dx}px)` }}>
        {children}
      </div>
      <button type="button" onClick={onOnly} className="sr-only">Show only {label}</button>
    </div>
  );
}

// Count of items still matching, shown only next to a limit that is set.
function Matching({ count }: { count: number }) {
  return <span className="text-[13px] font-medium tabular-nums text-slate-500 dark:text-slate-400" aria-label={`${count} items match`}>{count} {count === 1 ? "item" : "items"}</span>;
}

function Histogram({ values, bounds, threshold, minimum }: { values: number[]; bounds: NutritionDisplayBounds; threshold?: number; minimum: boolean }) {
  const bars = useMemo(() => {
    const buckets = buildNutritionHistogram(values, bounds);
    const peak = Math.max(1, ...buckets);
    return buckets.map((count) => count / peak);
  }, [values, bounds]);
  const included = useMemo(() => getNutritionHistogramBinInclusion(values, bounds, threshold, minimum), [values, bounds, threshold, minimum]);
  return (
    <div className="flex h-[52px] items-end gap-[3px] px-1" aria-hidden="true">
      {bars.map((height, index) => (
        <span key={index} className={`flex-1 rounded-t-[2px] ${included[index] ? (minimum ? "bg-[#c2410c]" : "bg-[#111318] dark:bg-slate-200") : minimum ? "bg-orange-200 dark:bg-control" : "bg-slate-300 dark:bg-control"}`} style={{ height: Math.max(2, height * 52) }} />
      ))}
    </div>
  );
}

function MainLimit({ label, Icon, text, value, bounds, values, color, presets, minimum, step, matching, onChange }: {
  label: string; Icon: LucideIcon; text: string; value?: number; bounds: NutritionDisplayBounds; values: number[]; color: string;
  presets: NutritionShortcut[]; minimum: boolean; step: number; matching: number; onChange: (value?: number) => void;
}) {
  const rest = minimum ? bounds.min : bounds.max;
  // Max limits read low to high with Any last, matching the slider (Any sits at its right end).
  const ordered = minimum ? presets : [...presets.filter((preset) => preset.value !== undefined).sort((a, b) => (a.value ?? 0) - (b.value ?? 0)), ...presets.filter((preset) => preset.value === undefined)];
  const current = Math.min(bounds.max, Math.max(bounds.min, value ?? rest));
  const fill = ((current - bounds.min) / Math.max(1, bounds.max - bounds.min)) * 100;
  return (
    <section aria-label={label} className="border-b border-slate-100 pb-4 pt-1 dark:border-divider">
      <div className="flex h-11 items-center gap-2.5">
        <Icon size={18} strokeWidth={2.1} className="shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
        <h3 className="text-base font-bold">{label}</h3>
        {value === undefined ? null : <Matching count={matching} />}
        <span className={`ml-auto text-[15px] font-semibold ${value === undefined ? "text-slate-500 dark:text-slate-400" : "text-accent-strong"}`}>{text}</span>
      </div>
      <Histogram values={values} bounds={bounds} threshold={value} minimum={minimum} />
      <div className="flex h-9 items-center">
        <input type="range" aria-label={label} aria-valuetext={text} min={bounds.min} max={bounds.max} step={step} value={current} onChange={(event) => { const next = Number(event.target.value); onChange(next === rest ? undefined : next); }} className={`nutrition-range native-menu-range ${minimum ? "minimum" : ""}`} style={rangeStyle(color, fill)} />
      </div>
      <Tabs label={`${label} presets`} role="choice" className="mt-1" value={ordered.find((preset) => preset.value === value)?.label} onChange={(picked) => onChange(ordered.find((preset) => preset.label === picked)?.value)}
        options={ordered.map((preset) => ({ value: preset.label, label: preset.label }))} />
    </section>
  );
}

function Nutrition({ items, filters, matching, onChange }: { items: MenuItem[]; filters: Filters; matching: number; onChange: (filters: Filters) => void }) {
  const data = useMemo(() => nutritionControlsFor(items, filters), [items, filters]);
  const advanced = countActive(filters, ADVANCED_KEYS);
  const [more, setMore] = useState(advanced > 0);
  const set = (key: NutritionFilterKey, value?: number) => onChange({ ...filters, [key]: value });
  return (
    <>
      <MainLimit label="Max calories" Icon={Flame} text={filters.caloriesMax === undefined ? "Any" : `Under ${filters.caloriesMax} cal`} value={filters.caloriesMax} bounds={data.calorieBounds} values={data.calories} color="#111318" presets={data.caloriePresets} minimum={false} step={10} matching={matching} onChange={(value) => set("caloriesMax", value)} />
      <MainLimit label="Min protein" Icon={Drumstick} text={filters.proteinMin === undefined ? "Any" : `${filters.proteinMin}g or more`} value={filters.proteinMin} bounds={data.proteinBounds} values={data.proteins} color="#c2410c" presets={getMobileProteinShortcuts(data.maxProtein, data.proteinBounds.max)} minimum step={1} matching={matching} onChange={(value) => set("proteinMin", value)} />
      <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex h-12 w-full cursor-pointer items-center gap-2 text-left focus-ring">
        <span className="text-base font-bold">More nutrition</span>
        <ChevronDown size={16} strokeWidth={2.5} className={`text-slate-500 transition-transform duration-150 motion-reduce:transition-none dark:text-slate-400 ${more ? "rotate-180" : ""}`} aria-hidden="true" />
        <span aria-hidden="true" className="h-px flex-1 bg-slate-200 dark:bg-divider" />
        {advanced ? <span className="text-[14px] font-semibold text-accent-strong">{advanced} set</span> : null}
      </button>
      {more ? ADVANCED.map(({ key, label, max, unit, minimum = false, color, Icon }) => {
        const value = filters[key];
        const current = value ?? (minimum ? 0 : max);
        const text = value === undefined ? "Any" : `${minimum ? "≥" : "≤"} ${value.toLocaleString("en-US")}${unit}`;
        return (
          <div key={key} className="pb-1.5 pt-1">
            <div className="flex h-9 items-center gap-2.5">
              <Icon size={17} strokeWidth={2.1} className="shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span className="text-[15px] font-semibold">{label}</span>
              {value === undefined ? null : <Matching count={matching} />}
              <span className={`ml-auto tabular-nums ${value === undefined ? "text-[15px] font-semibold text-slate-500 dark:text-slate-400" : "flex h-[26px] items-center rounded-full bg-[#065f46] px-2.5 text-[14px] font-bold text-white"}`}>{text}</span>
            </div>
            <div className="flex h-9 items-center">
              <input type="range" aria-label={label} aria-valuetext={text} min={0} max={max} value={current} onChange={(event) => { const next = Number(event.target.value); set(key, next === (minimum ? 0 : max) ? undefined : next); }} className={`nutrition-range native-menu-range ${minimum ? "minimum" : ""}`} style={rangeStyle(color, (current / max) * 100)} />
            </div>
          </div>
        );
      }) : null}
    </>
  );
}
