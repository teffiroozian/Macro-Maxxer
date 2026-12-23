"use client";
import { keepScrollPlace } from "@/lib/native/keepScrollPlace";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Droplet, Drumstick, Flame, Leaf, Wheat, X, Zap } from "lucide-react";
import { NativeSectionSort, type SortChoice } from "@/components/native/NativeSectionSort";
import MenuControlsBar from "@/components/native/restaurant/menu/MenuControlsBar";
import type { MenuLayout } from "@/components/native/restaurant/menu/MenuDisplaySheet";
import MenuItemCard from "@/components/native/restaurant/menu/MenuItemCard";
import MenuRefineSheet from "@/components/native/restaurant/menu/MenuRefineSheet";
import { linkButton } from "@/components/native/restaurant/menu/MenuSheet";
import { resolveCardDisplayMode } from "@/lib/menuItemCard/rankingMacroDisplay";
import type { Filters } from "@/lib/menuSections/filterOptions";
import { getRankState, isDefaultOrderSort, type SortOption } from "@/lib/menuSections/sortOptions";
import { getPrimaryMenuCategory } from "@/lib/menuSections/memberships";
import { cardChoices, matchSize } from "@/lib/native/linkedSizes";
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
const SECTION_SORTS: SortChoice<SortOption>[] = [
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
  // With each size listed as its own row, there's no size bar.
  const sizesSplit = Boolean(view.filters.showServingSizeVariants || view.filters.separateSizesInProteinScore);

  // Sizes on the cards. Each card keeps its own size; with "Link sizes" on, a size picked on one
  // card moves every other card in its section to the matching size. Off by default: matches
  // across different items (4 piece Strips vs 4 piece McNuggets) can look random (Tef, 2026-12-16).
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [linked, setLinked] = useState<Record<string, boolean>>({});
  const [lastPicked, setLastPicked] = useState<Record<string, string>>({});
  // Menu rows are one size of an item; the size bar offers all of the item's sizes.
  const fullById = useMemo(() => new Map(items.map((item) => [item.id ?? item.name, item])), [items]);
  const sizable = (row: MenuItem): MenuItem | undefined => {
    if (sizesSplit) return undefined;
    const full = fullById.get(row.id ?? row.name);
    const variantId = row.variants?.length === 1 ? row.variants[0].id : row.defaultVariantId ?? full?.defaultVariantId;
    const variants = full ? cardChoices(full, variantId) : [];
    return full && variants.length ? { ...full, variants, defaultVariantId: variantId } : undefined;
  };
  const sizeOf = (row: MenuItem) => sizes[rowKey(row)] ?? sizable(row)?.defaultVariantId;
  const synced = (rows: MenuItem[], fromRow: MenuItem, id: string, base: Record<string, string>) => {
    const next = { ...base, [rowKey(fromRow)]: id };
    const from = sizable(fromRow);
    if (!from) return next;
    rows.forEach((row) => {
      const to = row === fromRow ? undefined : sizable(row);
      const match = to ? matchSize(from, id, to) : undefined;
      if (match) next[rowKey(row)] = match;
    });
    return next;
  };
  const pickSize = (group: MenuGroup, row: MenuItem, id: string) => {
    setSizes((current) => (!linked[group.id] ? { ...current, [rowKey(row)]: id } : synced(group.rows, row, id, current)));
    setLastPicked((current) => ({ ...current, [group.id]: rowKey(row) }));
  };
  // Linking again lines the section up with the card picked last.
  const toggleLinked = (group: MenuGroup) => {
    const linking = !linked[group.id];
    setLinked((current) => ({ ...current, [group.id]: linking }));
    if (!linking) return;
    const from = group.rows.find((row) => rowKey(row) === lastPicked[group.id]) ?? group.rows.find((row) => sizable(row));
    const id = from ? sizeOf(from) : undefined;
    if (from && id) setSizes((current) => synced(group.rows, from, id, current));
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { if (localStorage.getItem(LAYOUT_KEY) === "grid") setLayout("grid"); } catch { /* storage unavailable */ }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const changeLayout = (next: MenuLayout) => {
    keepScrollPlace(() => setLayout(next));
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
    // Groups follow the page's tabs: the order the items came in (Chipotle's Kids Drinks sit
    // with Drinks, not before the High Protein Menu).
    const position = new Map(items.map((item, index) => [item.id ?? item.name, index]));
    const firstAt = (group: MenuGroup) => Math.min(...group.rows.map((row) => position.get(row.id ?? row.name) ?? Infinity));
    return [...base].sort((a, b) => firstAt(a) - firstAt(b)).map((group: MenuGroup) => {
      const sort = overrides[group.id] ?? smartSectionSort(group.id, view.sort);
      return sort === view.sort ? { ...group, sort } : { ...group, sort, rows: rowsFor(sort).filter((row) => getPrimaryMenuCategory(row) === group.id) };
    });
  }, [menu, result, view.sort, view.filters, anchored, overrides, items]);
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
                <button type="button" onClick={() => setFilters({ ...view.filters, [chip.key]: undefined })} aria-label={`Remove ${chip.label}`} className="relative flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 dark:bg-surface-hover px-[11px] text-sm font-semibold text-slate-700 dark:text-slate-200 before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] active:opacity-80 focus-ring">
                  {chip.label}<X size={12} strokeWidth={3} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {groups.map((group) => {
        const sizedCount = group.rows.filter((row) => sizable(row)).length;
        const linkSwitch = sizedCount > 1 ? <SizesLinked on={Boolean(linked[group.id])} onToggle={() => toggleLinked(group)} /> : undefined;
        return (
        <div key={group.id} data-menu-group={anchored ? group.id : undefined} className="px-[18px] pb-3.5">
          {group.title && groups.length > 1 ? (
            anchored ? (
              <NativeSectionSort title={group.title} count={group.rows.length} open={openSort === group.id} onToggle={() => setOpenSort(openSort === group.id ? null : group.id)}
                value={group.sort} options={SECTION_SORTS.filter((option) => option.value !== "highest-fiber" || menu.hasFiber)} label={sortLabel(group.sort)}
                onChange={(value) => saveOverrides({ ...overrides, [group.id]: value })}
                // Green when this section ranks differently from the menu.
                highlighted={group.sort !== view.sort} headingClassName="h-11 px-0.5 text-lg font-bold" rowClassName="px-0.5" trailing={linkSwitch} />
            ) : (
              <div className="flex h-11 items-center justify-between gap-3 px-0.5">
                <h3 className="flex items-center gap-2 text-lg font-bold">{group.title}<span className="text-[15px] font-normal text-slate-500 dark:text-slate-400">{group.rows.length}</span></h3>
                {linkSwitch}
              </div>
            )
          ) : null}
          <ul className={layout === "list" ? "flex flex-col gap-2.5" : "grid grid-cols-2 gap-2.5"}>
            {group.rows.map((row, index) => {
              const title = rowTitle(row, variantsShown);
              const full = sizable(row);
              const sizeId = full ? sizeOf(row) : undefined;
              // The card's size goes with it when it opens or is added.
              const variant = full && sizeId !== full.defaultVariantId ? full.variants?.find((v) => v.id === sizeId) : undefined;
              const sized = variant ? { ...row, defaultVariantId: variant.id, variants: [variant] } : row;
              const match = inCart(sized);
              return (
                <li key={rowKey(row)} className={layout === "list" ? "min-w-0" : "flex min-w-0"}>
                  <MenuItemCard
                    item={full ?? row} title={title} sizeId={sizeId} onSize={full ? (id) => pickSize(group, row, id) : undefined} rank={!isDefaultOrderSort(group.sort) ? index + 1 : undefined} mode={anchored ? resolveCardDisplayMode(isDefaultOrderSort(group.sort) ? undefined : getRankState(group.sort).metric, view.filters.cardDisplayOverride) : mode} layout={layout} quantity={match?.quantity ?? 0}
                    onOpen={() => onOpen(sized)} onAdd={() => onAdd(sized, title)} onRemove={() => { if (match) onRemove(match); }}
                  />
                </li>
              );
            })}
          </ul>
        </div>
        );
      })}

      {result.rows.length ? null : (
        <div className="px-10 pt-8 text-center">
          <h3 className="text-xl font-bold">{hasCategories(view.filters) ? "No items match" : "No categories selected"}</h3>
          <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300">{hasCategories(view.filters) ? "Loosen a filter to see more of this menu." : "Choose at least one category."}</p>
          <button type="button" onClick={() => (hasCategories(view.filters) ? setFilters(clearNutrition(view.filters)) : reset())} className="mt-2 h-11 cursor-pointer px-3 text-base font-semibold text-accent-strong focus-ring">{hasCategories(view.filters) ? "Reset filters" : "Show everything"}</button>
        </div>
      )}

      {sheet === "refine" ? <MenuRefineSheet menu={menu} view={view} matching={result.rows.length} action={action} disabled={!result.rows.length} showCategories={false} onFilters={setFilters} onSort={setSort} onReset={reset} onClose={closeSheet} /> : null}
    </>
  );
}

// "Link sizes" and a small switch, at the right of a section's title.
function SizesLinked({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onToggle}
      className="flex min-h-8 shrink-0 cursor-pointer items-center gap-[7px] text-[12.5px] font-semibold text-slate-500 focus-ring dark:text-slate-400">
      Link sizes
      <span aria-hidden="true" className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors duration-200 motion-reduce:transition-none ${on ? "bg-accent-strong" : "bg-slate-300 dark:bg-control"}`}>
        <span className={`absolute top-0.5 size-3.5 rounded-full bg-white shadow-[0_1px_2px_rgba(15,23,42,0.25)] transition-[left] duration-200 motion-reduce:transition-none dark:bg-surface-card ${on ? "left-[14px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

// Reset narrows nothing but keeps how cards and variants are shown.
const displayOf = (filters: Filters): Filters => ({
  cardDisplayOverride: filters.cardDisplayOverride,
  showServingSizeVariants: filters.showServingSizeVariants,
  showRecipeVariants: filters.showRecipeVariants,
  separateSizesInProteinScore: filters.separateSizesInProteinScore,
});
