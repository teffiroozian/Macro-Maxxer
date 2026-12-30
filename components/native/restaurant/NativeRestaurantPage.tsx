"use client";
import { cardChoices } from "@/lib/native/linkedSizes";
import { takePendingItem } from "@/lib/native/pendingItem";
import { keepScrollPlace } from "@/lib/native/keepScrollPlace";
import { brandCoverColor } from "@/lib/native/brandColors";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronRight, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { clearPendingMenuSearch, peekPendingMenuSearch } from "@/lib/native/pendingMenuSearch";
import { getPrimaryMenuCategory } from "@/lib/menuSections/memberships";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { useGlobalItemPreview } from "@/components/GlobalItemPreviewContext";
import { useMenuItemCartAdapter } from "@/components/menu-item-card/useMenuItemCartAdapter";
import NativeOrderBar from "@/components/native/order/NativeOrderBar";
import { useFavoriteRestaurants, useOrderHistory, useSavedMeals } from "@/hooks/useHomeCollections";
import { trackAddToCart } from "@/lib/analytics";
import { getCartItemAddToCartAnalytics } from "@/lib/cart/itemAccessors";
import { buildStandardCartItemPayload } from "@/lib/cart/standardItemConfiguration";
import { resolveCardDisplayMode } from "@/lib/menuItemCard/rankingMacroDisplay";
import { isStandaloneMenuItem } from "@/lib/menuItemCalculations";
import type { Filters } from "@/lib/menuSections/filterOptions";
import { getRankState, isDefaultOrderSort, type SortOption } from "@/lib/menuSections/sortOptions";
import {
  applyGoal, bareTitle, clearNutrition, countSizeLabel, rowSizeLabel, splitsCounts, countActive, createRestaurantMenu, defaultView, exploreCategories, featuredPicks, filterChips, goalLabel, groupRows,
  hasCategories, isNarrowed, menuRows, reconcile, rowKey, rowTitle, searchRows, type GoalId, type RestaurantMenuView,
} from "@/lib/native/restaurantMenu";
import { copyItems, narrowMeals, narrowOrders } from "@/lib/native/savedLibrary";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { cardPortion, portionFactor, scaleNutrition } from "@/lib/pizzaPortions";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";
import type { RestaurantData } from "@/types/restaurant";
import { MenuModeToggle } from "./menu/MenuControlsBar";
import FullMenuBar from "./menu/FullMenuBar";
import type { MenuLayout } from "./menu/MenuDisplaySheet";
import MenuItemCard from "./menu/MenuItemCard";
import MenuRefineSheet from "./menu/MenuRefineSheet";
import { linkButton } from "./menu/MenuSheet";
import ExploreCategoryPage from "./ExploreCategoryPage";
import NativeRestaurantCover from "./NativeRestaurantCover";
import RestaurantFeaturedPicks from "./RestaurantFeaturedPicks";
import RestaurantCategories from "./RestaurantCategories";
import RestaurantTabs, { type RestaurantTab, type YoursTab } from "./RestaurantShortcuts";
import RestaurantTopBar from "./RestaurantTopBar";
import RestaurantYoursPage, { YoursList } from "./RestaurantYoursPage";
import { useYoursPageOrder } from "@/hooks/useYoursPage";
import { useRestaurantScroll } from "./useRestaurantScroll";
import { slideBack, slideForward } from "@/lib/native/pageTransition";

// Shared with the earlier full menu, so a chosen grid carries over.
const LAYOUT_KEY = "native-full-menu-layout";

