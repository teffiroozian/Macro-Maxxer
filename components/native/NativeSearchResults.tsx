"use client";
import { LayoutGrid, Rows3, X } from "lucide-react";
import type { Filters } from "@/lib/menuSections/filterOptions";
import { ALL_SCOPE_ITEM_LIMIT, ALL_SCOPE_RESTAURANT_LIMIT, rankingNote, rankingScore, searchFilterChips, type NativeSearchScope, type SearchRanking, type ServingRestaurant } from "@/lib/native/searchResults";
import { nativeResultCount, nativeResultKey } from "@/lib/search/nativeSearchPresentation";
import type { ContentSearchResult } from "@/lib/search/searchAllContent";
import type { SearchIndexEntry } from "@/lib/search/searchIndex";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import type { SearchResult } from "@/types/search";
import { setPendingMenuSearch } from "@/lib/native/pendingMenuSearch";
import NativeMenuItemCard from "./search/NativeMenuItemCard";
import NativeNoResults from "./search/NativeNoResults";
import NativeRestaurantRow from "./search/NativeRestaurantRow";
import NativeServingRow from "./search/NativeServingRow";
import type { NativeMenuLayout } from "./search/NativeLayoutToggle";

const TRY_ANOTHER = "Check the spelling or try a simpler word, like “salad” or “chicken”.";

function Status({ text }: { text: string }) {
  return <p aria-live="polite" className="flex min-h-11 items-center px-0.5 text-sm text-slate-600 dark:text-slate-300">{text}</p>;
}

