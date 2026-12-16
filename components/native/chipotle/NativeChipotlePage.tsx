"use client";
import { takePendingItem } from "@/lib/native/pendingItem";
import { brandCoverColor } from "@/lib/native/brandColors";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { clearPendingMenuSearch, peekPendingMenuSearch } from "@/lib/native/pendingMenuSearch";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { useGlobalItemPreview } from "@/components/GlobalItemPreviewContext";
import { useMenuItemCartAdapter } from "@/components/menu-item-card/useMenuItemCartAdapter";
import ExploreCategoryPage from "@/components/native/restaurant/ExploreCategoryPage";
import NativeRestaurantCover from "@/components/native/restaurant/NativeRestaurantCover";
import RestaurantFeaturedPicks from "@/components/native/restaurant/RestaurantFeaturedPicks";
import RestaurantTabs, { type RestaurantTab, type YoursTab } from "@/components/native/restaurant/RestaurantShortcuts";
import RestaurantTopBar from "@/components/native/restaurant/RestaurantTopBar";
import RestaurantYoursPage, { YoursList } from "@/components/native/restaurant/RestaurantYoursPage";
import { useYoursPageOrder } from "@/hooks/useYoursPage";
import MenuItemCard from "@/components/native/restaurant/menu/MenuItemCard";
import { useRestaurantScroll } from "@/components/native/restaurant/useRestaurantScroll";
import { getEntreeBaseSummary } from "@/components/restaurant-view/chipotle/entreeBaseSummary";
import { chipotlePresentationGroupForCompatibleId } from "@/data/restaurants/chipotle-generated-presentation";
import { useFavoriteRestaurants, useOrderHistory, useSavedMeals } from "@/hooks/useHomeCollections";
import { trackAddToCart } from "@/lib/analytics";
import { getCartItemAddToCartAnalytics } from "@/lib/cart/itemAccessors";
import { buildStandardCartItemPayload } from "@/lib/cart/standardItemConfiguration";
import { isStandaloneMenuItem } from "@/lib/menuItemCalculations";
import { createRestaurantMenu, featuredPicks, rowKey, rowTitle, searchRows } from "@/lib/native/restaurantMenu";
import { copyItems, narrowMeals, narrowOrders } from "@/lib/native/savedLibrary";
import { getDefaultMenuItemNutrition, resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import type { ChipotleBuildConfiguration, ChipotleBuilderConfig } from "@/lib/restaurantBuilders/chipotle";
import { fromUniversalChipotleBuildConfiguration } from "@/lib/restaurantBuilders/chipotle/cartAdapter";
import { buildHighProteinBuildConfiguration } from "@/lib/restaurantBuilders/chipotle/highProtein";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";
import type { CoreMacros } from "@/types/nutrition";
import type { RestaurantData } from "@/types/restaurant";
import ChipotleBasePicker, { type BaseCard, type ReadyMadeCard } from "./ChipotleBasePicker";
import NativeOrderBar from "@/components/native/order/NativeOrderBar";
import NativeOrderingBuilder, { type BuilderVariants } from "@/components/native/builder/NativeOrderingBuilder";
import {
  BUILD_ENTREES, buildChipotlePlan, chipotleCartItem, chipotleConfiguration, chipotlePlanContexts, chipotlePlanId, chipotleQuantities,
  isBuildEntree, isReadyMadeGroup, READY_MADE_GROUPS, type BuildEntree, type ChipotleBuildContext, type ReadyMadeGroup,
} from "@/lib/restaurantBuilders/chipotle/orderingPlans";
import type { ChipotleKidsMealId, ChipotleTacoCount } from "@/lib/restaurantBuilders/chipotle";
import { slideBack, slideForward } from "@/lib/native/pageTransition";

const NOUNS: Record<BuildEntree, string> = { bowl: "bowl", burrito: "burrito", quesadilla: "quesadilla", salad: "salad", tacos: "tacos", "kids-meal": "kid's meal" };
const BUILD_TITLES: Record<BuildEntree, string> = {
  bowl: "Bowl", burrito: "Burrito", quesadilla: "Quesadilla", salad: "Salad", tacos: "Tacos", "kids-meal": "Kid's Meal",
};

function formatUpdated(lastUpdated?: string) {
  if (!lastUpdated) return undefined;
  const date = new Date(lastUpdated);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function includesText(entree: BuildEntree, description: string) {
  if (entree === "kids-meal") return "Build your own or a quesadilla, with a side and drink";
  if (!description || description === "No required ingredients") return "Includes nothing extra";
  if (description === "Base varies by selection") return description;
  return `Includes ${description.charAt(0).toLowerCase()}${description.slice(1)}`;
}

const macrosOf = (item: MenuItem): CoreMacros => {
  const n = getDefaultMenuItemNutrition(item);
  return { calories: n.calories ?? 0, protein: n.protein ?? 0, carbs: n.carbs ?? 0, totalFat: n.totalFat ?? 0 };
};

// Chipotle on iOS: pick a base or a ready-made group, then build on one page.
// ?build=<base> opens the builder and ?menu=<group> a ready-made list, so the
// system back gesture returns to the bases.
export default function NativeChipotlePage({ restaurantData }: { restaurantData: RestaurantData }) {
  const { id, name, logo, items, ingredients, menuSizeSelector } = restaurantData;
  const config = restaurantData.builderConfig as ChipotleBuilderConfig | undefined;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const yoursParam = params.get("yours");
  const yours: YoursTab | null = yoursParam === "meals" || yoursParam === "orders" ? yoursParam : null;
  const yoursOrder = useYoursPageOrder();
  const [pageTab, setPageTab] = useState<RestaurantTab>("menu");
  const buildParam = params.get("build");
  const menuParam = params.get("menu");
  const entree = isBuildEntree(buildParam) && config?.entreeOptions?.[buildParam] ? buildParam : null;
  // ?preset=<item> opens a ready-made item in the builder with its
  // ingredients picked; ?edit=<cart item> does the same for a build already
  // in the order, and saves back to it.
  const cart = useCart();
  const { items: cartItems, updateItem } = cart;
  const presetParam = params.get("preset");
  const editParam = params.get("edit");
  const editing = useMemo(
    () => (editParam ? cartItems.find((item) => item.id === editParam && item.selection.type === "build-your-own") : undefined),
    [editParam, cartItems],
  );
  const presetItem = useMemo(() => (presetParam ? items.find((item) => (item.id ?? item.name) === presetParam) : undefined), [presetParam, items]);
  const startFrom = useMemo<ChipotleBuildConfiguration | undefined>(() => {
    if (editing?.selection.type === "build-your-own") return fromUniversalChipotleBuildConfiguration(editing.selection.buildConfiguration);
    if (presetItem) return buildHighProteinBuildConfiguration(presetItem, ingredients);
    return undefined;
  }, [editing, presetItem, ingredients]);
  const presetInfo = editing
    ? (editing.itemId !== `${id}-build` ? { itemId: editing.itemId, name: editing.name, image: editing.image } : undefined)
    : presetItem ? { itemId: presetItem.id ?? presetItem.name, name: presetItem.name, image: presetItem.image } : undefined;
  const group = !entree && isReadyMadeGroup(menuParam) ? menuParam : null;

  const { openPreview } = useGlobalItemPreview();
  const { requestAddItem, updateQuantity, getMatchingItem } = useMenuItemCartAdapter();
  const { requestAddItems } = useCartAddConfirmation();
  const { dismissLastAddedPreview } = cart;
  const { favorites, toggle: toggleFavorite } = useFavoriteRestaurants();
  const savedMeals = useSavedMeals();
  const orderHistory = useOrderHistory();

  const menu = useMemo(
    () => createRestaurantMenu(id, items.filter(isStandaloneMenuItem), menuSizeSelector?.enabled ? menuSizeSelector.defaultValue : undefined),
    [id, items, menuSizeSelector],
  );
  const byId = useMemo(() => new Map(menu.items.map((item) => [item.id ?? item.name, item])), [menu]);
  const picks = useMemo(() => featuredPicks(menu), [menu]);
  const here = useMemo(() => ({ query: "", restaurantId: id, sort: "newest" as const }), [id]);
  const meals = useMemo(() => narrowMeals(savedMeals, here, []), [savedMeals, here]);
  const orders = useMemo(() => narrowOrders(orderHistory, here, []), [orderHistory, here]);

  const bases = useMemo<BaseCard[]>(() => BUILD_ENTREES.flatMap((base) => {
    const option = config?.entreeOptions?.[base];
    if (!option) return [];
    const summary = getEntreeBaseSummary(base, ingredients, config);
    return [{ id: base, label: option.label, image: option.image, startsAt: summary.nutrition, includes: includesText(base, summary.description) }];
  }), [config, ingredients]);
  const groupItems = useMemo(() => Object.fromEntries(READY_MADE_GROUPS.map((key) => [key, menu.items.filter((item) => item.id && chipotlePresentationGroupForCompatibleId(item.id) === key)])) as Record<ReadyMadeGroup, MenuItem[]>, [menu]);
  const readyMade = useMemo<ReadyMadeCard[]>(() => READY_MADE_GROUPS.flatMap((key) => {
    const list = groupItems[key];
    if (!list.length) return [];
    const lowest = list.map(macrosOf).reduce((low, next) => (next.calories < low.calories ? next : low));
    const option = config?.entreeOptions?.[key];
    return [{ id: key, label: option?.label ?? key, image: option?.image ?? list[0].image ?? "", count: list.length, startsAt: lowest }];
  }), [groupItems, config]);


  // Opened from a search result: the menu starts on that search.
  const [searching, setSearching] = useState(() => Boolean(peekPendingMenuSearch(id)));
  const [query, setQuery] = useState(() => peekPendingMenuSearch(id));
  useEffect(() => clearPendingMenuSearch(), []);
  const returnTo = useRef(0);
  const bar = useRef<HTMLDivElement>(null);
  const listTop = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const { compact } = useRestaurantScroll(bar, listTop);

  // Each screen starts at its top.
  const screen = entree ?? group ?? "bases";
  useEffect(() => {
    // Including the way back: leaving a build lands at the top of the page.
    if (!document.documentElement.classList.contains("native-restoring")) window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen]);

  const open = (key: "build" | "menu", value: string) => slideForward(() => router.push(`${pathname}?${key}=${value}`, { scroll: false }));
  const back = () => {
    if (window.history.length > 1) slideBack(() => router.back());
    else router.replace(pathname, { scroll: false });
  };

  // Like every restaurant page: the order bar shows the add (outside a build), so there's no Undo toast.
  const confirmAdded = () => dismissLastAddedPreview();
  const addAll = (label: string, list: CartItem[]) => {
    const added = copyItems(list);
    requestAddItems(added, confirmAdded, label);
  };
  const addBuild = (added: CartItem, done: () => void) => {
    requestAddItems([added], () => {
      confirmAdded();
      done();
    });
  };

  const source = (row: MenuItem) => {
    const item = byId.get(row.id ?? row.name) ?? row;
    const variant = item.variants?.find((v) => v.id === (row.variants?.length === 1 ? row.variants[0].id : row.defaultVariantId)) ?? item.variants?.find((v) => v.id === item.defaultVariantId) ?? item.variants?.[0];
    return { item, variant };
  };
  const inCart = (row: MenuItem) => {
    const { item, variant } = source(row);
    return getMatchingItem({ restaurantId: id, itemId: item.id ?? item.name, variantId: variant?.id });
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
    const added: CartItem = {
      id: crypto.randomUUID(),
      restaurantId: id,
      itemId: item.id ?? item.name,
      ...buildStandardCartItemPayload({ item, selectedVariant: variant, quantity: 1, nutritionPerItem: resolveMenuItemVariantNutrition(item, variant) }),
    };
    requestAddItem(added, confirmAdded);
  };

  // iOS only opens the keyboard when focus lands inside the tap itself.
  const openSearch = () => {
    returnTo.current = window.scrollY;
    flushSync(() => setSearching(true));
    window.scrollTo({ top: 0, behavior: "instant" });
    input.current?.focus({ preventScroll: true });
  };
  const closeSearch = () => {
    flushSync(() => { setSearching(false); setQuery(""); });
    window.scrollTo({ top: returnTo.current, behavior: "instant" });
    searchButton.current?.focus({ preventScroll: true });
  };
  const search = (value: string) => { setQuery(value); window.scrollTo({ top: 0, behavior: "instant" }); };
  const clearSearch = () => { search(""); input.current?.focus({ preventScroll: true }); };
  const text = query.trim();
  const found = useMemo(() => (searching && text ? searchRows(menu, text) : []), [menu, searching, text]);

  const listProps = { inCart, onOpen: openItem, onAdd: addOne, onRemove: (match: CartItem) => updateQuantity(match.id, match.quantity - 1) };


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

  if (entree) {
    return (
      <ChipotleBuild
        key={`${entree}|${presetParam ?? ""}|${editParam ?? ""}|${startFrom ? "ready" : "empty"}`}
        restaurantId={id} entree={entree} ingredients={ingredients} config={config} logo={logo}
        title={presetInfo?.name ?? BUILD_TITLES[entree]} onBack={back}
        initial={startFrom} preset={presetInfo}
        submitLabel={editing ? "Update" : undefined} quantity={editing?.quantity}
        onAdd={editing
          ? (built) => {
              const { id: _id, restaurantId: _restaurant, ...changes } = built;
              updateItem(editing.id, changes);
              back();
            }
          : presetItem ? (built) => requestAddItems([built], () => { confirmAdded(); back(); }) : addBuild}
      />
    );
  }

  if (group) {
    return (
      <>
        <ExploreCategoryPage
          restaurantId={id} restaurantName={name} restaurantLogo={logo} current={group} sizePreference={menuSizeSelector?.enabled ? menuSizeSelector.defaultValue : undefined}
          sections={readyMade.map((card) => ({ id: card.id, label: card.label, items: groupItems[card.id] }))}
          onPick={(next) => router.replace(`${pathname}?menu=${next}`, { scroll: false })} onBack={back}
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
        name={name} logo={logo} compact={compact} pinned={false} favorite={favorites.includes(id)} searching={searching} query={query}
        onFavorite={() => toggleFavorite(id)} onSearch={openSearch} onQuery={search} onClear={clearSearch} onCancel={closeSearch}
      />
      <main className="native-nav-page min-h-[var(--app-viewport-height)] bg-surface-well pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] text-slate-900 dark:bg-app-background dark:text-slate-50">
        {searching ? (
          <section aria-label={`Search ${name}`} className="px-[18px] pt-[calc(var(--safe-area-top)+52px)]" onTouchMove={() => input.current?.blur()}>
            {text ? (
              <>
                <p role="status" className="flex min-h-11 items-center px-0.5 text-[15px] text-slate-600 dark:text-slate-300"><span><b className="font-bold text-slate-900 dark:text-slate-50">{found.length}</b> {found.length === 1 ? "item" : "items"} for “{text}”</span></p>
                {found.length ? <ItemList rows={found} highlight={text} {...listProps} /> : (
                  <div className="px-6 pt-8 text-center">
                    <h3 className="text-xl font-bold [overflow-wrap:anywhere]">No items match “{text}”</h3>
                    <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300">Try another word, or build your own.</p>
                  </div>
                )}
              </>
            ) : <p className="px-0.5 pt-3 text-[15px] text-slate-600 dark:text-slate-300">Search sides, drinks and the High Protein Menu.</p>}
          </section>
        ) : (
          <>
            <NativeRestaurantCover name={name} logo={logo} color={brandCoverColor(id, restaurantData.coverColor)} updatedLabel={formatUpdated(restaurantData.lastUpdated)} />
            <RestaurantTabs meals={meals} orders={orders} value={pageTab} onChange={setPageTab} />
            {pageTab === "menu" ? (
              <div className="flex flex-col gap-3.5 pb-4 pt-3.5">
                <RestaurantFeaturedPicks picks={picks} onOpen={openItem} inCart={inCart} onAdd={addOne} onRemove={(match) => updateQuantity(match.id, match.quantity - 1)} />
                <div ref={listTop} aria-hidden="true" className="-mt-3.5" />
                <ChipotleBasePicker bases={bases} readyMade={readyMade} onBuild={(base) => open("build", base)} onMenu={(key) => open("menu", key)} />
              </div>
            ) : (
              <YoursList name={name} meals={meals} orders={orders} tab={pageTab} inOrder={yoursOrder.inOrder} onAddOne={yoursOrder.addOne} onRemoveOne={yoursOrder.removeOne} onAddAll={addAll} className="min-h-[60vh] pb-40 pt-3.5" />
            )}
          </>
        )}
      </main>
      {/* The order so far, on the page and the menus; a build has its own card instead. */}
      {searching ? null : <NativeOrderBar restaurantId={id} />}
    </>
  );
}

function ItemList({ rows, highlight, inCart, onOpen, onAdd, onRemove }: {
  rows: MenuItem[];
  highlight?: string;
  inCart: (row: MenuItem) => CartItem | undefined | null;
  onOpen: (row: MenuItem) => void;
  onAdd: (row: MenuItem, title: string) => void;
  onRemove: (match: CartItem) => void;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row) => {
        const title = rowTitle(row, false);
        const match = inCart(row);
        return (
          <li key={rowKey(row)} className="min-w-0">
            <MenuItemCard
              item={row} title={title} mode="standard" layout="list" query={highlight} quantity={match?.quantity ?? 0}
              onOpen={() => onOpen(row)} onAdd={() => onAdd(row, title)} onRemove={() => { if (match) onRemove(match); }}
            />
          </li>
        );
      })}
    </ul>
  );
}

