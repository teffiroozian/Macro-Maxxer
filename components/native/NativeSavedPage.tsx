"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { orderItemNames, orderPlaceName } from "@/components/native/home/orderPresentation";
import { useMealEditActions } from "@/hooks/useMealEditActions";
import { peekMealEditFlash, takeMealEditFlash } from "@/lib/native/mealEdit";
import { useSavedLibrary, useStorageReady } from "@/hooks/useHomeCollections";
import { findMatchingMeal } from "@/lib/native/orderWorkspace";
import {
  ALL_RESTAURANTS, changeMeal, copyItems, createMeal, duplicateMeal, narrowMeals, narrowOrders, savedRestaurants, type SavedSort, type SavedTab,
} from "@/lib/native/savedLibrary";
import { requestedSavedTab, requestSavedTab } from "@/lib/native/savedTabRequest";
import { getAllRestaurants } from "@/lib/restaurants";
import { useOpenSavedMeal } from "@/hooks/useOpenSavedMeal";
import { useSwipePager } from "@/hooks/useSwipePager";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import PastOrderSheet from "./saved/PastOrderSheet";
import SavedDeleteSheet from "./saved/SavedDeleteSheet";
import SavedEmpty from "./saved/SavedEmpty";
import SavedFilterBar from "./saved/SavedFilterBar";
import SavedHistory from "./saved/SavedHistory";
import SavedMealCard from "./saved/SavedMealCard";
import SavedMealMenu from "./saved/SavedMealMenu";
import SavedMealNameSheet from "./saved/SavedMealNameSheet";
import SavedTabs from "./saved/SavedTabs";
import SavedToast, { type SavedNotice } from "./saved/SavedToast";

type Overlay = { kind: "menu" | "rename" | "delete" | "order" | "save-order"; id: string };

const SAVED_TABS: SavedTab[] = ["meals", "history"];
const NOUN: Record<SavedTab, string> = { meals: "saved meals", history: "recent orders" };

const restaurants = getAllRestaurants().filter((restaurant) => !restaurant.isComingSoon);

