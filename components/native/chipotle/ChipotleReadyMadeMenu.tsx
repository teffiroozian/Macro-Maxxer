"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Droplet, Drumstick, Flame, Leaf, Wheat, X, Zap, type LucideIcon } from "lucide-react";
import MenuControlsBar from "@/components/native/restaurant/menu/MenuControlsBar";
import type { MenuLayout } from "@/components/native/restaurant/menu/MenuDisplaySheet";
import MenuItemCard from "@/components/native/restaurant/menu/MenuItemCard";
import MenuRefineSheet from "@/components/native/restaurant/menu/MenuRefineSheet";
import { linkButton } from "@/components/native/restaurant/menu/MenuSheet";
import { resolveCardDisplayMode } from "@/lib/menuItemCard/rankingMacroDisplay";
import type { Filters } from "@/lib/menuSections/filterOptions";
import { getRankState, isDefaultOrderSort, type SortOption } from "@/lib/menuSections/sortOptions";
import { getPrimaryMenuCategory } from "@/lib/menuSections/memberships";
import {
  clearNutrition, countActive, createRestaurantMenu, defaultView, filterChips, groupRows, hasCategories, isNarrowed, menuRows,
  reconcile, rowKey, rowTitle, smartSectionSort, type MenuGroup, type RestaurantMenuView,
} from "@/lib/native/restaurantMenu";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";

// Same key as the standard restaurant page, so a chosen grid carries over.
const LAYOUT_KEY = "native-full-menu-layout";
// Per-section sorts a person chose, per restaurant.
const SECTION_SORT_KEY = "native-section-sorts:";
// Fixed directions, no flip: each option says which way it ranks.
const SECTION_SORTS: { value: SortOption; label: string; Icon: LucideIcon }[] = [
  { value: "highest-protein-score", label: "High Protein Score", Icon: Zap },
  { value: "highest-protein", label: "High protein", Icon: Drumstick },
  { value: "lowest-calories", label: "Lowest calories", Icon: Flame },
  { value: "lowest-carbs", label: "Lowest carbs", Icon: Wheat },
  { value: "lowest-fat", label: "Lowest fat", Icon: Droplet },
  { value: "highest-fiber", label: "High fiber", Icon: Leaf },
];
const sortLabel = (sort: SortOption) => SECTION_SORTS.find((option) => option.value === sort)?.label ?? (sort === "default-order" ? "Menu order" : "Custom");
// The fixed header above this list.
const HEADER = 52;

