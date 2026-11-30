"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import MenuDisplaySheet, { type MenuLayout } from "@/components/native/restaurant/menu/MenuDisplaySheet";
import MenuItemCard from "@/components/native/restaurant/menu/MenuItemCard";
import MenuNutritionSheet from "@/components/native/restaurant/menu/MenuNutritionSheet";
import MenuRankSheet from "@/components/native/restaurant/menu/MenuRankSheet";
import MenuSelectionSheet from "@/components/native/restaurant/menu/MenuSelectionSheet";
import MenuToolbar, { type MenuSheetKind } from "@/components/native/restaurant/menu/MenuToolbar";
import { linkButton } from "@/components/native/restaurant/menu/MenuSheet";
import { resolveCardDisplayMode } from "@/lib/menuItemCard/rankingMacroDisplay";
import type { Filters } from "@/lib/menuSections/filterOptions";
import { getRankState, isDefaultOrderSort, type SortOption } from "@/lib/menuSections/sortOptions";
import {
  clearNutrition, countActive, createRestaurantMenu, defaultView, filterChips, groupRows, hasCategories, isNarrowed, menuRows, rankText,
  reconcile, rowKey, rowTitle, selectedPreset, type RestaurantMenuView,
} from "@/lib/native/restaurantMenu";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";

// Same key as the standard restaurant page, so a chosen grid carries over.
const LAYOUT_KEY = "native-full-menu-layout";
// The fixed header above this list.
const HEADER = 52;

// A ready-made group (High Protein Menu, Drinks...) with the same menu,
// ranking, nutrition and display controls as a standard restaurant menu.
export default function ChipotleReadyMadeMenu({ restaurantId, items, sizePreference, inCart, onOpen, onAdd, onRemove }: {
  restaurantId: string;
  items: MenuItem[];
  sizePreference?: string;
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
  const [sheet, setSheet] = useState<MenuSheetKind | null>(null);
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
    setViewState({ ...next, filters: reconcile(menu, next.filters) });
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
  };
  const setFilters = (filters: Filters) => change({ ...view, filters, goal: null });
  const setSort = (sort: SortOption) => change({ ...view, sort, goal: null });
  const reset = () => change({ ...defaultView(menu), filters: { ...defaultView(menu).filters, ...displayOf(view.filters) } });

  const result = useMemo(() => menuRows(menu, view), [menu, view]);
  const groups = useMemo(() => groupRows(menu, result.rows, view.sort), [menu, result, view.sort]);
  const ranked = !isDefaultOrderSort(view.sort);
  const mode = resolveCardDisplayMode(ranked ? getRankState(view.sort).metric : undefined, view.filters.cardDisplayOverride);
  const variantsShown = Boolean(view.filters.showServingSizeVariants || view.filters.showRecipeVariants || (view.filters.separateSizesInProteinScore && getRankState(view.sort).metric === "protein-score" && ranked));
  const filterCount = countActive(view.filters);
  const preset = selectedPreset(menu, view.filters);
  const menuName = hasCategories(view.filters) ? preset?.label ?? "Custom" : "None";
  const narrowed = isNarrowed(menu, view);
  const chips = filterChips(view.filters);
  const action = !hasCategories(view.filters) ? "Choose a category" : result.rows.length ? `Show ${result.rows.length} item${result.rows.length === 1 ? "" : "s"}` : "No items match";
  const summary = filterCount ? ` of ${result.pool} items, ${rankText(view.sort)}` : ` ${result.rows.length === 1 ? "item" : "items"}, ${rankText(view.sort)}`;

  return (
    <>
      <div className="sticky z-[calc(var(--z-sticky)-1)] bg-slate-50 pt-1.5 shadow-[0_1px_0_#e2e8f0]" style={{ top: `calc(var(--safe-area-top) + ${HEADER}px)` }}>
        <MenuToolbar menuName={menuName} sort={view.sort} filterCount={filterCount} layout={layout} onOpen={setSheet} />
      </div>

      <div className="px-5">
        <div className="flex min-h-[46px] items-center gap-3">
          <p role="status" className="min-w-0 flex-1 text-[15px] leading-5 text-slate-600"><b className="font-bold text-slate-900">{result.rows.length}</b>{summary}</p>
          {narrowed ? <button type="button" onClick={reset} className={linkButton}>Reset</button> : null}
        </div>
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
        <div key={group.id} className="px-[18px] pb-3.5">
          {group.title && groups.length > 1 ? <h3 className="flex h-11 items-center gap-2 px-0.5 text-lg font-bold">{group.title}<span className="text-[15px] font-normal text-slate-500">{group.rows.length}</span></h3> : null}
          <ul className={layout === "list" ? "flex flex-col gap-2.5" : "grid grid-cols-2 gap-2.5"}>
            {group.rows.map((row, index) => {
              const title = rowTitle(row, variantsShown);
              const match = inCart(row);
              return (
                <li key={rowKey(row)} className="min-w-0">
                  <MenuItemCard
                    item={row} title={title} rank={ranked ? index + 1 : undefined} mode={mode} layout={layout} quantity={match?.quantity ?? 0}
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

      {sheet === "menu" ? <MenuSelectionSheet menu={menu} view={view} action={action} disabled={!result.rows.length} onChange={setFilters} onClose={closeSheet} /> : null}
      {sheet === "rank" ? <MenuRankSheet sort={view.sort} hasFiber={menu.hasFiber} action={action} disabled={!result.rows.length} onChange={setSort} onClose={closeSheet} /> : null}
      {sheet === "nutrition" ? <MenuNutritionSheet menu={menu} filters={view.filters} action={action} disabled={!result.rows.length} onChange={setFilters} onClose={closeSheet} /> : null}
      {sheet === "display" ? <MenuDisplaySheet layout={layout} mode={mode} filters={view.filters} onLayout={changeLayout} onChange={(filters) => change({ ...view, filters })} onClose={closeSheet} /> : null}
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