// A Chipotle base on the shared builder: one ordering plan per taco count or
// kid's meal type, switched by the cards at the top; picks carry across.
function ChipotleBuild({ restaurantId, entree, ingredients, config, logo, title, onBack, onAdd, initial, preset, submitLabel, quantity }: {
  restaurantId: string;
  entree: BuildEntree;
  ingredients: RestaurantData["ingredients"];
  config?: ChipotleBuilderConfig;
  logo: string;
  title: string;
  onBack: () => void;
  onAdd: (item: CartItem, added: () => void) => void;
  initial?: ChipotleBuildConfiguration;
  preset?: { itemId: string; name: string; image?: string };
  submitLabel?: string;
  quantity?: number;
}) {
  const plans = useMemo(() => new Map(chipotlePlanContexts(entree).map((context) => {
    const built = buildChipotlePlan(context, ingredients ?? [], config);
    return [built.plan.id, built] as const;
  })), [entree, ingredients, config]);
  const [count, setCount] = useState<ChipotleTacoCount>(initial?.selectedTacoCount ?? 3);
  const [kidsMeal, setKidsMeal] = useState<ChipotleKidsMealId>(initial?.selectedKidsMeal ?? "build-your-own");
  const context: ChipotleBuildContext = { entree, kidsMeal, count };
  const current = plans.get(chipotlePlanId(context))!;
  const [initialQuantities] = useState(() => (initial ? chipotleQuantities(current, initial) : undefined));
  const item = useMemo(() => ({ id: current.plan.id, name: title, image: "", nutrition: current.plan.baseNutrition, orderingPlan: current.plan }) as MenuItem, [current, title]);
  const tacoImage = config?.entreeOptions?.tacos?.image;
  const variants: BuilderVariants | undefined = entree === "tacos"
    ? {
        navLabel: "Tacos", title: "How many tacos?", hint: "Fillings split across them", selected: String(count), nestGroupId: "shell",
        options: [1, 3].map((value) => ({ id: String(value), label: `${value} ${value === 1 ? "taco" : "tacos"}`, image: tacoImage, repeat: value })),
        onSelect: (value) => setCount(Number(value) as ChipotleTacoCount),
      }
    : entree === "kids-meal"
      ? {
          navLabel: "Meal", title: "Kid's meal", hint: "Comes with a side and drink", selected: kidsMeal, nestGroupId: kidsMeal === "quesadilla" ? "included" : "shell",
          options: (config?.chipotle?.kidsMealOptions ?? []).map((option) => ({ id: option.id, label: option.label, image: option.image })),
          onSelect: (value) => setKidsMeal(value as ChipotleKidsMealId),
        }
      : undefined;
  return (
    <NativeOrderingBuilder
      restaurantId={restaurantId} item={item} logo={logo} title={title} onBack={onBack} onAdd={onAdd}
      islandTitle={entree === "tacos" ? `${count} ${count === 1 ? "taco" : "tacos"}` : `Your ${NOUNS[entree]}`}
      variants={variants} initialQuantities={initialQuantities}
      adaptQuantities={(quantities, fromPlanId) => {
        const from = plans.get(fromPlanId);
        return from ? chipotleQuantities(current, chipotleConfiguration(from, quantities)) : {};
      }}
      buildCartItem={(quantities, amount) => chipotleCartItem({ chipotlePlan: current, quantities, quantity: amount, config, preset })}
      submitLabel={submitLabel} initialQuantity={quantity}
    />
  );
}