// A ready-made group (High Protein Menu, Drinks...) with the same menu,
// ranking, nutrition and display controls as a standard restaurant menu.
export default function ChipotleReadyMadeMenu({ restaurantId, items, sizePreference, stickyTop = HEADER, anchored = false, inCart, onOpen, onAdd, onRemove }: {
  restaurantId: string;
  items: MenuItem[];
  sizePreference?: string;
  // Where the controls stick: below the page header (and the Explore tabs).
  stickyTop?: number;
  // Marks each category group so a page can jump to it and follow it.
  anchored?: boolean;
  inCart: (row: MenuItem) => CartItem | undefined | null;
  onOpen: (row: MenuItem) => void;
  onAdd: (row: MenuItem, title: string) => void;
  onRemove: (match: CartItem) => void;
}) {
  // The whole group is the starting menu, not the restaurant's main entrées.
  const menu = useMemo(() => {
    const base = createRestaurantMenu(restaurantId, items, sizePreference);
    return { ...base, main: base.presets.find((preset) => preset.id === "all") ?? base.main };
  }, [restaurantId, items, sizePreference]);

  const [view, setViewState] = useState<RestaurantMenuView>(() => defaultView(menu));
  const [layout, setLayout] = useState<MenuLayout>("list");
  const [sheet, setSheet] = useState<"refine" | null>(null);
  // The long Explore menu: each section may rank by its own sort.
  const [overrides, setOverrides] = useState<Record<string, SortOption>>({});
  const [openSort, setOpenSort] = useState<string | null>(null);
  const [sortMenu, setSortMenu] = useState<string | null>(null);
  useEffect(() => {
    if (!anchored) return;
    const frame = requestAnimationFrame(() => {
      try { setOverrides(JSON.parse(localStorage.getItem(SECTION_SORT_KEY + restaurantId) ?? "{}")); } catch { /* storage unavailable */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [anchored, restaurantId]);
  const saveOverrides = (next: Record<string, SortOption>) => {
    setOverrides(next);
    try { localStorage.setItem(SECTION_SORT_KEY + restaurantId, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };
  const closeSheet = useCallback(() => setSheet(null), []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { if (localStorage.getItem(LAYOUT_KEY) === "grid") setLayout("grid"); } catch { /* storage unavailable */ }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const changeLayout = (next: MenuLayout) => {
    setLayout(next);
    try { localStorage.setItem(LAYOUT_KEY, next === "grid" ? "grid" : "rows"); } catch { /* storage unavailable */ }
  };

  // A changed list starts from its first result.
  const change = (next: RestaurantMenuView) => {
    // In the long Explore menu, stay in the category being read and go to its top.
    const controls = document.querySelector("[data-menu-controls]")?.getBoundingClientRect().bottom ?? 0;
    let here: string | undefined;
    if (anchored) document.querySelectorAll<HTMLElement>("[data-menu-group]").forEach((group) => { if (group.getBoundingClientRect().top <= controls + 8) here = group.dataset.menuGroup; });
    setViewState({ ...next, filters: reconcile(menu, next.filters) });
    requestAnimationFrame(() => {
      const group = here ? document.querySelector<HTMLElement>(`[data-menu-group="${CSS.escape(here)}"]`) : null;
      const top = group ? group.getBoundingClientRect().top + window.scrollY - controls : 0;
      if (!anchored || group || window.scrollY > 0) window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
    });
  };
  const setFilters = (filters: Filters) => change({ ...view, filters, goal: null });
  // A sort chosen in Refine is for every section again.
  const setSort = (sort: SortOption) => { if (anchored) saveOverrides({}); change({ ...view, sort, goal: null }); };
  const reset = () => change({ ...defaultView(menu), filters: { ...defaultView(menu).filters, ...displayOf(view.filters) } });

  const result = useMemo(() => menuRows(menu, view), [menu, view]);
  const groups = useMemo(() => {
    const base = groupRows(menu, result.rows, view.sort, anchored);
    if (!anchored) return base.map((group) => ({ ...group, sort: view.sort }));
    // Each section ranks by its own sort: a person's choice, else the smart default.
    const bySort = new Map<SortOption, MenuItem[]>();
    const rowsFor = (sort: SortOption) => {
      if (!bySort.has(sort)) bySort.set(sort, sort === view.sort ? result.rows : menuRows(menu, { filters: view.filters, sort }).rows);
      return bySort.get(sort)!;
    };
    return base.map((group: MenuGroup) => {
      const sort = overrides[group.id] ?? smartSectionSort(group.id, view.sort);
      return sort === view.sort ? { ...group, sort } : { ...group, sort, rows: rowsFor(sort).filter((row) => getPrimaryMenuCategory(row) === group.id) };
    });
  }, [menu, result, view.sort, view.filters, anchored, overrides]);
  const ranked = !isDefaultOrderSort(view.sort);
  const mode = resolveCardDisplayMode(ranked ? getRankState(view.sort).metric : undefined, view.filters.cardDisplayOverride);
  const variantsShown = Boolean(view.filters.showServingSizeVariants || view.filters.showRecipeVariants || (view.filters.separateSizesInProteinScore && getRankState(view.sort).metric === "protein-score" && ranked));
  const filterCount = countActive(view.filters);
  const narrowed = isNarrowed(menu, view);
  const chips = filterChips(view.filters);
  const action = !hasCategories(view.filters) ? "Choose a category" : result.rows.length ? `Show ${result.rows.length} item${result.rows.length === 1 ? "" : "s"}` : "No items match";

  return (
    <>
      <div data-menu-controls className="sticky z-[calc(var(--z-sticky)-1)] bg-slate-50 shadow-[0_1px_0_#e2e8f0] dark:bg-app-background dark:shadow-[0_1px_0_var(--border-divider)]" style={{ top: `calc(var(--safe-area-top) + ${stickyTop}px)` }}>
        <MenuControlsBar count={result.rows.length} total={filterCount ? result.pool : undefined} sort={view.sort} activeCount={filterCount} layout={layout} onLayout={changeLayout} onRefine={() => setSheet("refine")} />
      </div>

      <div className="px-5 pt-3">
        {narrowed ? <div className="flex justify-end"><button type="button" onClick={reset} className={`!h-8 ${linkButton}`}>Reset</button></div> : null}
        {chips.length ? (
          <ul aria-label="Active filters" className="flex flex-wrap gap-2 pb-3">
            {chips.map((chip) => (
              <li key={chip.key}>
                <button type="button" onClick={() => setFilters({ ...view.filters, [chip.key]: undefined })} aria-label={`Remove ${chip.label}`} className="relative flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-accent-soft px-[11px] text-sm font-semibold text-accent-strong before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] active:opacity-70 focus-ring">
                  {chip.label}<X size={12} strokeWidth={3} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {groups.map((group) => (
        <div key={group.id} data-menu-group={anchored ? group.id : undefined} className="px-[18px] pb-3.5">
          {group.title && groups.length > 1 ? (
            <h3 className="flex h-11 items-center gap-2 px-0.5 text-lg font-bold">{group.title}<span className="text-[15px] font-normal text-slate-500">{group.rows.length}</span>
              {anchored ? (
                // Green when this section ranks differently from the menu.
                <button type="button" aria-expanded={openSort === group.id} aria-label={`Sort ${group.title}, ${sortLabel(group.sort)}`} onClick={() => { setSortMenu(null); setOpenSort(openSort === group.id ? null : group.id); }}
                  className={`-ml-1 flex size-8 cursor-pointer items-center justify-center rounded-full focus-ring ${group.sort !== view.sort ? "text-accent-strong" : "text-slate-400"}`}>
                  {openSort === group.id ? <ChevronUp size={15} strokeWidth={3} aria-hidden="true" /> : <ChevronDown size={15} strokeWidth={3} aria-hidden="true" />}
                </button>
              ) : null}
            </h3>
          ) : null}
          {anchored ? (
            // Opens and closes by animating a fixed height (the row is always 42px),
            // which every WebKit animates both ways, so the list slides instead of jumping.
            <div inert={openSort !== group.id} className={`transition-[height,opacity] duration-200 ease-out motion-reduce:transition-none ${openSort === group.id ? "h-[42px] opacity-100" : "h-0 opacity-0"} ${sortMenu === group.id ? "overflow-visible" : "overflow-hidden"}`}>
            <div>
            <div className="relative flex items-center gap-2 px-0.5 pb-2.5">
              <span className="text-[13px] text-slate-500">Sort</span>
              <button type="button" aria-haspopup="listbox" aria-expanded={sortMenu === group.id} onClick={() => setSortMenu(sortMenu === group.id ? null : group.id)}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-2.5 text-[13px] font-semibold text-slate-900 focus-ring dark:border-divider dark:bg-surface-card dark:text-slate-50">
                {sortLabel(group.sort)}<ChevronDown size={11} strokeWidth={3} className="text-slate-500" aria-hidden="true" />
              </button>
              {sortMenu === group.id ? (
                <>
                  <div aria-hidden="true" className="fixed inset-0 z-[5]" onClick={() => setSortMenu(null)} />
                  <div role="radiogroup" aria-label={`Sort ${group.title}`} className="native-menu-pop absolute left-9 top-full z-10 -mt-1 w-[232px] rounded-[18px] bg-white px-3 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_16px_32px_-12px_rgb(15_23_42/0.35)] dark:bg-surface-card">
                    {SECTION_SORTS.filter((option) => option.value !== "highest-fiber" || menu.hasFiber).map(({ value, label, Icon }) => {
                      const on = value === group.sort;
                      return (
                        <button key={value} type="button" role="radio" aria-checked={on}
                          onClick={() => { setSortMenu(null); saveOverrides({ ...overrides, [group.id]: value }); }}
                          className="flex h-11 w-full cursor-pointer items-center gap-2.5 border-t border-slate-100 text-left first:border-t-0 focus-ring dark:border-divider">
                          <Icon size={18} strokeWidth={on ? 2.4 : 2.1} className={`shrink-0 ${on ? "text-accent-strong" : "text-slate-500 dark:text-slate-400"}`} aria-hidden="true" />
                          <span className={`min-w-0 flex-1 truncate text-[14px] ${on ? "font-bold text-slate-900 dark:text-slate-50" : "font-medium text-slate-700 dark:text-slate-200"}`}>{label}</span>
                          <span aria-hidden="true" className={`size-[18px] shrink-0 rounded-full ${on ? "border-[6px] border-accent-strong bg-white dark:border-accent" : "border-2 border-control bg-surface-card"}`} />
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </div>
            </div>
            </div>
          ) : null}
          <ul className={layout === "list" ? "flex flex-col gap-2.5" : "grid grid-cols-2 gap-2.5"}>
            {group.rows.map((row, index) => {
              const title = rowTitle(row, variantsShown);
              const match = inCart(row);
              return (
                <li key={rowKey(row)} className="min-w-0">
                  <MenuItemCard
                    item={row} title={title} rank={!isDefaultOrderSort(group.sort) ? index + 1 : undefined} mode={anchored ? resolveCardDisplayMode(isDefaultOrderSort(group.sort) ? undefined : getRankState(group.sort).metric, view.filters.cardDisplayOverride) : mode} layout={layout} quantity={match?.quantity ?? 0}
                    onOpen={() => onOpen(row)} onAdd={() => onAdd(row, title)} onRemove={() => { if (match) onRemove(match); }}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {result.rows.length ? null : (
        <div className="px-10 pt-8 text-center">
          <h3 className="text-xl font-bold">{hasCategories(view.filters) ? "No items match" : "No categories selected"}</h3>
          <p className="mt-1.5 text-base text-slate-600">{hasCategories(view.filters) ? "Loosen a filter to see more of this menu." : "Choose at least one category."}</p>
          <button type="button" onClick={() => (hasCategories(view.filters) ? setFilters(clearNutrition(view.filters)) : reset())} className="mt-2 h-11 cursor-pointer px-3 text-base font-semibold text-accent-strong focus-ring">{hasCategories(view.filters) ? "Reset filters" : "Show everything"}</button>
        </div>
      )}

      {sheet === "refine" ? <MenuRefineSheet menu={menu} view={view} matching={result.rows.length} action={action} disabled={!result.rows.length} showCategories={false} onFilters={setFilters} onSort={setSort} onReset={reset} onClose={closeSheet} /> : null}
    </>
  );
}

// Reset narrows nothing but keeps how cards and variants are shown.
const displayOf = (filters: Filters): Filters => ({
  cardDisplayOverride: filters.cardDisplayOverride,
  showServingSizeVariants: filters.showServingSizeVariants,
  showRecipeVariants: filters.showRecipeVariants,
  separateSizesInProteinScore: filters.separateSizesInProteinScore,
});