function formatUpdated(lastUpdated?: string) {
  if (!lastUpdated) return undefined;
  const date = new Date(lastUpdated);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

// builderSection: Build Your Own entry cards for imported builder restaurants;
// builder items themselves stay out of the ranked menu.
export default function NativeRestaurantPage({ restaurantData, builderSection, menuItems, ingredientItems, ownExplore = false }: {
  restaurantData: RestaurantData;
  builderSection?: ReactNode;
  menuItems?: MenuItem[];
  // Build Your Own restaurants: every ingredient, for the full menu's Ingredients view.
  ingredientItems?: MenuItem[];
  // builderSection brings its own Explore the menu cards (Chipotle).
  ownExplore?: boolean;
}) {
  const { id, name, logo, menuSizeSelector } = restaurantData;
  const items = menuItems ?? restaurantData.items;
  const { openPreview } = useGlobalItemPreview();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const exploring = params.get("explore");
  const yoursParam = params.get("yours");
  const yours: YoursTab | null = yoursParam === "meals" || yoursParam === "orders" ? yoursParam : null;
  const yoursOrder = useYoursPageOrder();
  const [pageTab, setPageTab] = useState<RestaurantTab>("menu");
  // Leaving an Explore page lands at the top of the restaurant page.
  useLayoutEffect(() => { if (!exploring && !yours && !document.documentElement.classList.contains("native-restoring")) window.scrollTo({ top: 0, behavior: "instant" }); }, [exploring, yours]);
  const { requestAddItem, updateQuantity, getMatchingItem } = useMenuItemCartAdapter();
  const { requestAddItems } = useCartAddConfirmation();
  const { dismissLastAddedPreview } = useCart();
  const { favorites, toggle: toggleFavorite } = useFavoriteRestaurants();
  const savedMeals = useSavedMeals();
  const orderHistory = useOrderHistory();

  const productMenu = useMemo(
    () => createRestaurantMenu(id, items.filter(isStandaloneMenuItem), menuSizeSelector?.enabled ? menuSizeSelector.defaultValue : undefined),
    [id, items, menuSizeSelector],
  );
  const [showing, setShowing] = useState<"menu" | "ingredients">("menu");
  const ingredientMenu = useMemo(() => (ingredientItems?.length ? createRestaurantMenu(id, ingredientItems) : null), [id, ingredientItems]);
  const menu = showing === "ingredients" && ingredientMenu ? ingredientMenu : productMenu;
  const byId = useMemo(() => new Map(menu.items.map((item) => [item.id ?? item.name, item])), [menu]);
  const categories = useMemo(() => exploreCategories(productMenu), [productMenu]);
  const picks = useMemo(() => featuredPicks(productMenu), [productMenu]);
  const here = useMemo(() => ({ query: "", restaurantId: id, sort: "newest" as const }), [id]);
  const meals = useMemo(() => narrowMeals(savedMeals, here, []), [savedMeals, here]);
  const orders = useMemo(() => narrowOrders(orderHistory, here, []), [orderHistory, here]);

  // Each view (menu, ingredients) keeps its own ranking and limits.
  const [views, setViews] = useState<Partial<Record<"menu" | "ingredients", RestaurantMenuView>>>({});
  const view = views[showing] ?? defaultView(menu);
  const setViewState = (next: RestaurantMenuView) => setViews((current) => ({ ...current, [showing]: next }));
  const [layout, setLayout] = useState<MenuLayout>("list");
  const [sheet, setSheet] = useState<"refine" | "categories" | "nutrition" | null>(null);
  // Opened from a search result: the menu starts on that search.
  const [searching, setSearching] = useState(() => Boolean(peekPendingMenuSearch(id)));
  const [query, setQuery] = useState(() => peekPendingMenuSearch(id));
  // Arrived from the main search with its words applied: Cancel goes back to that search, and
  // "Full menu" stays here with the search closed (Tef, 2026-12-16).
  const [fromSearch, setFromSearch] = useState(() => Boolean(peekPendingMenuSearch(id)));
  useEffect(() => clearPendingMenuSearch(), []);
  const returnTo = useRef(0);
  const bar = useRef<HTMLDivElement>(null);
  const menuTop = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const { compact, pinned } = useRestaurantScroll(bar, menuTop);
  const closeSheet = useCallback(() => setSheet(null), []);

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

  const menuOffset = () => {
    const top = menuTop.current?.getBoundingClientRect().top ?? 0;
    const edge = bar.current?.getBoundingClientRect().bottom ?? 0;
    return Math.max(0, Math.round(window.scrollY + top - edge));
  };
  // After React has laid out the shorter or longer list.
  const toMenu = () => requestAnimationFrame(() => {
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: menuOffset(), behavior: smooth ? "smooth" : "instant" });
  });
  // A changed list starts from its first result, without pulling the page down.
  const toFirst = () => requestAnimationFrame(() => {
    const top = menuOffset();
    if (window.scrollY > top) window.scrollTo({ top, behavior: "instant" });
  });

  const change = (next: RestaurantMenuView) => { setViewState({ ...next, filters: reconcile(menu, next.filters) }); toFirst(); };
  const setFilters = (filters: Filters) => change({ ...view, filters, goal: null });
  const setSort = (sort: SortOption) => change({ ...view, sort, goal: null });
  const reset = () => change({ ...defaultView(menu), filters: { ...defaultView(menu).filters, ...displayOf(view.filters) } });
  const pickGoal = (goal: GoalId) => {
    // Clearing a goal goes back to the menu's own default ranking, never an unranked "menu order".
    if (view.goal === goal) return change({ ...view, filters: clearNutrition(view.filters), sort: defaultView(menu).sort, goal: null });
    const next = applyGoal(menu, view, goal);
    setViewState({ ...next, filters: reconcile(menu, next.filters) });
    toMenu();
  };

  // Ranked by an amount, the Full menu lists each piece count on its own card (Tef, 2026-12-15).
  const result = useMemo(() => menuRows(menu, view, { splitCounts: true }), [menu, view]);
  const splitting = splitsCounts(view);
  const text = query.trim();
  const found = useMemo(() => (searching && text ? searchRows(menu, text) : null), [menu, searching, text]);
  const everything = useMemo(() => {
    if (!searching) return null;
    const all = menu.presets.find((preset) => preset.id === "all");
    return menuRows(menu, { filters: { ...defaultView(menu).filters, categories: all?.ids, categoryPreset: "all" }, sort: "default-order" }).rows;
  }, [menu, searching]);
  const rows = useMemo(() => (searching ? found ?? everything ?? [] : result.rows), [searching, found, everything, result]);
  const ranked = !searching && !isDefaultOrderSort(view.sort);
  const groups = useMemo(
    () => (searching && found ? (found.length ? [{ id: "results", title: "", rows: found }] : []) : groupRows(menu, rows, searching ? "default-order" : view.sort)),
    [menu, rows, found, searching, view.sort],
  );
  const mode = resolveCardDisplayMode(ranked ? getRankState(view.sort).metric : undefined, view.filters.cardDisplayOverride);
  const variantsShown = !searching && Boolean(view.filters.showServingSizeVariants || view.filters.showRecipeVariants || (view.filters.separateSizesInProteinScore && getRankState(view.sort).metric === "protein-score" && ranked));
  const filterCount = countActive(view.filters);
  const narrowed = isNarrowed(menu, view);
  const chips = filterChips(view.filters);
  const action = !hasCategories(view.filters) ? "Choose a category" : result.rows.length ? `Show ${result.rows.length} item${result.rows.length === 1 ? "" : "s"}` : "No items match";


  const source = (row: MenuItem) => {
    const item = byId.get(row.id ?? row.name) ?? row;
    const variant = item.variants?.find((v) => v.id === (row.variants?.length === 1 ? row.variants[0].id : row.defaultVariantId)) ?? item.variants?.find((v) => v.id === item.defaultVariantId) ?? item.variants?.[0];
    return { item, variant };
  };
  // Sizes picked on Full menu cards, by card.
  const [picked, setPicked] = useState<Record<string, string>>({});
  const sizable = (row: MenuItem): MenuItem | undefined => {
    const full = byId.get(row.id ?? row.name);
    const variantId = row.variants?.length === 1 ? row.variants[0].id : row.defaultVariantId ?? full?.defaultVariantId;
    const variants = full ? cardChoices(full, variantId) : [];
    return full && variants.length ? { ...full, variants, defaultVariantId: variantId } : undefined;
  };
  const inCart = (row: MenuItem) => {
    const { item, variant } = source(row);
    return getMatchingItem({ restaurantId: id, itemId: item.id ?? item.name, variantId: variant?.id, portion: cardPortion(variant) });
  };
  const openItem = (row: MenuItem) => {
    const { item, variant } = source(row);
    void openPreview(id, item, variant?.id);
  };
  // A saved meal or recent order opened here waits in the island; leaving the restaurant drops it.
  // Arriving from Continue browsing with an item tapped: open it over the menu (after the page slide).
  useEffect(() => {
    const waiting = takePendingItem(id);
    if (!waiting) return;
    const timer = window.setTimeout(() => void openPreview(id, waiting.item, waiting.variantId), 420);
    return () => window.clearTimeout(timer);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const addOne = (row: MenuItem) => {
    const match = inCart(row);
    if (match) {
      updateQuantity(match.id, match.quantity + 1, { markAsJustAdded: true });
      dismissLastAddedPreview();
      trackAddToCart(getCartItemAddToCartAnalytics(match, 1));
      return;
    }
    const { item, variant } = source(row);
    // Pizza cards show a slice, so + adds a slice.
    const portion = cardPortion(variant);
    const added: CartItem = {
      id: crypto.randomUUID(),
      restaurantId: id,
      itemId: item.id ?? item.name,
      ...buildStandardCartItemPayload({ item, selectedVariant: variant, quantity: 1, portion, nutritionPerItem: scaleNutrition(resolveMenuItemVariantNutrition(item, variant), portionFactor(portion)) }),
    };
    requestAddItem(added, confirmAdded);
  };
  const confirmAdded = () => {
    // The order bar shows the add (count, totals, a "+cal" chip); the trash on the card or
    // in the bar's review takes it back, so there's no Undo toast or Just added sheet.
    dismissLastAddedPreview();
  };
  const addAll = (label: string, list: CartItem[]) => {
    const added = copyItems(list);
    requestAddItems(added, confirmAdded, label);
  };

  // iOS only opens the keyboard when focus lands inside the tap itself.
  const openSearch = () => {
    returnTo.current = window.scrollY;
    flushSync(() => setSearching(true));
    window.scrollTo({ top: 0, behavior: "instant" });
    input.current?.focus({ preventScroll: true });
  };
  const showMenu = () => {
    setFromSearch(false);
    flushSync(() => { setSearching(false); setQuery(""); });
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const closeSearch = () => {
    if (fromSearch) { input.current?.blur(); router.back(); return; }
    flushSync(() => { setSearching(false); setQuery(""); });
    window.scrollTo({ top: returnTo.current, behavior: "instant" });
    searchButton.current?.focus({ preventScroll: true });
  };
  const search = (value: string) => { setQuery(value); window.scrollTo({ top: 0, behavior: "instant" }); };
  const clearSearch = () => { search(""); input.current?.focus({ preventScroll: true }); };


  const exploreSections = useMemo(
    () => categories.map((category) => ({ id: category.id, label: category.label, items: productMenu.items.filter((item) => getPrimaryMenuCategory(item) === category.id) })),
    [categories, productMenu],
  );
  // Saved / Recents at this restaurant: a page of its own (Round 8 R1, Tef 2026-12-15).
  if (yours) {
    return (
      <>
        <RestaurantYoursPage name={name} logo={logo} meals={meals} orders={orders} tab={yours}
          inOrder={yoursOrder.inOrder} onAddOne={yoursOrder.addOne} onRemoveOne={yoursOrder.removeOne} onAddAll={addAll}
          onTab={(tab) => router.replace(`${pathname}?yours=${tab}`, { scroll: false })}
          onBack={() => { if (window.history.length > 1) slideBack(() => router.back()); else router.replace(pathname, { scroll: false }); }} />
        <NativeOrderBar restaurantId={id} />
      </>
    );
  }

  if (exploring && exploreSections.some((section) => section.id === exploring)) {
    return (
      <>
        <ExploreCategoryPage
          restaurantId={id} restaurantName={name} restaurantLogo={logo} sections={exploreSections} current={exploring} sizePreference={menuSizeSelector?.enabled ? menuSizeSelector.defaultValue : undefined}
          onPick={(category) => router.replace(`${pathname}?explore=${encodeURIComponent(category)}`, { scroll: false })}
          onBack={() => { if (window.history.length > 1) slideBack(() => router.back()); else router.replace(pathname, { scroll: false }); }}
          inCart={inCart} onOpen={openItem} onAdd={addOne} onRemove={(match) => updateQuantity(match.id, match.quantity - 1)}
        />
        <NativeOrderBar restaurantId={id} />
      </>
    );
  }

  return (
    <>
      <RestaurantTopBar
        barRef={bar} inputRef={input} searchButtonRef={searchButton}
        name={name} logo={logo} compact={compact} pinned={pinned} favorite={favorites.includes(id)} searching={searching} query={query}
        onFavorite={() => toggleFavorite(id)} onSearch={openSearch} onQuery={search} onClear={clearSearch} onCancel={closeSearch}
      />
      <main className="native-nav-page min-h-[var(--app-viewport-height)] bg-surface-well pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] text-slate-900 dark:bg-app-background dark:text-slate-50">
        {searching ? <div aria-hidden="true" className="h-[calc(var(--safe-area-top)+52px)]" /> : (
          <>
            <NativeRestaurantCover name={name} logo={logo} color={brandCoverColor(id, restaurantData.coverColor)} updatedLabel={formatUpdated(restaurantData.lastUpdated)} />
            <RestaurantTabs meals={meals} orders={orders} value={pageTab} onChange={setPageTab} />
            {pageTab === "menu" ? (
              <div className="flex flex-col gap-3.5 pb-3.5 pt-3.5">
                <RestaurantFeaturedPicks picks={picks} onOpen={openItem} inCart={inCart} onAdd={addOne} onRemove={(match) => updateQuantity(match.id, match.quantity - 1)} />
                {builderSection}
                {ownExplore ? null : <RestaurantCategories categories={categories} onPick={(category) => slideForward(() => router.push(`${pathname}?explore=${encodeURIComponent(category)}`, { scroll: false }))} />}
              </div>
            ) : (
              <YoursList name={name} meals={meals} orders={orders} tab={pageTab} inOrder={yoursOrder.inOrder} onAddOne={yoursOrder.addOne} onRemoveOne={yoursOrder.removeOne} onAddAll={addAll} className="min-h-[60vh] pb-40 pt-3.5" />
            )}
          </>
        )}

        {searching || pageTab === "menu" ? <section aria-label={searching ? `Search ${name}` : "Full menu"} className={`min-h-[calc(var(--app-viewport-height)-var(--safe-area-top)-52px)] ${searching ? "" : "mx-1.5 mb-4 rounded-[28px] bg-white pb-2 pt-7 dark:bg-surface-card"}`} onTouchMove={() => input.current?.blur()}>
          {searching ? null : (
            <>
              <div className="flex items-center gap-2 pb-1 pl-[18px] pr-3">
                <h2 className="min-w-0 flex-1 text-[22px] font-bold leading-[30px]">Full menu</h2>
                {ingredientMenu ? <MenuModeToggle mode={showing} onChange={(next) => { setShowing(next); toFirst(); }} /> : null}
              </div>
              <div ref={menuTop} aria-hidden="true" />
              <div className={`sticky top-[calc(var(--safe-area-top)+52px)] z-[calc(var(--z-sticky)-1)] bg-white dark:bg-surface-card ${pinned ? "shadow-[0_1px_0_#e2e8f0] dark:shadow-[0_1px_0_var(--border-divider)]" : ""}`}>
                <FullMenuBar count={result.rows.length} total={filterCount ? result.pool : undefined} noun={showing === "ingredients" ? "ingredients" : "items"} sort={view.sort} hasFiber={menu.hasFiber} nutritionCount={filterCount} layout={layout} onSort={setSort} onLayout={changeLayout} onCategories={() => setSheet("categories")} onNutrition={() => setSheet("nutrition")} />
              </div>
            </>
          )}

          {searching ? (
            text ? (
              <div className="flex min-h-11 items-center justify-between gap-3 px-5">
                <p role="status" className="min-w-0 truncate text-[15px] text-slate-600 dark:text-slate-300"><b className="font-bold text-slate-900 dark:text-slate-50">{rows.length}</b> {rows.length === 1 ? "item" : "items"} for “{text}”</p>
                {fromSearch ? <button type="button" onClick={showMenu} className="flex h-11 shrink-0 cursor-pointer items-center gap-0.5 text-[15px] font-semibold text-accent-strong focus-ring">Full menu<ChevronRight size={16} strokeWidth={2.6} aria-hidden="true" /></button> : null}
              </div>
            ) : null
          ) : (
            view.goal || chips.length || narrowed ? (
              <div className="flex items-start gap-3 px-[18px] pb-3 pt-1">
                <ul aria-label="Active filters" className="flex min-w-0 flex-1 flex-wrap gap-2">
                  {view.goal ? <Chip label={goalLabel(view.goal)} onRemove={() => view.goal && pickGoal(view.goal)} /> : null}
                  {chips.map((chip) => <Chip key={chip.key} label={chip.label} onRemove={() => setFilters({ ...view.filters, [chip.key]: undefined })} />)}
                </ul>
                {narrowed ? <button type="button" onClick={reset} className={`!h-8 ${linkButton}`}>Reset</button> : null}
              </div>
            ) : <div className="h-1" />
          )}

          {groups.map((group) => (
            <div key={group.id} className="px-3 pb-3.5">
              {group.title ? <h3 className="flex h-11 items-center gap-2 px-0.5 text-lg font-bold">{group.title}<span className="text-[15px] font-normal text-slate-500 dark:text-slate-400">{group.rows.length}</span></h3> : null}
              <ul className={layout === "list" ? "flex flex-col gap-2.5" : "grid grid-cols-2 gap-2.5"}>
                {group.rows.map((row, index) => {
                  // Split counts and search results carry their size as a small grey label (L2).
                  // One card per item (Protein Score, menu order, search): its size pill opens the size menu
                  // (M2). The card keeps its place whatever size is picked, since the ranking goes by the size
                  // it ranked with; a picked size only changes the numbers shown (Tef, 2026-12-16).
                  const full = (splitting && !searching) || variantsShown ? undefined : sizable(row);
                  const sizeLabel = full ? undefined : searching ? rowSizeLabel(row, byId.get(row.id ?? row.name)) : splitting ? countSizeLabel(row) : undefined;
                  const title = sizeLabel || full ? bareTitle(row) : rowTitle(row, variantsShown);
                  const sizeId = full ? picked[rowKey(row)] ?? full.defaultVariantId : undefined;
                  const variant = full && sizeId !== full.defaultVariantId ? full.variants?.find((v) => v.id === sizeId) : undefined;
                  const sized = variant ? { ...row, defaultVariantId: variant.id, variants: [variant] } : row;
                  const match = inCart(sized);
                  return (
                    <li key={rowKey(row)} className={layout === "list" ? "min-w-0" : "flex min-w-0"}>
                      <MenuItemCard
                        item={full ?? row} title={title} sizeLabel={sizeLabel} sizeId={sizeId} onSize={full ? (id) => setPicked((now) => ({ ...now, [rowKey(row)]: id })) : undefined} sizeStyle="menu"
                        rank={ranked ? index + 1 : undefined} mode={mode} layout={layout} query={searching ? text : undefined} quantity={match?.quantity ?? 0}
                        onOpen={() => openItem(sized)} onAdd={() => addOne(sized)} onRemove={() => { if (match) updateQuantity(match.id, match.quantity - 1); }}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {rows.length ? null : searching ? (
            <div className="px-10 pt-10 text-center">
              <h3 className="text-xl font-bold [overflow-wrap:anywhere]">No items match “{text}”</h3>
              <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300">Try another word, or look through the menu.</p>
              <button type="button" onClick={clearSearch} className="mt-2 h-11 cursor-pointer px-3 text-base font-semibold text-accent-strong focus-ring">Clear search</button>
            </div>
          ) : (
            <div className="px-10 pt-8 text-center">
              <h3 className="text-xl font-bold">{hasCategories(view.filters) ? "No items match" : "No categories selected"}</h3>
              <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300">{hasCategories(view.filters) ? "Loosen a filter to see more of the menu." : "Choose at least one category."}</p>
              <button type="button" onClick={() => (hasCategories(view.filters) ? setFilters(clearNutrition(view.filters)) : reset())} className="mt-2 h-11 cursor-pointer px-3 text-base font-semibold text-accent-strong focus-ring">{hasCategories(view.filters) ? "Reset filters" : `Show ${menu.main.label}`}</button>
            </div>
          )}
        </section> : null}
      </main>

      {sheet ? <MenuRefineSheet only={sheet === "refine" ? undefined : sheet} menu={menu} view={view} matching={result.rows.length} action={action} disabled={!result.rows.length} onFilters={setFilters} onSort={setSort} onReset={reset} onClose={closeSheet} /> : null}
      {/* Searching is about finding an item; the order bar comes back after. */}
      {searching ? null : <NativeOrderBar restaurantId={id} />}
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

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <li>
      <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className="relative flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 dark:bg-surface-hover px-[11px] text-sm font-semibold text-slate-700 dark:text-slate-200 before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] active:opacity-80 focus-ring">
        {label}<X size={12} strokeWidth={3} aria-hidden="true" />
      </button>
    </li>
  );
}