function Skeleton({ layout, count }: { layout: NativeMenuLayout; count: number }) {
  const list = layout === "list";
  return (
    <div aria-hidden="true" className={`grid ${list ? "grid-cols-1 gap-2.5" : "grid-cols-2 gap-3"}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`animate-pulse rounded-3xl border border-black/8 bg-surface-card p-3 motion-reduce:animate-none dark:border-hairline ${list ? "flex gap-3.5" : ""}`}>
          <div className={`bg-slate-100 dark:bg-surface-hover ${list ? "size-[92px] rounded-[18px]" : "h-[108px] rounded-2xl"}`} />
          <div className={`h-[92px] flex-1 rounded-2xl bg-slate-100 dark:bg-surface-hover ${list ? "" : "mt-3"}`} />
        </div>
      ))}
    </div>
  );
}

export default function NativeSearchResults({ query, pending, loadingItems, scope, restaurants, serving, items, totalItems, index, layout, ranking, filters, onFilters, onLayout, onScope, onSelect, onBrowse, onClear }: {
  query: string;
  // The menu item results have not caught up with the typed query yet.
  pending: boolean;
  loadingItems: boolean;
  scope: NativeSearchScope;
  restaurants: RestaurantIndexEntry[];
  // Restaurants that have matching items, without the name matches.
  serving: ServingRestaurant[];
  // Ranked and filtered for the Menu Items scope, plain relevance for All.
  items: ContentSearchResult[];
  totalItems: number;
  index: SearchIndexEntry[] | null;
  layout: NativeMenuLayout;
  ranking: SearchRanking;
  filters: Filters;
  onFilters: (filters: Filters) => void;
  onLayout: (layout: NativeMenuLayout) => void;
  onScope: (scope: NativeSearchScope) => void;
  onSelect: (result: SearchResult) => void;
  onBrowse: () => void;
  onClear: () => void;
}) {
  const shownQuery = query.trim().slice(0, 40);
  const waiting = pending || loadingItems;
  const browse = { label: "Browse restaurants", onClick: onBrowse };
  const clear = { label: "Clear search", onClick: onClear };
  const instead = (count: number, kind: "restaurants" | "menu-items") => `${nativeResultCount(count, kind)} ${count === 1 ? "matches" : "match"} instead.`;
  const restaurantCards = (
    <ul className="flex flex-col gap-2.5">
      {restaurants.map((restaurant) => {
        const entry = index?.find((e) => e.restaurant.id === restaurant.id);
        return <NativeRestaurantRow key={restaurant.id} restaurant={restaurant} count={entry ? entry.items.length + entry.entreeBuilders.length : undefined} onSelect={(selected) => onSelect({ kind: "restaurant", restaurant: selected })} />;
      })}
    </ul>
  );

  const servingCards = (list: ServingRestaurant[]) => (
    <ul className="flex flex-col gap-2.5">
      {list.map((entry) => <NativeServingRow key={entry.restaurant.id} serving={entry} query={shownQuery} onSelect={(selected) => { setPendingMenuSearch(selected.id, shownQuery); onSelect({ kind: "restaurant", restaurant: selected }); }} />)}
    </ul>
  );
  const heading = (title: string, detail?: string) => (
    <div className="flex h-11 items-center justify-between gap-3 px-0.5">
      <h2 className="min-w-0 truncate text-xl font-bold">{title}</h2>
      {detail ? <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">{detail}</span> : null}
    </div>
  );

  if (scope === "restaurants") {
    if (restaurants.length || serving.length) return (
      <>
        <p aria-live="polite" className="sr-only">{nativeResultCount(restaurants.length + serving.length, "restaurants")}</p>
        {restaurants.length ? <section className="mb-3.5">{heading("Name matches")}{restaurantCards}</section> : null}
        {serving.length ? <section>{heading(`Serve “${shownQuery}”`, "most matches first")}{servingCards(serving)}</section> : null}
      </>
    );
    if (waiting) return <Status text="Searching…" />;
    return totalItems
      ? <NativeNoResults title={`No restaurants for “${shownQuery}”`} detail={instead(totalItems, "menu-items")} primary={{ label: "Show menu items", onClick: () => onScope("menu-items") }} secondary={browse} />
      : <NativeNoResults title={`No results for “${shownQuery}”`} detail={TRY_ANOTHER} primary={browse} secondary={clear} />;
  }

  if (scope === "menu-items") {
    if (!totalItems) {
      if (waiting) return <><Status text="Searching…" /><Skeleton layout={layout} count={4} /></>;
      return restaurants.length
        ? <NativeNoResults title={`No menu items for “${shownQuery}”`} detail={instead(restaurants.length, "restaurants")} primary={{ label: "Show restaurants", onClick: () => onScope("restaurants") }} secondary={clear} />
        : <NativeNoResults title={`No results for “${shownQuery}”`} detail={TRY_ANOTHER} primary={browse} secondary={clear} />;
    }
    const chips = searchFilterChips(filters);
    return (
      <>
        <div className="flex min-h-11 flex-wrap items-center gap-2 px-0.5 py-1">
          <p aria-live="polite" className="mr-auto text-sm text-slate-600 dark:text-slate-300">{chips.length ? <>{items.length} of {totalItems}<span className="sr-only"> menu items</span></> : nativeResultCount(totalItems, "menu-items")}</p>
          {chips.map((chip) => (
            <button key={chip.key} type="button" onClick={() => onFilters({ ...filters, [chip.key]: undefined })} aria-label={`Remove filter: ${chip.label}`} className="relative flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 dark:bg-surface-hover px-3 text-sm font-semibold text-slate-700 dark:text-slate-200 before:absolute before:-inset-y-1 before:inset-x-0 focus-ring">{chip.label}<X size={13} strokeWidth={3} aria-hidden="true" /></button>
          ))}
          <button type="button" onClick={() => onLayout(layout === "list" ? "grid" : "list")} aria-label={`Show as ${layout === "list" ? "grid" : "list"}`} className="-mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-600 active:bg-slate-900/[.06] dark:text-slate-300 dark:active:bg-surface-hover focus-ring">
            {layout === "list" ? <LayoutGrid size={19} strokeWidth={2.2} aria-hidden="true" /> : <Rows3 size={19} strokeWidth={2.2} aria-hidden="true" />}
          </button>
        </div>
        {items.length ? (
          <div className={`grid ${layout === "grid" ? "grid-cols-2 gap-3" : "grid-cols-1 gap-2.5"}`}>
            {items.map((result) => <NativeMenuItemCard key={nativeResultKey(result)} result={result} layout={layout} note={rankingNote(result, ranking)} score={rankingScore(result, ranking)} onSelect={onSelect} />)}
          </div>
        ) : <NativeNoResults title="No items fit these filters" detail={`Loosen or clear them to see ${nativeResultCount(totalItems, "menu-items")} for “${shownQuery}”.`} primary={{ label: "Clear filters", onClick: () => onFilters({}) }} />}
      </>
    );
  }

  if (!restaurants.length && !serving.length && !totalItems) {
    return waiting
      ? <><Status text="Searching…" /><Skeleton layout="list" count={3} /></>
      : <NativeNoResults title={`No results for “${shownQuery}”`} detail={TRY_ANOTHER} primary={browse} secondary={clear} />;
  }
  const shown = items.slice(0, ALL_SCOPE_ITEM_LIMIT);
  // Name matches show in full; without one, the restaurants that serve it stand in.
  const shownRestaurants = restaurants.length || Math.min(serving.length, ALL_SCOPE_RESTAURANT_LIMIT);
  return (
    <>
      <p aria-live="polite" className="sr-only">{nativeResultCount(restaurants.length, "restaurants")}, {nativeResultCount(totalItems, "menu-items")}</p>
      {restaurants.length || serving.length ? (
        <section className="mb-3.5">
          <div className="flex h-11 items-center justify-between px-0.5">
            <h2 className="text-xl font-bold">Restaurants</h2>
            {restaurants.length + serving.length > shownRestaurants ? <button type="button" onClick={() => onScope("restaurants")} aria-label={`See all ${restaurants.length + serving.length} restaurants`} className="-mr-1 flex h-11 cursor-pointer items-center px-1.5 text-[15px] font-semibold text-accent-strong focus-ring">See all {restaurants.length + serving.length}</button> : null}
          </div>
          {restaurants.length ? restaurantCards : servingCards(serving.slice(0, ALL_SCOPE_RESTAURANT_LIMIT))}
        </section>
      ) : null}
      {totalItems || loadingItems ? (
        <section>
          <div className="flex h-11 items-center justify-between px-0.5">
            <h2 className="text-xl font-bold">Menu items</h2>
            {totalItems > shown.length ? <button type="button" onClick={() => onScope("menu-items")} aria-label={`See all ${totalItems} menu items`} className="-mr-1 flex h-11 cursor-pointer items-center px-1.5 text-[15px] font-semibold text-accent-strong focus-ring">See all {totalItems}</button> : null}
          </div>
          {shown.length ? (
            <div className="grid grid-cols-1 gap-2.5">
              {shown.map((result) => <NativeMenuItemCard key={nativeResultKey(result)} result={result} layout="list" onSelect={onSelect} />)}
            </div>
          ) : <Skeleton layout="list" count={3} />}
        </section>
      ) : null}
    </>
  );
}