export default function NativeSavedPage() {
  const router = useRouter();
  const ready = useStorageReady();
  const { meals, orders, updateMeals } = useSavedLibrary();
  const { items: cartItems, addItem, removeItem, dismissLastAddedPreview } = useCart();
  const { requestAddItems } = useCartAddConfirmation();
  const [tab, setTab] = useState<SavedTab>(requestedSavedTab);
  // The tab a slide is heading to: the tab control switches as the slide starts.
  const [heading, setHeading] = useState<SavedTab | null>(null);
  const [chosenRestaurant, setChosenRestaurant] = useState(ALL_RESTAURANTS);
  const sort: SavedSort = "newest";
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  // Opens with "Meal updated" after saving an edit on the Order page.
  const [notice, setNotice] = useState<SavedNotice | null>(() => { const text = peekMealEditFlash(); return text ? { id: Date.now(), text } : null; });
  const noticeId = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOverlay(null), []);
  const closeNotice = useCallback(() => setNotice(null), []);
  // Saved keeps the tab you left it on; tapping Saved again in the tab bar
  // goes back to the Saved tab (Tef, 2026-12-14).
  useEffect(() => requestSavedTab(tab), [tab]);
  useEffect(() => {
    const reset = () => { setTab("meals"); setSearching(false); setQuery(""); };
    window.addEventListener("native-nav-reselect-saved", reset);
    return () => window.removeEventListener("native-nav-reselect-saved", reset);
  }, []);
  const mealEdit = useMealEditActions();
  const openMeal = useOpenSavedMeal();
  useEffect(() => { takeMealEditFlash(); }, []);

  const options = useMemo(() => savedRestaurants(restaurants, meals, [], orders), [meals, orders]);
  // Removing the last thing from a restaurant also removes its filter.
  const restaurantId = options.some((r) => r.id === chosenRestaurant) ? chosenRestaurant : ALL_RESTAURANTS;
  const text = searching ? query.trim() : "";
  const view = useMemo(
    () => ({ query: text, restaurantId: searching ? ALL_RESTAURANTS : restaurantId, sort }),
    [text, searching, restaurantId],
  );
  const shownMeals = useMemo(() => narrowMeals(meals, view, restaurants), [meals, view]);
  const shownOrders = useMemo(() => narrowOrders(orders, view, restaurants), [orders, view]);
  const counts = { meals: shownMeals.length, history: shownOrders.length };

  const toTop = () => window.scrollTo({ top: 0, behavior: "instant" });
  const openSearch = () => {
    // iOS only opens the keyboard when focus lands inside the tap itself.
    flushSync(() => setSearching(true));
    toTop();
    input.current?.focus({ preventScroll: true });
  };
  const closeSearch = () => {
    flushSync(() => { setSearching(false); setQuery(""); });
    toTop();
    searchButton.current?.focus({ preventScroll: true });
  };
  const search = (value: string) => { setQuery(value); toTop(); };
  const clearSearch = () => { search(""); input.current?.focus({ preventScroll: true }); };
  // Saved and Recents sit side by side and follow the finger (hooks/useSwipePager).
  const { frame: pagerFrame, track: pagerTrack, pane: pagerPane, go: goToTab, onTouchStart: swipeStart, onTouchMove: swipeMove, onTouchEnd: swipeEnd } = useSwipePager({
    index: SAVED_TABS.indexOf(tab), count: SAVED_TABS.length, disabled: Boolean(overlay), mounted: ready,
    onHeading: (at) => setHeading(SAVED_TABS[at]),
    onIndex: (at) => { flushSync(() => { setTab(SAVED_TABS[at]); setHeading(null); }); toTop(); },
  });
  const changeTab = (next: SavedTab) => goToTab(SAVED_TABS.indexOf(next));

  const say = (message: string, undo?: () => void) => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, text: message, undo });
  };

  // then: Edit opens the order instead of showing the notice.
  const addToOrder = (label: string, source: CartItem[], then?: () => void) => {
    const added = copyItems(source);
    const before = cartItems;
    close();
    requestAddItems(added, ({ replaced }) => {
      // This page confirms with its own notice instead of the Just added sheet.
      dismissLastAddedPreview();
      if (then) { then(); return; }
      say(`${label} added to order`, () => {
        added.forEach((item) => removeItem(item.id));
        if (replaced) before.forEach(addItem);
        dismissLastAddedPreview();
      });
    });
  };
  const meal = overlay ? meals.find((m) => m.id === overlay.id) : undefined;
  const order = overlay ? orders.find((o) => o.id === overlay.id) : undefined;
  const show = (kind: Overlay["kind"], id: string) => setOverlay({ kind, id });
  // An order already saved as a meal says which one instead of saving twice.
  const saveOrder = (id: string, source: CartItem[]) => {
    const match = findMatchingMeal(meals, source);
    if (match) { close(); say(`Already saved as ${match.name}`); } else show("save-order", id);
  };
  const duplicate = (id: string, name: string) => {
    close();
    updateMeals((current) => duplicateMeal(current, id));
    say(`${name} duplicated`);
  };

  return (
    <main className="native-nav-page native-status-scrim min-h-[var(--app-viewport-height)] bg-slate-50 pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] text-slate-900 dark:bg-app-background dark:text-slate-50">
      <header className="sticky top-0 z-[var(--z-sticky)] bg-slate-50 pb-1.5 pt-[calc(var(--safe-area-top)+6px)] dark:bg-app-background">
        <h1 className={searching ? "sr-only" : "float-left flex h-[52px] items-center px-5 font-heading text-[28px] font-bold leading-[1.15] tracking-[-0.02em]"}>Saved</h1>
        {searching ? (
          <div role="search" className="flex items-center px-[18px]">
            <label htmlFor="native-saved-search" className="flex h-[52px] min-w-0 flex-1 cursor-text items-center gap-3 rounded-full bg-surface-card pl-[18px] pr-1.5 shadow-[0_0_0_2px_var(--product-accent),var(--elev-2)]">
              <Search size={20} strokeWidth={2.4} className="shrink-0 text-accent" aria-hidden="true" />
              <input
                id="native-saved-search"
                ref={input}
                type="search"
                enterKeyHint="search"
                aria-label="Search saved"
                placeholder="Search saved"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={query}
                onChange={(event) => search(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
                  if (event.key === "Escape") { event.preventDefault(); closeSearch(); }
                }}
                className="native-search-input min-w-0 flex-1 border-0 bg-transparent p-0 text-[17px] text-slate-900 caret-accent outline-none placeholder:text-slate-500 dark:text-slate-50 dark:placeholder:text-slate-400"
              />
              {query ? <button type="button" aria-label="Clear search" onMouseDown={(event) => event.preventDefault()} onClick={(event) => { event.preventDefault(); clearSearch(); }} className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-ring"><span className="flex size-[22px] items-center justify-center rounded-full bg-slate-500 text-white dark:bg-slate-400 dark:text-slate-950"><X size={12} strokeWidth={3.4} aria-hidden="true" /></span></button> : null}
            </label>
            <button type="button" onClick={closeSearch} className="flex h-11 shrink-0 cursor-pointer items-center pl-3.5 text-base font-semibold text-accent-strong focus-ring">Cancel</button>
          </div>
        ) : (
          <div className="flex h-[52px] items-center justify-end px-5">
            <button ref={searchButton} type="button" aria-label="Search saved" onClick={openSearch} className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-black/8 bg-surface-card shadow-elev-2 active:bg-slate-100 dark:border-hairline dark:active:bg-surface-hover focus-ring">
              <Search size={20} strokeWidth={2.3} aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="clear-both px-[18px] pt-1.5"><SavedTabs tab={heading ?? tab} counts={text ? counts : undefined} onChange={changeTab} /></div>
      </header>

      {ready ? (
        <div ref={pagerFrame} onTouchMove={(event) => { input.current?.blur(); swipeMove(event); }} onTouchStart={swipeStart} onTouchEnd={swipeEnd} onTouchCancel={swipeEnd}
          className="min-h-[calc(var(--app-viewport-height)-var(--safe-area-top)-130px)] touch-pan-y overflow-x-clip">
          <div ref={pagerTrack} className="flex items-start will-change-transform" style={{ width: `${SAVED_TABS.length * 100}%` }}>
            {SAVED_TABS.map((pane, at) => {
              const total = { meals: meals.length, history: orders.length }[pane];
              return (
                <div key={pane} ref={pagerPane(at)} id={pane === tab ? "saved-panel" : undefined} role="tabpanel" aria-labelledby={`saved-tab-${pane}`} style={{ width: `${100 / SAVED_TABS.length}%` }} className="shrink-0">
                  {!total && !text ? <SavedEmpty tab={pane} restaurants={restaurants} /> : null}
                  {total && !searching ? <SavedFilterBar restaurants={options} restaurantId={restaurantId} onRestaurant={(id) => { setChosenRestaurant(id); toTop(); }} /> : null}
                  <div className={searching ? "pt-2.5" : ""}>
                    {pane === "meals" && shownMeals.length ? (
                      <ul className="flex flex-col gap-4 px-[18px] pb-1.5">
                        {shownMeals.map((m) => <li key={m.id}><SavedMealCard meal={m} restaurants={restaurants} onOpen={() => openMeal(m)} onMenu={() => show("menu", m.id)} onAdd={() => addToOrder(m.name, m.items)} /></li>)}
                      </ul>
                    ) : null}
                    {pane === "history" && shownOrders.length ? <SavedHistory orders={shownOrders} restaurants={restaurants} onOpen={(o) => show("order", o.id)} /> : null}
                  </div>
                  {!counts[pane] && (total || text) ? (
                    <div role="status" className="px-10 pt-14 text-center">
                      <h2 className="text-xl font-bold [overflow-wrap:anywhere]">{text ? `Nothing matches “${text}”` : `No ${NOUN[pane]} from ${restaurants.find((r) => r.id === restaurantId)?.name ?? "here"}`}</h2>
                      <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300">{text ? (counts.meals + counts.history ? "There are matches in the other tab." : "Try a meal or restaurant name.") : "Pick another restaurant to see the rest."}</p>
                      <button type="button" onClick={text ? clearSearch : () => setChosenRestaurant(ALL_RESTAURANTS)} className="mt-2 h-11 cursor-pointer px-3 text-base font-semibold text-accent-strong focus-ring">{text ? "Clear search" : "Show all restaurants"}</button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div aria-live="polite">{notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null}</div>

      {overlay?.kind === "menu" && meal ? (
        <SavedMealMenu
          key="menu" meal={meal} restaurants={restaurants} onClose={close}
          onRename={() => show("rename", meal.id)}
          onEdit={() => { close(); mealEdit.start(meal); }}
          onDuplicate={() => duplicate(meal.id, meal.name)}
          onDelete={() => show("delete", meal.id)}
        />
      ) : null}
      {overlay?.kind === "rename" && meal ? (
        <SavedMealNameSheet key="rename" title="Rename meal" initialName={meal.name} submitLabel="Save" onClose={close} onSubmit={(name) => { close(); updateMeals((current) => changeMeal(current, meal.id, { name })); say(`Renamed to ${name}`); }} />
      ) : null}
      {overlay?.kind === "delete" && meal ? (
        <SavedDeleteSheet key="delete" name={meal.name} onClose={close} onDelete={() => { close(); updateMeals((current) => current.filter((m) => m.id !== meal.id)); say(`${meal.name} deleted`); }} />
      ) : null}
      {overlay?.kind === "order" && order ? (
        <PastOrderSheet
          key="order" order={order} restaurants={restaurants} onClose={close}
          onAdd={() => addToOrder(`${orderPlaceName(order.items, restaurants)} order`, order.items)}
          onEdit={() => addToOrder(`${orderPlaceName(order.items, restaurants)} order`, order.items, () => router.push("/cart"))}
          onSave={() => saveOrder(order.id, order.items)}
        />
      ) : null}
      {overlay?.kind === "save-order" && order ? (
        <SavedMealNameSheet
          key="save-order" title="Save as a meal" detail={orderItemNames(order.items)} submitLabel="Save meal" onClose={close}
          onSubmit={(name) => { close(); updateMeals((current) => [...current, createMeal(name, order.items)]); say(`${name} saved`); }}
        />
      ) : null}

    </main>
  );
}
