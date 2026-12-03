"use client";
import Image from "next/image";
import { Layers3 } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { NavigationPromisesContext, PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import EmptyStateCard from "@/components/EmptyStateCard";
import NativeBottomNav from "@/components/NativeBottomNav";
import QuantityStepper from "@/components/QuantityStepper";
import OrderBagIcon from "@/components/icons/OrderBagIcon";
import ProteinScorePill from "@/components/menu-item-card/ProteinScorePill";
import StatusLabelBadge from "@/components/menu-item-card/StatusLabelBadge";
import ComparativeLabelBadge from "@/components/menu-item-card/ComparativeLabelBadge";
import NativeCartItemCard from "@/components/native/cart/NativeCartItemCard";
import NativeCartRestaurantGroup from "@/components/native/cart/NativeCartRestaurantGroup";
import NativeCartTotalsCard from "@/components/native/cart/NativeCartTotalsCard";
import NativeMealBreakdownCard from "@/components/native/cart/NativeMealBreakdownCard";
import NativeNutritionFactsCard from "@/components/native/cart/NativeNutritionFactsCard";
import NativeOrderSummary from "@/components/native/cart/NativeOrderSummary";
import ContinueBrowsingCarousel from "@/components/native/home/ContinueBrowsingCarousel";
import CurrentOrderCard from "@/components/native/home/CurrentOrderCard";
import HomeAppBar from "@/components/native/home/HomeAppBar";
import HomeSectionTitle from "@/components/native/home/HomeSectionTitle";
import QuickPicksGrid from "@/components/native/home/QuickPicksGrid";
import RecentlyViewedCarousel from "@/components/native/home/RecentlyViewedCarousel";
import NativeComboPicker from "@/components/native/item/NativeComboPicker";
import NativeCustomizeGroupList, { type CustomizeHandlers } from "@/components/native/item/NativeCustomizeGroup";
import NativeItemHero from "@/components/native/item/NativeItemHero";
import NativeMacroQuad from "@/components/native/item/NativeMacroQuad";
import NativeMealDetails from "@/components/native/item/NativeMealDetails";
import NativeMealTypePicker from "@/components/native/item/NativeMealTypePicker";
import NativeOrderIsland from "@/components/native/item/NativeOrderIsland";
import NativeSectionCard, { CheckBadge, Radio } from "@/components/native/item/NativeSectionCard";
import NativeStepper from "@/components/native/item/NativeStepper";
import NativeVariantRail from "@/components/native/item/NativeVariantRail";
import { toMacros, type CustomizeGroup } from "@/components/native/item/nativeItemModel";
import NativeActiveFilterChips from "@/components/native/restaurant/NativeActiveFilterChips";
import NativeCategoryBrowser from "@/components/native/restaurant/NativeCategoryBrowser";
import NativeCategoryItemCard from "@/components/native/restaurant/NativeCategoryItemCard";
import NativeFullMenuHeader from "@/components/native/restaurant/NativeFullMenuHeader";
import NativeRestaurantLayoutToggle from "@/components/native/restaurant/NativeLayoutToggle";
import NativeMacroRow from "@/components/native/restaurant/NativeMacroRow";
import NativeMenuControlsRow from "@/components/native/restaurant/NativeMenuControlsRow";
import NativeMenuItemRow from "@/components/native/restaurant/NativeMenuItemRow";
import NativeMenuItemTile from "@/components/native/restaurant/NativeMenuItemTile";
import NativeProteinScorePill from "@/components/native/restaurant/NativeProteinScorePill";
import NativeRestaurantCover from "@/components/native/restaurant/NativeRestaurantCover";
import NativeRestaurantTopBar from "@/components/native/restaurant/NativeRestaurantTopBar";
import NativeSortDirectionButton from "@/components/native/restaurant/NativeSortDirectionButton";
import NativeTopPicks from "@/components/native/restaurant/NativeTopPicks";
import NativeRecentRestaurantCard from "@/components/native/restaurants/NativeRecentRestaurantCard";
import NativeRecentRestaurants from "@/components/native/restaurants/NativeRecentRestaurants";
import NativeRestaurantCard from "@/components/native/restaurants/NativeRestaurantCard";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import NativeSearchLayoutToggle from "@/components/native/search/NativeLayoutToggle";
import NativeSearchCard from "@/components/native/search/NativeMenuItemCard";
import NativeSearchQuickPicks from "@/components/native/search/NativeQuickPicks";
import NativeRecentList from "@/components/native/search/NativeRecentList";
import NativeRestaurantRow from "@/components/native/search/NativeRestaurantRow";
import NativeScopeControl from "@/components/native/search/NativeScopeControl";
import NativeSearchEmpty from "@/components/native/search/NativeSearchEmpty";
import AppButton, { appButtonClassName, type AppButtonSize, type AppButtonVariant } from "@/components/ui/AppButton";
import AppIconButton, { type AppIconButtonVariant } from "@/components/ui/AppIconButton";
import CornerLabelBadge from "@/components/ui/CornerLabelBadge";
import FilterChip from "@/components/ui/FilterChip";
import MacroBadge from "@/components/ui/MacroBadge";
import RestaurantLogoBadge from "@/components/ui/RestaurantLogoBadge";
import SegmentedControl from "@/components/ui/SegmentedControl";
import { buildCartNutritionTotals } from "@/lib/cart/nutrition";
import { useBrowsingHistory } from "@/lib/history/useBrowsingHistory";
import type { FullMenuDirection, FullMenuLayout, FullMenuMetric } from "@/lib/native/fullMenu";
import { getDefaultMenuItemNutrition, resolveMenuItemVariantNutrition, type ProteinScoreTier } from "@/lib/nutrition";
import type { SearchScope } from "@/components/global-search/ScopeSwitcher";
import type { ContentSearchResult } from "@/lib/search/searchAllContent";
import { useCart } from "@/stores/cartStore";
import type { MenuItem } from "@/types/menu";
import type { SearchResult } from "@/types/search";
import type { Fixtures } from "./fixtures";
import { CARD, Crop, PAGE, Phone, Section, Spec, useAct } from "./ui";

const R = "components/native/restaurant/";
const H = "components/native/home/";
const I = "components/native/item/";
const O = "components/native/cart/";
const S = "components/native/search/";
const L = "components/native/restaurants/";
const U = "components/ui/";

function Local<T>({ initial, children }: { initial: T; children: (value: T, set: (next: T) => void) => ReactNode }) {
  const [value, set] = useState(initial);
  return <>{children(value, set)}</>;
}
const List = ({ children, grid }: { children: ReactNode; grid?: boolean }) => <ul className={grid ? "grid grid-cols-2 gap-[10px]" : "flex flex-col gap-[10px]"}>{children}</ul>;

type P = { fx: Fixtures };
const menuResult = (fx: Fixtures, item: MenuItem): ContentSearchResult => ({ kind: "menu-item", item, restaurant: fx.restaurants.find((r) => r.id === "chickfila")! });
const summary = (fx: Fixtures, id = "chickfila") => { const r = fx.restaurants.find((x) => x.id === id)!; return { id: r.id, name: r.name, logo: r.logo, itemCount: (r.id === "mcdonalds" ? fx.mcd : fx.cfa).menuItemCount ?? 0 }; };
const itemNutrition = (item: MenuItem) => getDefaultMenuItemNutrition(item);

function useSampleCustomize(fx: Fixtures) {
  const [counts, setCounts] = useState<Record<string, number>>({ a: 1, b: 0, c: 3 });
  const [radio, setRadio] = useState("r1");
  const ing = fx.cfa.ingredients ?? [];
  const icon = (index: number) => ing[index]?.image;
  const groups: CustomizeGroup[] = [
    { id: "g1", title: "Toppings (steppers)", changed: true, rows: [
      { key: "a", name: "Default amount", image: icon(0), macros: { calories: 60, protein: 4, carbs: 1, totalFat: 5 }, control: { kind: "stepper", count: counts.a, max: 3 }, target: { type: "ingredient", id: "a", idsInTab: [] } },
      { key: "b", name: "At minimum", image: icon(1), macros: { calories: 0, protein: 0, carbs: 0, totalFat: 0 }, control: { kind: "stepper", count: counts.b, max: 3 }, target: { type: "ingredient", id: "b", idsInTab: [] } },
      { key: "c", name: "At maximum, with a longer ingredient name", image: icon(2), macros: { calories: 420, protein: 12, carbs: 30, totalFat: 24 }, plus: true, control: { kind: "stepper", count: counts.c, max: 3 }, target: { type: "ingredient", id: "c", idsInTab: [] } },
    ] },
    { id: "g2", title: "Bun (pick one)", changed: false, rows: ["r1", "r2", "r3"].map((id, i) => (
      { key: id, name: ["Selected option", "Other option", "No photo"][i], image: i === 2 ? undefined : icon(3 + i), macros: { calories: 160 - i * 40, protein: 5, carbs: 27 - i * 6, totalFat: 3 }, control: { kind: "radio" as const, selected: radio === id }, target: { type: "ingredient" as const, id, idsInTab: ["r1", "r2", "r3"] } })) },
  ];
  const step = (id: string, by: number) => setCounts((c) => ({ ...c, [id]: Math.min(3, Math.max(0, (c[id] ?? 0) + by)) }));
  const handlers: CustomizeHandlers = { incrementIngredient: (id) => step(id, 1), decrementIngredient: (id) => step(id, -1), setIngredientCount: () => {}, selectSingleIngredient: (id) => setRadio(id), incrementSauce: () => {}, decrementSauce: () => {}, selectAddon: () => {} };
  return { groups, handlers };
}

function CartCard({ state, index = 0 }: { state?: "open" | "loading"; index?: number }) {
  const { items, updateQuantity } = useCart();
  const act = useAct();
  const [open, setOpen] = useState(Boolean(state));
  const item = items[Math.min(index, items.length - 1)];
  if (!item) return <p className="text-sm text-slate-500">The sample order is empty.</p>;
  return <ul><NativeCartItemCard cartItem={item} open={open} onOpenChange={setOpen} isEditLoading={state === "loading"} onEdit={() => act("Would open the item editor")} onDelete={() => updateQuantity(item.id, 0)} onIncrement={() => updateQuantity(item.id, item.quantity + 1)} onDecrement={() => updateQuantity(item.id, item.quantity - 1)} /></ul>;
}

function HomeCards({ fx, which }: P & { which: "order" | "continue" | "recent" }) {
  const history = useBrowsingHistory();
  return <div className="-mt-[26px]">{which === "order" ? <CurrentOrderCard restaurants={fx.restaurants} /> : which === "continue" ? <ContinueBrowsingCarousel history={history} restaurants={fx.restaurants} index={fx.index} /> : <RecentlyViewedCarousel entries={history.entries} index={fx.index} />}</div>;
}

const noop = () => {};
const FOUR_MIN_AGO = Date.now() - 240_000;
function MealDetails({ fx, editing, of = "sandwich" }: P & { editing?: boolean; of?: "sandwich" | "grilled" }) {
  const act = useAct();
  const item = fx.item(of);
  const n = resolveMenuItemVariantNutrition(item, item.variants?.[0]);
  const m = toMacros(n);
  return <NativeMealDetails nutrition={n} baseline={editing ? { ...m, calories: m.calories - 40, protein: m.protein - 6 } : m} quantity={editing ? 2 : 1} isEditing={Boolean(editing)}
    main={{ key: "main", name: item.name, image: item.image, macros: m }} mealRows={[]}
    adjustments={editing ? { added: [{ key: "x", name: "Extra cheese", image: fx.cfa.ingredients?.[0]?.image, macros: { calories: 60, protein: 4, carbs: 1, totalFat: 5 } }], removed: [{ key: "y", name: "Pickles", macros: { calories: -5, protein: 0, carbs: -1, totalFat: 0 } }], sauces: [] } : { added: [], removed: [], sauces: [] }}
    onOpenFacts={() => act("Would open the Nutrition Facts sheet (see Dialogs)")} onRemove={editing ? () => act("Would remove the item") : undefined} />;
}

function OrderSummaryPart({ part }: { part: "breakdown" | "facts" | "summary" }) {
  const { items, totals } = useCart();
  const act = useAct();
  const nutrition = useMemo(() => buildCartNutritionTotals(items), [items]);
  if (part === "breakdown") return <NativeMealBreakdownCard items={items} totals={totals} onPreviewItem={() => act("Would open the item preview")} />;
  if (part === "facts") return <NativeNutritionFactsCard totals={nutrition} />;
  return <NativeOrderSummary items={items} totals={totals} nutritionTotals={nutrition} onPreviewItem={noop} />;
}
const Totals = ({ empty }: { empty?: boolean }) => { const { totals } = useCart(); const act = useAct(); return <NativeCartTotalsCard totals={totals} empty={Boolean(empty)} onExport={() => act("Would open Share Meal (see Dialogs)")} />; };

// ───────────────────────── Cards
export function Cards({ fx }: P) {
  const act = useAct();
  const open = () => act("Would open item details (see Dialogs)");
  const add = () => act("Would add to the order");
  const picks = [{ key: "a", title: "Protein Score", description: "Most protein per 100 calories", items: [fx.item("grilled"), fx.item("nuggets"), fx.item("sandwich")] }];
  const entree = fx.index.find((e) => e.restaurant.id === "chipotle");
  const builder = entree?.entreeBuilders[0];
  const nuggets = fx.item("nuggets");
  const sides = [fx.item("fries"), fx.item("hash")];
  return <Section id="cards" title="Cards" lede="Every card that shows an item, a restaurant or the order. Tap them: swipes, selections and carousels work. Widths match a 390pt iPhone.">
    <Spec name="NativeMenuItemRow" state="rank 1, Elite" where="Full menu, list" file={`${R}NativeMenuItemRow.tsx`} w={CARD} measure="li"><List><NativeMenuItemRow item={fx.item("grilled")} rank={1} onOpen={open} onAdd={add} /></List></Spec>
    <Spec name="NativeMenuItemRow" state="long name, rank 128" where="Full menu, list" w={CARD} measure="li"><List><NativeMenuItemRow item={fx.item("longName")} rank={128} onOpen={open} onAdd={add} /></List></Spec>
    <Spec name="NativeMenuItemRow" state="missing nutrition and photo" where="Full menu, list" w={CARD} measure="li"><List><NativeMenuItemRow item={fx.noData} rank={12} onOpen={open} onAdd={add} /></List></Spec>
    <Spec name="NativeMenuItemTile" state="normal and long name" where="Full menu, grid" file={`${R}NativeMenuItemTile.tsx`} w={CARD} measure="li"><List grid><NativeMenuItemTile item={fx.item("sandwich")} rank={3} onOpen={open} onAdd={add} /><NativeMenuItemTile item={fx.item("longName")} rank={128} onOpen={open} onAdd={add} /></List></Spec>
    <Spec name="NativeMenuItemTile" state="missing data" where="Full menu, grid" w={172} measure="li"><List><NativeMenuItemTile item={fx.noData} rank={12} onOpen={open} onAdd={add} /></List></Spec>
    <Spec name="NativeCategoryItemCard" state="normal and missing data" where="Restaurant page, Categories" file={`${R}NativeCategoryItemCard.tsx`} w={CARD} measure="[role=listitem]"><div className="flex gap-[10px]"><NativeCategoryItemCard restaurantId="chickfila" item={fx.item("sandwich")} /><NativeCategoryItemCard restaurantId="chickfila" item={fx.noData} /></div></Spec>
    <Spec name="NativeMenuItemCard" state="grid" where="Search results" file={`${S}NativeMenuItemCard.tsx`} w={CARD} measure="button"><div className="grid grid-cols-2 gap-2.5"><NativeSearchCard result={menuResult(fx, fx.item("sandwich"))} layout="grid" onSelect={open} /><NativeSearchCard result={menuResult(fx, fx.noData)} layout="grid" onSelect={open} /></div></Spec>
    <Spec name="NativeMenuItemCard" state="list" where="Search results" w={CARD} measure="button"><div className="grid gap-2.5"><NativeSearchCard result={menuResult(fx, fx.item("sandwich"))} layout="list" onSelect={open} /><NativeSearchCard result={menuResult(fx, fx.noData)} layout="list" onSelect={open} /></div></Spec>
    {entree && builder ? <Spec name="NativeMenuItemCard" state="build-your-own result" where="Search results" w={CARD} measure="button"><div className="grid grid-cols-2 gap-2.5"><NativeSearchCard result={{ kind: "builder-entree", entreeId: builder.entreeId, entreeOption: builder.option, restaurant: entree.restaurant }} layout="grid" onSelect={open} /></div></Spec> : null}
    <Spec name="RecentlyViewedCarousel" where="Home" file={`${H}RecentlyViewedCarousel.tsx`} w={CARD} measure=".native-home-card"><HomeCards fx={fx} which="recent" /></Spec>
    <Spec name="ContinueBrowsingCarousel" where="Home" file={`${H}ContinueBrowsingCarousel.tsx`} w={CARD} measure=".native-home-card"><HomeCards fx={fx} which="continue" /></Spec>
    <Spec name="CurrentOrderCard" state="follows the sample order" where="Home. Change the sample order in the top bar" file={`${H}CurrentOrderCard.tsx`} w={CARD} measure=".native-home-card"><HomeCards fx={fx} which="order" /></Spec>
    <Spec name="NativeTopPicks" where="Restaurant page" file={`${R}NativeTopPicks.tsx`} w={PAGE} flush measure="[role=listitem]"><NativeTopPicks restaurantId="chickfila" picks={[...picks, { ...picks[0], key: "b", title: "Highest Protein" }]} onSeeAll={() => act("Would open the ranked menu")} /><div className="h-4" /></Spec>
    <Spec name="NativeRestaurantCard" where="Restaurants" file={`${L}NativeRestaurantCard.tsx`} w={CARD} measure="a"><div className="flex flex-col gap-[10px]"><NativeRestaurantCard restaurant={summary(fx)} /><NativeRestaurantCard restaurant={{ ...summary(fx, "mcdonalds"), name: "A restaurant with a much longer name" }} /></div></Spec>
    <Spec name="NativeRecentRestaurantCard" state="with and without time" where="Restaurants" file={`${L}NativeRecentRestaurantCard.tsx`} w={280} measure="a"><div className="flex flex-col gap-[10px]"><NativeRecentRestaurantCard restaurant={{ ...summary(fx), viewedAt: FOUR_MIN_AGO }} /><NativeRecentRestaurantCard restaurant={{ ...summary(fx, "mcdonalds"), viewedAt: null }} /></div></Spec>
    <Spec name="NativeRestaurantRow" state="with and without count" where="Search results" file={`${S}NativeRestaurantRow.tsx`} w={CARD} measure="button"><ul><NativeRestaurantRow restaurant={fx.restaurants[0]} count={116} onSelect={open} /><NativeRestaurantRow restaurant={fx.restaurants.find((r) => r.id === "mcdonalds")!} onSelect={open} /></ul></Spec>
    <Spec name="QuickPicksGrid" where="Home" file={`${H}QuickPicksGrid.tsx`} w={CARD} measure="a span"><div className="-mt-[26px]"><QuickPicksGrid restaurants={fx.restaurants} /></div></Spec>
    <Spec name="NativeQuickPicks" where="Search" file={`${S}NativeQuickPicks.tsx`} w={PAGE} flush measure="button span"><NativeSearchQuickPicks restaurants={fx.restaurants.filter((r) => !r.isComingSoon)} onSelect={open} onBrowse={open} /><div className="h-5" /></Spec>
    <Spec name="NativeCartItemCard" state="resting" where="Order. Tap or swipe to reveal actions" file={`${O}NativeCartItemCard.tsx`} w={CARD} measure=".touch-pan-y"><CartCard /></Spec>
    <Spec name="NativeCartItemCard" state="actions revealed" where="Order" w={CARD}><CartCard state="open" index={1} /></Spec>
    <Spec name="NativeCartItemCard" state="edit loading" where="Order" w={CARD}><CartCard state="loading" index={2} /></Spec>
    <Spec name="NativeCartTotalsCard" state="filled" where="Order" file={`${O}NativeCartTotalsCard.tsx`} w={PAGE} flush measure="div > div"><Totals /><div className="h-5" /></Spec>
    <Spec name="NativeCartTotalsCard" state="empty" where="Order" w={PAGE} flush><Totals empty /><div className="h-5" /></Spec>
    <Spec name="NativeMealBreakdownCard" where="Order" file={`${O}NativeMealBreakdownCard.tsx`} w={334} measure={true}><OrderSummaryPart part="breakdown" /></Spec>
    <Spec name="NativeVariantRail" where="Item details, Options" file={`${I}NativeVariantRail.tsx`} w={PAGE} flush white measure="button"><Local initial={nuggets.variants?.[0]?.id}>{(v, set) => <NativeVariantRail item={nuggets} variants={nuggets.variants ?? []} selectedId={v} onSelect={set} />}</Local></Spec>
    <Spec name="NativeComboPicker" where="Item details, Side & Drink" file={`${I}NativeComboPicker.tsx`} w={PAGE} flush white measure="[role=radio].relative"><div className="py-4"><Local initial={{ id: sides[0].id as string, v: sides[0].variants?.[1]?.id }}>{(v, set) => <NativeComboPicker sides={sides} drinks={[]} bundles={[]} sideProps={{ selectedId: v.id, selectedVariantId: v.v, onSelect: (id) => set({ id, v: sides.find((s) => s.id === id)?.variants?.[0]?.id }), onSelectVariant: (x) => set({ ...v, v: x }) }} drinkProps={{ onSelect: noop, onSelectVariant: noop }} onSelectBundle={noop} />}</Local></div></Spec>
    <Spec name="NativeMealTypePicker" where="Item details, Make it a Meal?" file={`${I}NativeMealTypePicker.tsx`} w={PAGE} flush white measure="button"><div className="py-4"><Local<"just-item" | "combo-meal"> initial="combo-meal">{(v, set) => <NativeMealTypePicker comboType={v} onChange={set} itemImage={fx.item("sandwich").image} sideImage={sides[0].image} drinkImage={fx.cfa.items.find((i) => i.categories?.some((c) => /drink|beverage/i.test(c)))?.image} />}</Local></div></Spec>
    <Spec name="EmptyStateCard" state="empty order" where="Order" file="components/EmptyStateCard.tsx" w={CARD} measure={true}><EmptyStateCard title="Your meal is empty." description="Your totals fill in as you add items. Add one to start meal finalization." action={<a href="/restaurants" className={appButtonClassName({ variant: "primary", size: "lg" })}>Browse Restaurants</a>} /></Spec>
    <Spec name="NativeSearchEmpty" where="Search, no results" file={`${S}NativeSearchEmpty.tsx`} w={PAGE} flush><NativeSearchEmpty query="zzz" scope="restaurants" onBrowse={open} onScopeChange={noop} /><div className="h-8" /></Spec>
  </Section>;
}

// ───────────────────────── Buttons
export function Buttons({ fx }: P) {
  const act = useAct();
  const { items } = useCart();
  const m = toMacros(itemNutrition(fx.item("sandwich")));
  const variants: AppButtonVariant[] = ["primary", "secondary", "ghost", "pill"];
  const sizes: AppButtonSize[] = ["sm", "md", "lg"];
  const icons: AppIconButtonVariant[] = ["default", "ghost", "nav", "navSlate", "muted"];
  const island = (disabled: boolean) => <div className="relative h-[150px]"><NativeOrderIsland perItem={m} quantity={1} onQuantityChange={noop} label="Add to Order" disabled={disabled} onSubmit={() => act("Would add to the order")} /></div>;
  return <Section id="buttons" title="Buttons" lede="Primary actions are cropped from the live components so they can be compared. Measurements are read from the page, and contrast below 4.5 is in red.">
    {items.length ? <Spec name="Review order" where="Home, Current Order" file={`${H}CurrentOrderCard.tsx`} measure="a[href='/cart']" text><Crop sel="a[href='/cart']"><HomeCards fx={fx} which="order" /></Crop></Spec> : null}
    {items.length ? <Spec name="Add items" where="Home, Current Order" file={`${H}CurrentOrderCard.tsx`} measure="[data-crop] a[href^='/restaurant']:not([aria-label])" text><Crop sel=".native-home-card a[href^='/restaurant']"><HomeCards fx={fx} which="order" /></Crop></Spec> : null}
    <Spec name="Share Meal" where="Order" file={`${O}NativeCartTotalsCard.tsx`} measure="button" text><Crop sel="button" w={PAGE}><Totals /></Crop></Spec>
    <Spec name="Add to Order" where="Item details" file={`${I}NativeOrderIsland.tsx`} measure="button.flex-1" text><Crop sel="button.flex-1" w={PAGE}>{island(false)}</Crop></Spec>
    <Spec name="Add to Order" state="disabled" where="Item details" measure="button.flex-1" text><Crop sel="button.flex-1" w={PAGE}>{island(true)}</Crop></Spec>
    <Spec name="Browse restaurants" where="Search, no results" file={`${S}NativeSearchEmpty.tsx`} measure="button.bg-slate-900" text><Crop sel="button.bg-slate-900" w={PAGE}><NativeSearchEmpty query="zzz" scope="restaurants" onBrowse={noop} onScopeChange={noop} /></Crop></Spec>
    <Spec name="Browse Restaurants" where="Order, empty" file={`${U}AppButton.tsx`} measure="a" text><a href="/restaurants" className={appButtonClassName({ variant: "primary", size: "lg" })}>Browse Restaurants</a></Spec>
    <Spec name="Browse" where="Home, Continue Browsing" file={`${H}ContinueBrowsingCarousel.tsx`} measure="a[aria-label^=Browse]" text><Crop sel="a[aria-label^=Browse]"><HomeCards fx={fx} which="continue" /></Crop></Spec>
    <Spec name="Remove from order" where="Item details, editing" file={`${I}NativeMealDetails.tsx`} measure="button.h-12" text><Crop sel="button.h-12" w={PAGE}><MealDetails fx={fx} editing /></Crop></Spec>
    <Spec name="Nutrition Facts row" where="Item details" file={`${I}NativeMealDetails.tsx`} measure="button.justify-between"><Crop sel="button.justify-between" w={PAGE}><MealDetails fx={fx} /></Crop></Spec>
    <Spec name="All items card" where="Restaurant page, Categories" file={`${R}NativeCategoryBrowser.tsx`} measure="button[role=listitem]"><Crop sel="button[role=listitem]" w={900}><NativeCategoryBrowser restaurantId="chickfila" categories={[{ id: "a", label: "Entrees", count: 21, items: [fx.item("sandwich")] }]} onSeeAll={noop} /></Crop></Spec>
    <Spec name="Add (+), list row" where="Full menu, list" file={`${R}NativeMenuItemRow.tsx`} measure="button[aria-label^=Add] span"><Crop sel="button[aria-label^=Add]"><List><NativeMenuItemRow item={fx.item("sandwich")} rank={1} onOpen={noop} onAdd={noop} /></List></Crop></Spec>
    <Spec name="Add (+), tile" where="Full menu grid, Categories" file={`${R}NativeMenuItemTile.tsx`} measure="button[aria-label^=Add] span"><Crop sel="button[aria-label^=Add]" w={172}><List><NativeMenuItemTile item={fx.item("sandwich")} rank={1} onOpen={noop} onAdd={noop} /></List></Crop></Spec>
    <Spec name="Sort direction" state="high and low" where="Full menu" file={`${R}NativeSortDirectionButton.tsx`} white measure="button"><div className="flex"><Local<FullMenuDirection> initial="high">{(v, set) => <NativeSortDirectionButton direction={v} onToggle={() => set(v === "high" ? "low" : "high")} />}</Local><NativeSortDirectionButton direction="low" onToggle={noop} /></div></Spec>
    <Spec name="AppButton" state="all variants, sizes and disabled" where="Filters, dialogs, empty order, Chipotle" file={`${U}AppButton.tsx`} white>
      <div className="grid gap-3">{variants.map((v) => <div key={v} className="flex flex-wrap items-center gap-2.5">{sizes.map((s) => <AppButton key={s} variant={v} size={s}>{v} {s}</AppButton>)}<AppButton variant={v} disabled>disabled</AppButton></div>)}</div>
    </Spec>
    <Spec name="AppIconButton" state="all variants, sizes, active, disabled" where="Dialogs, Chipotle" file={`${U}AppIconButton.tsx`} white>
      <div className="grid gap-2.5">{icons.map((v) => <div key={v} className="flex items-center gap-2.5"><span className="w-16 text-xs text-slate-500">{v}</span>{(["sm", "nav", "md"] as const).map((s) => <AppIconButton key={s} variant={v} size={s} aria-label={`${v} ${s}`}><Layers3 size={16} /></AppIconButton>)}<AppIconButton variant={v} active aria-label={`${v} active`}><Layers3 size={16} /></AppIconButton><AppIconButton variant={v} disabled aria-label={`${v} disabled`}><Layers3 size={16} /></AppIconButton></div>)}</div>
    </Spec>
  </Section>;
}

// ───────────────────────── Macros
export function Macros({ fx }: P) {
  const { items } = useCart();
  const item = fx.item("sandwich");
  const n = itemNutrition(item);
  const m = toMacros(n);
  const { groups, handlers } = useSampleCustomize(fx);
  return <Section id="macros" title="Macro displays" lede="The same four numbers, cropped from each live component. Order-driven ones follow the sample order in the top bar.">
    <Spec name="NativeMacroRow" state="standard" where="Full menu list" file={`${R}NativeMacroRow.tsx`} white><NativeMacroRow nutrition={n} variant="standard" /></Spec>
    <Spec name="NativeMacroRow" state="dense" where="Top picks" white><NativeMacroRow nutrition={n} variant="dense" /></Spec>
    <Spec name="NativeMacroRow" state="grid" where="Tile, category card" w={130} white><NativeMacroRow nutrition={n} variant="grid" /></Spec>
    <Spec name="NativeMacroRow" state="missing values" where="Any" white><NativeMacroRow nutrition={fx.noData.nutrition} variant="standard" /></Spec>
    <Spec name="NativeMacroQuad" state="12.5px and 12px" where="Size and combo choices" file={`${I}NativeMacroQuad.tsx`} w={196} white><div className="grid gap-4"><NativeMacroQuad macros={m} /><NativeMacroQuad macros={m} valueClassName="text-xs" /></div></Spec>
    <Spec name="Item hero macros" where="Item details" file={`${I}NativeItemHero.tsx`} white><Crop sel="[aria-label='Nutrition per item']" w={PAGE}><NativeItemHero image={item.image} title={item.name} restaurantName="Chick-fil-A" editing={false} macros={m} /></Crop></Spec>
    <Spec name="Order island macros" state="×1" where="Item details" file={`${I}NativeOrderIsland.tsx`} white><Crop sel="[aria-atomic]" w={PAGE}><div className="relative h-[150px]"><NativeOrderIsland perItem={m} quantity={1} onQuantityChange={noop} label="Add" disabled={false} onSubmit={noop} /></div></Crop></Spec>
    <Spec name="Meal Details ring" state="standard" where="Item details" file={`${I}NativeMealDetails.tsx`} white><Crop sel=".p-4.bg-slate-50" w={PAGE}><MealDetails fx={fx} /></Crop></Spec>
    <Spec name="Meal Details ring" state="edited, with deltas" where="Item details, editing" white><Crop sel=".p-4.bg-slate-50" w={PAGE}><MealDetails fx={fx} editing /></Crop></Spec>
    <Spec name="P / C / F line" where="Customize rows" file={`${I}NativeCustomizeGroup.tsx`} white><Crop sel="span.flex-wrap" w={PAGE}><NativeCustomizeGroupList groups={groups} handlers={handlers} /></Crop></Spec>
    <Spec name="P / C / F line" state="main and adjusted rows" where="Meal Details" file={`${I}NativeMealDetails.tsx`} white w={350}><Crop sel=".gap-1\.5.flex-col" w={PAGE}><MealDetails fx={fx} editing /></Crop></Spec>
    <Spec name="Search grid macros" where="Search results" file={`${S}NativeMenuItemCard.tsx`} white><Crop sel=".grid" w={172}><NativeSearchCard result={menuResult(fx, item)} layout="grid" onSelect={noop} /></Crop></Spec>
    <Spec name="Search list macros" where="Search results" white><Crop sel=".grid"><NativeSearchCard result={menuResult(fx, item)} layout="list" onSelect={noop} /></Crop></Spec>
    <Spec name="Recently viewed macros" where="Home" file={`${H}RecentlyViewedCarousel.tsx`} white><Crop sel=".grid-cols-2"><HomeCards fx={fx} which="recent" /></Crop></Spec>
    {items.length ? <>
      <Spec name="Current order macros" where="Home" file={`${H}CurrentOrderCard.tsx`} white><Crop sel=".grid-cols-4"><HomeCards fx={fx} which="order" /></Crop></Spec>
      <Spec name="Order row macros" where="Order" file={`${O}NativeCartItemCard.tsx`} white><Crop sel=".grid-cols-4"><CartCard /></Crop></Spec>
    </> : null}
    <Spec name="Order totals" where="Order" file={`${O}NativeCartTotalsCard.tsx`} white><Crop sel=".mt-4 > div" w={PAGE}><Totals /></Crop></Spec>
    <Spec name="MacroBadge" state="web home page only" where="Not used on iOS" file={`${U}MacroBadge.tsx`} white><div className="flex flex-wrap gap-2"><MacroBadge macroKey="protein" value={28} /><MacroBadge macroKey="carbs" value={41} /><MacroBadge macroKey="totalFat" value={18} /></div></Spec>
    {items.length ? <>
      <Spec name="Macro split, 8px by calories" where="Home, Current Order" file={`${H}CurrentOrderCard.tsx`} white><Crop sel=".px-4.pt-3"><HomeCards fx={fx} which="order" /></Crop></Spec>
      <Spec name="Macro split, 48px by grams" where="Order, same sample order" file={`${O}NativeMealBreakdownCard.tsx`} white><Crop sel="[aria-label='Macro split']" w={334}><OrderSummaryPart part="breakdown" /></Crop></Spec>
    </> : null}
    <Spec name="Macro split, 12px by calories" where="Item details" file={`${I}NativeMealDetails.tsx`} white><Crop sel=".gap-\[10px\]:has(> [role=img])" w={PAGE}><MealDetails fx={fx} /></Crop></Spec>
  </Section>;
}

// ───────────────────────── Protein score
export function Protein({ fx }: P) {
  const { items } = useCart();
  const tiers: [number, ProteinScoreTier][] = [[1.2, "low"], [4, "moderate"], [6.9, "good"], [9, "excellent"], [19.2, "elite"]];
  return <Section id="protein" title="Protein Score indicators" lede="All five tiers in each treatment, plus the missing-value state.">
    <Spec name="NativeProteinScorePill" state="5 tiers + missing" where="Full menu list" file={`${R}NativeProteinScorePill.tsx`} white measure="span"><div className="grid gap-2.5 justify-items-start">{tiers.map(([s]) => <NativeProteinScorePill key={s} score={s} />)}<NativeProteinScorePill score={undefined} /></div></Spec>
    <Spec name="ProteinScorePill" state="5 tiers" where="Chipotle (web component)" file="components/menu-item-card/ProteinScorePill.tsx" white measure="span"><div className="grid gap-2.5 justify-items-start">{tiers.map(([s, t]) => <ProteinScorePill key={s} scorePerHundredCalories={s} tier={t} interactive={false} />)}</div></Spec>
    <Spec name="Plain text score" where="Tile and category card" file={`${R}NativeMenuItemTile.tsx`} white><Crop sel=".text-xs.text-slate-500" w={172}><List><NativeMenuItemTile item={fx.item("grilled")} rank={1} onOpen={noop} onAdd={noop} /></List></Crop></Spec>
    {items.length ? <Spec name="Meal Breakdown pill" where="Order" file={`${O}NativeMealBreakdownCard.tsx`} white><Crop sel="button[aria-haspopup=dialog] .inline-flex" w={334}><OrderSummaryPart part="breakdown" /></Crop></Spec> : null}
    <Spec name="Tier panel" state="Elite" where="Item details" file={`${I}NativeMealDetails.tsx`} white measure=".rounded-\[20px\]"><Crop sel=".rounded-\[20px\]" w={PAGE}><MealDetails fx={fx} of="grilled" /></Crop></Spec>
    <Spec name="Tier panel" state="Good" where="Item details" white><Crop sel=".rounded-\[20px\]" w={PAGE}><MealDetails fx={fx} /></Crop></Spec>
    <Phone scene="filters-set" name="Score filter tiles" state="Good selected" where="Filters sheet, with nutrition filters set" />
    <Phone scene="score" name="ProteinScoreDetails" where="Order, from Meal Breakdown" />
  </Section>;
}

// ───────────────────────── Filters
export function Filters({ fx }: P) {
  const act = useAct();
  const ref = useRef<HTMLButtonElement>(null);
  const cats = ["Entrees", "Sides", "Breakfast", "A longer category"].map((label, i) => ({ id: label, label, count: 8 + i, items: [[fx.item("sandwich"), fx.item("nuggets"), fx.item("grilled")], [fx.item("fries"), fx.item("hash")], [fx.item("biscuit")], [fx.noData]][i] }));
  return <Section id="filters" title="Filters and segmented controls" lede="All of these are live. Select options to see both states.">
    <Spec name="NativeMenuControlsRow" state="no filters" where="Full menu" file={`${R}NativeMenuControlsRow.tsx`} w={PAGE} flush white measure={true}>
      <Local<{ m: FullMenuMetric; d: FullMenuDirection; l: FullMenuLayout }> initial={{ m: "score", d: "high", l: "rows" }}>{(v, set) => <NativeMenuControlsRow metric={v.m} direction={v.d} layout={v.l} filterCount={0} hasFiber filtersButtonRef={ref} onMetric={(m) => set({ ...v, m })} onToggleDirection={() => set({ ...v, d: v.d === "high" ? "low" : "high" })} onLayout={(l) => set({ ...v, l })} onOpenFilters={() => act("Would open Filters (see below)")} />}</Local>
    </Spec>
    <Spec name="NativeMenuControlsRow" state="3 filters, low first, grid" where="Full menu" w={PAGE} flush white>
      <Local<FullMenuLayout> initial="grid">{(l, set) => <NativeMenuControlsRow metric="calories" direction="low" layout={l} filterCount={3} hasFiber={false} filtersButtonRef={{ current: null }} onMetric={noop} onToggleDirection={noop} onLayout={set} onOpenFilters={noop} />}</Local>
    </Spec>
    <Spec name="NativeLayoutToggle" state="restaurant" where="Full menu" file={`${R}NativeLayoutToggle.tsx`} white measure="[role=radiogroup]"><Local<FullMenuLayout> initial="rows">{(v, set) => <div className="flex"><NativeRestaurantLayoutToggle layout={v} onChange={set} /></div>}</Local></Spec>
    <Spec name="NativeLayoutToggle" state="search" where="Search results" file={`${S}NativeLayoutToggle.tsx`} white measure="[role=radiogroup]"><Local<"grid" | "list"> initial="grid">{(v, set) => <div className="flex"><NativeSearchLayoutToggle layout={v} onChange={set} /></div>}</Local></Spec>
    <Spec name="NativeScopeControl" where="Search" file={`${S}NativeScopeControl.tsx`} w={340} white measure={true}><Local<SearchScope> initial="restaurants">{(v, set) => <NativeScopeControl scope={v} onChange={set} />}</Local></Spec>
    <Spec name="Combo size" where="Item details, Side & Drink" file={`${I}NativeComboPicker.tsx`} white measure="[aria-label$=size]"><Local initial={fx.item("fries").variants?.[0]?.id}>{(v, set) => <Crop sel="[aria-label$=size]" w={PAGE}><NativeComboPicker sides={[fx.item("fries")]} drinks={[]} bundles={[]} sideProps={{ selectedId: fx.item("fries").id, selectedVariantId: v, onSelect: noop, onSelectVariant: set }} drinkProps={{ onSelect: noop, onSelectVariant: noop }} onSelectBundle={noop} /></Crop>}</Local></Spec>
    <Spec name="SegmentedControl" state="compact" where="Chipotle item review (web component)" file={`${U}SegmentedControl.tsx`} w={340} white measure={true}><Local<string> initial="a">{(v, set) => <SegmentedControl ariaLabel="Sample" value={v} onChange={set} options={[{ id: "a", label: "Light" }, { id: "b", label: "Normal" }, { id: "c", label: "Extra" }]} />}</Local></Spec>
    <Spec name="Category rail" where="Restaurant page" file={`${R}NativeCategoryBrowser.tsx`} w={PAGE} flush><NativeCategoryBrowser restaurantId="chickfila" categories={cats} onSeeAll={() => act("Would open the full menu")} /><div className="h-5" /></Spec>
    <Spec name="Radio and CheckBadge" state="off and on" where="Item details" file={`${I}NativeSectionCard.tsx`} white><div className="flex items-center gap-4"><Radio selected={false} /><Radio selected /><span className="relative block size-6"><CheckBadge selected /></span><span className="relative block size-6"><CheckBadge selected size={22} /></span></div></Spec>
    <Phone scene="filters" name="NativeFiltersSheet" state="default" where="Full menu" />
    <Phone scene="filters-none" name="NativeFiltersSheet" state="no matches, button disabled" where="Full menu" />
    <Phone scene="rank" name="NativeRankMenu" where="Full menu" />
    <Phone scene="menu-filtered" name="Full menu" state="filters applied" where="Chips, count line, badge" />
  </Section>;
}

// ───────────────────────── Chips
export function Chips({ fx }: P) {
  const item = fx.item("sandwich");
  return <Section id="chips" title="Chips and badges" lede="Filter chips, counts, ranks and status labels.">
    <Spec name="NativeActiveFilterChips" where="Full menu" file={`${R}NativeActiveFilterChips.tsx`} measure="button" text><Local initial={["Entrees", "Under 450 cal", "Protein 20g+"]}>{(v, set) => v.length ? <NativeActiveFilterChips chips={v.map((label) => ({ key: label, label, onRemove: () => set(v.filter((x) => x !== label)) }))} onClearAll={() => set([])} /> : <button type="button" className="text-sm text-slate-500" onClick={() => set(["Entrees", "Under 450 cal", "Protein 20g+"])}>Cleared (renders nothing). Tap to restore.</button>}</Local></Spec>
    <Spec name="Recent search chips" where="Home" file={`${H}HomeAppBar.tsx`} measure=".native-home-chips a span" text><Crop sel=".native-home-chips"><HomeAppBar /></Crop></Spec>
    <Spec name="Item count chip" where="Restaurants" file={`${L}NativeRestaurantCard.tsx`} measure=".inline-flex" text><Crop sel=".inline-flex"><NativeRestaurantCard restaurant={summary(fx)} /></Crop></Spec>
    <Spec name="Rank chip" state="row" where="Full menu list" file={`${R}NativeMenuItemRow.tsx`}><Crop sel="span.relative.size-\[68px\]"><div className="p-2"><List><NativeMenuItemRow item={item} rank={1} onOpen={noop} onAdd={noop} /></List></div></Crop></Spec>
    <Spec name="Rank chip" state="tile" where="Full menu grid" file={`${R}NativeMenuItemTile.tsx`}><Crop sel="button:first-child" w={172}><List><NativeMenuItemTile item={item} rank={1} onOpen={noop} onAdd={noop} /></List></Crop></Spec>
    <Spec name="Editing tag" where="Item details, editing" file={`${I}NativeItemHero.tsx`} white measure=".uppercase" text><Crop sel=".gap-\[7px\]" w={PAGE}><NativeItemHero title="Sandwich" restaurantName="Chick-fil-A" restaurantLogo={fx.cfa.logo} editing macros={toMacros(itemNutrition(item))} /></Crop></Spec>
    <Spec name="OrderBagIcon" state="0, 1, 9, 10+" where="Bottom nav" file="components/icons/OrderBagIcon.tsx" white><div className="flex gap-5 text-slate-700">{[0, 1, 9, 12].map((c) => <OrderBagIcon key={c} count={c} />)}</div></Spec>
    <Spec name="FilterChip" state="off, on, disabled" where="Chipotle (web component)" file={`${U}FilterChip.tsx`} white measure="button" text><div className="flex gap-2"><FilterChip>Off</FilterChip><FilterChip active>On</FilterChip><FilterChip disabled>Disabled</FilterChip></div></Spec>
    <Spec name="Corner labels" where="Chipotle (web cards only)" file={`${U}CornerLabelBadge.tsx`} white measure="span" text><div className="flex flex-wrap gap-2" style={{ width: 320 }}><StatusLabelBadge status="new" /><StatusLabelBadge status="limited-time" /><StatusLabelBadge status="seasonal" /><StatusLabelBadge status="returning" /><ComparativeLabelBadge kind="highest-protein" /><CornerLabelBadge tone="protein-score">Protein score</CornerLabelBadge></div></Spec>
  </Section>;
}

// ───────────────────────── Quantity
export function Quantity({ fx }: P) {
  const { groups, handlers } = useSampleCustomize(fx);
  const m = toMacros(itemNutrition(fx.item("sandwich")));
  const { items } = useCart();
  return <Section id="quantity" title="Quantity controls" lede="Live steppers with their minimum and maximum states. The measured size is one minus button.">
    <Spec name="NativeStepper" state="min, middle, max" where="Customize" file={`${I}NativeStepper.tsx`} white measure="button"><div className="flex gap-3">{[0, 2, 5].map((start) => <Local key={start} initial={start}>{(v, set) => <NativeStepper name="sample" count={v} max={5} onDecrement={() => set(v - 1)} onIncrement={() => set(v + 1)} />}</Local>)}</div></Spec>
    {items.length ? <Spec name="Order row stepper" where="Order. At 1, minus is disabled" file={`${O}NativeCartItemCard.tsx`} white measure="button[aria-label^=Decrease]"><Crop sel=".h-\[30px\].shrink-0"><CartCard index={1} /></Crop></Spec> : null}
    <Spec name="Order island" state="1, minus disabled" where="Item details" file={`${I}NativeOrderIsland.tsx`} w={PAGE} flush measure="button[aria-label^=Decrease]"><div className="relative h-[170px]"><Local initial={1}>{(v, set) => <NativeOrderIsland perItem={m} quantity={v} onQuantityChange={(n) => set(Math.min(9, Math.max(1, n)))} label="Add to Order" disabled={false} onSubmit={noop} />}</Local></div></Spec>
    <Spec name="Order island" state="9, plus disabled, total line" where="Item details" w={PAGE} flush><div className="relative h-[190px]"><Local initial={9}>{(v, set) => <NativeOrderIsland perItem={m} quantity={v} onQuantityChange={(n) => set(Math.min(9, Math.max(1, n)))} label="Update Item" disabled={false} onSubmit={noop} />}</Local></div></Spec>
    <Spec name="NativeCustomizeGroup" state="steppers and radios" where="Item details, Customize" file={`${I}NativeCustomizeGroup.tsx`} w={PAGE} flush white><div className="py-4"><NativeCustomizeGroupList groups={groups} handlers={handlers} /></div></Spec>
    <Spec name="QuantityStepper" state="5 web variants" where="Chipotle uses modalPill and small. The rest are web" file="components/QuantityStepper.tsx" white><div className="grid gap-3">{(["modalPill", "small", "cartLine", "cart", "cartCard"] as const).map((v) => <div key={v} className="flex items-center gap-3"><span className="w-20 text-xs text-slate-500">{v}</span><Local initial={1}>{(n, set) => <QuantityStepper variant={v} value={n} decrementDisabled={n <= 1} onDecrement={() => set(n - 1)} onIncrement={() => set(n + 1)} incrementLabel="Increase" decrementLabel="Decrease" />}</Local></div>)}</div></Spec>
  </Section>;
}

// ───────────────────────── Headers
export function Headers({ fx }: P) {
  const { items } = useCart();
  const act = useAct();
  return <Section id="headers" title="Section headers and page titles" lede="Headings cropped from each screen. Full page titles are in the phone frames.">
    <Spec name="HomeSectionTitle" state="plain" where="Home" file={`${H}HomeSectionTitle.tsx`} w={CARD} white measure="h2" text><HomeSectionTitle title="Current Order" /></Spec>
    <Spec name="HomeSectionTitle" state="with link" where="Home" w={CARD} white measure="a" text><HomeSectionTitle title="Quick Picks" href="/restaurants" /></Spec>
    <Spec name="Search section" state="with link" where="Search" file={`${S}NativeQuickPicks.tsx`} white measure="h2" text><Crop sel="section > div" w={PAGE}><NativeSearchQuickPicks restaurants={fx.restaurants} onSelect={noop} onBrowse={noop} /></Crop></Spec>
    <Spec name="Recent, with Clear" where="Search" file={`${S}NativeRecentList.tsx`} w={PAGE} flush measure="h2" text><Local initial={fx.restaurants.filter((r) => !r.isComingSoon).slice(0, 3).map((restaurant): SearchResult => ({ kind: "restaurant", restaurant }))}>{(v, set) => v.length ? <NativeRecentList results={v} onSelect={() => act("Would open the result")} onRemove={(r) => set(v.filter((x) => x !== r))} onClear={() => set([])} /> : <p className="p-5 text-sm text-slate-500">Cleared (renders nothing).</p>}</Local></Spec>
    <Spec name="Top picks" where="Restaurant page" file={`${R}NativeTopPicks.tsx`} white measure="h2" text><Crop sel="h2" w={PAGE}><NativeTopPicks restaurantId="chickfila" picks={[{ key: "a", title: "Protein Score", description: "Most protein per 100 calories", items: [fx.item("sandwich")] }]} onSeeAll={noop} /></Crop></Spec>
    <Spec name="Top picks card header" where="Restaurant page" file={`${R}NativeTopPicks.tsx`} white measure="h3" text><Crop sel=".items-start.justify-between" w={PAGE}><NativeTopPicks restaurantId="chickfila" picks={[{ key: "a", title: "Protein Score", description: "Most protein per 100 calories", items: [fx.item("sandwich")] }]} onSeeAll={noop} /></Crop></Spec>
    <Spec name="Recent Restaurants" where="Restaurants" file={`${L}NativeRecentRestaurants.tsx`} white measure="h2" text><Crop sel="h2" w={PAGE}><NativeRecentRestaurants recents={[{ ...summary(fx), viewedAt: null }]} /></Crop></Spec>
    <Spec name="NativeSectionCard" state="with aside" where="Item details" file={`${I}NativeSectionCard.tsx`} w={PAGE} flush measure="h2" text><NativeSectionCard step={3} title="Customize" aside="2 changes"><p className="px-5 text-sm text-slate-500">Section content</p></NativeSectionCard></Spec>
    <Spec name="Order restaurant group" where="Order" file={`${O}NativeCartRestaurantGroup.tsx`} white measure="h2" text><Crop sel="section > div" w={PAGE}><NativeCartRestaurantGroup name="Chick-fil-A" logo={fx.cfa.logo} items={[]} openId={null} onOpenChange={noop} loadingEditItemId={null} onEdit={noop} onUpdateQuantity={noop} /></Crop></Spec>
    {items.length ? <>
      <Spec name="Meal Summary" where="Order" file={`${O}NativeOrderSummary.tsx`} white measure="h2" text><Crop sel="section > div" w={PAGE}><OrderSummaryPart part="summary" /></Crop></Spec>
      <Spec name="Meal Breakdown" where="Order" file={`${O}NativeMealBreakdownCard.tsx`} white measure="h3" text><Crop sel="h3" w={334}><OrderSummaryPart part="breakdown" /></Crop></Spec>
    </> : null}
    <Phone scene="home" name="Home" where="Logo and wordmark title" height={420} />
    <Phone scene="search" name="Search" where="28px title" height={420} />
    <Phone scene="restaurants" name="Restaurants" where="28px title, 16px subtitle" height={420} />
    <Phone scene="saved" name="Saved" where="28px title, placeholder page" height={420} />
    <Phone scene="cart" name="Order" where="28px title, 15px subtitle" height={420} />
  </Section>;
}

// ───────────────────────── Search
export function SearchFields({ fx }: P) {
  return <Section id="search" title="Search fields" lede="Every way into search. Type in the live field: it runs the real search in the frame.">
    <Spec name="HomeAppBar search" where="Home (a link to Search)" file={`${H}HomeAppBar.tsx`} w={CARD} measure="a[href='/search']"><HomeAppBar /></Spec>
    <Spec name="NativeRestaurantTopBar" state="over cover" where="Restaurant page" file={`${R}NativeRestaurantTopBar.tsx`} w={PAGE} flush stage={{ height: 130, background: "#334155" }}><TopBar fx={fx} scrolled={false} /></Spec>
    <Spec name="NativeRestaurantTopBar" state="scrolled" where="Restaurant page" w={PAGE} flush stage={{ height: 72 }}><TopBar fx={fx} scrolled /></Spec>
    <Spec name="NativeFullMenuHeader" state="icon only" where="Full menu" file={`${R}NativeFullMenuHeader.tsx`} w={PAGE} flush stage={{ height: 72 }}><NativeFullMenuHeader restaurantId="chickfila" name="Chick-fil-A" logo={fx.cfa.logo} /></Spec>
    <Phone scene="search" name="NativeSearchPage" state="empty, with recents" where="Search" height={620} />
    <Phone scene="search" query="&q=nuggets" name="NativeSearchPage" state="typed, menu results" where="Clear button, result count, layout toggle" height={620} />
    <Phone scene="search" query="&q=zzzz" name="NativeSearchPage" state="no results" where="Search" height={620} />
  </Section>;
}
function TopBar({ fx, scrolled }: P & { scrolled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  return <NativeRestaurantTopBar barRef={ref} scrolled={scrolled} name="Chick-fil-A" logo={fx.cfa.logo} />;
}

// ───────────────────────── Dialogs
export function Dialogs() {
  return <Section id="dialogs" title="Dialogs and sheets" lede="Each frame is a real 390 × 844 viewport that opened the dialog by pressing the app’s own control. They scroll, drag and close. Use Reset to reopen one.">
    <Phone scene="item" name="Item details" state="new item" where="NativeItemDetails" />
    <Phone scene="item-combo" name="Item details" state="combo selected" where="NativeItemDetails" />
    <Phone scene="item-edit" name="Item details" state="editing" where="NativeItemDetails" />
    <Phone scene="facts" name="NativeNutritionFactsSheet" where="Item details. Draggable" />
    <Phone scene="added" name="Just Added sheet" state="held open" where="CartIconDropdown" />
    <Phone scene="cross" name="Different Restaurant" where="CrossRestaurantCartDialog" />
    <Phone scene="build" name="Unfinished Build" state="cannot appear today" where="InProgressBuildDialog" />
    <Phone scene="share" name="Share Meal" where="ExportOrderDialog" />
    <Phone scene="split" name="Macro Split" where="MacroSplitDetails" />
    <Phone scene="score" name="Protein Score" where="ProteinScoreDetails" />
    <Phone scene="filters" name="Filters" where="NativeFiltersSheet" />
    <Phone scene="cart" query="&empty=1" name="Order" state="empty" where="Empty state in place of a dialog" />
    <Spec name="NativeNutritionFactsCard" where="Order. Compare with the Nutrition Facts sheet" file={`${O}NativeNutritionFactsCard.tsx`} w={334} measure={true}><OrderSummaryPart part="facts" /></Spec>
  </Section>;
}

// ───────────────────────── Navigation
function NavAt({ path }: { path: string }) {
  return <PathnameContext.Provider value={path}><NavigationPromisesContext.Provider value={null}>
    <Image src="/restaurants/chickfila/brand/cover.jpeg" alt="" fill sizes="390px" className="object-cover" />
    <NativeBottomNav />
  </NavigationPromisesContext.Provider></PathnameContext.Provider>;
}
export function Navigation({ fx }: P) {
  const tabs: [string, string][] = [["/", "Home"], ["/search", "Search"], ["/restaurants", "Restaurants"], ["/saved", "Saved"], ["/cart", "Order"], ["/privacy", "none active"]];
  return <Section id="nav" title="Navigation" lede="Bottom nav in every active state, over a photo so the glass shows. The badge follows the sample order.">
    {tabs.map(([path, label]) => <Spec key={path} name="NativeBottomNav" state={label} file={path === "/" ? "components/NativeBottomNav.tsx" : undefined} w={PAGE} flush stage={{ height: 112 }}><NavAt path={path} /></Spec>)}
    <Spec name="NativeFullMenuHeader" where="Full menu" file={`${R}NativeFullMenuHeader.tsx`} w={PAGE} flush stage={{ height: 72 }} measure="button"><NativeFullMenuHeader restaurantId="chickfila" name="Chick-fil-A" logo={fx.cfa.logo} /></Spec>
    <Spec name="NativeFullMenuHeader" state="long name" where="Full menu" w={PAGE} flush stage={{ height: 72 }}><NativeFullMenuHeader restaurantId="chickfila" name="A restaurant with a much longer name than usual" logo={fx.cfa.logo} /></Spec>
    <Spec name="NativeRestaurantTopBar" state="over cover" where="Restaurant page" file={`${R}NativeRestaurantTopBar.tsx`} w={PAGE} flush stage={{ height: 130, background: "#334155" }} measure="button"><TopBar fx={fx} scrolled={false} /></Spec>
    <Spec name="NativeRestaurantTopBar" state="scrolled" where="Restaurant page" w={PAGE} flush stage={{ height: 72 }} measure="button"><TopBar fx={fx} scrolled /></Spec>
    <Spec name="NativeRestaurantCover" state="photo" where="Restaurant page" file={`${R}NativeRestaurantCover.tsx`} w={PAGE} flush><NativeRestaurantCover name="Chick-fil-A" logo={fx.cfa.logo} cover={fx.cfa.cover} itemCount={fx.cfa.items.length} updatedLabel="Aug 27" /></Spec>
    <Spec name="NativeRestaurantCover" state="no photo" where="Restaurant page" w={PAGE} flush><NativeRestaurantCover name="Restaurant" logo={fx.cfa.logo} itemCount={40} /></Spec>
    <Spec name="Restaurant logos" state="both components" where="44 and 58 native, 14 to 40 shared badge" file="NativeRestaurantLogo, ui/RestaurantLogoBadge" white><div className="flex items-center gap-4"><NativeRestaurantLogo src={fx.cfa.logo} size={58} /><NativeRestaurantLogo src={fx.cfa.logo} size={44} /><RestaurantLogoBadge src={fx.cfa.logo} alt="" fit="cover" className="!size-10" /><RestaurantLogoBadge src={fx.cfa.logo} alt="" fit="cover" ring={false} className="!size-[38px]" /><RestaurantLogoBadge src={fx.cfa.logo} alt="" fit="cover" ring={false} className="!size-10 ring-2 ring-white" /><RestaurantLogoBadge src={fx.cfa.logo} alt="" fit="cover" ring={false} className="!size-3.5" /></div></Spec>
    <Phone scene="restaurant" name="Restaurant page" state="top" where="Glass back button" />
    <Phone scene="restaurant-scrolled" name="Restaurant page" state="scrolled" where="Bar turns solid" />
    <Phone scene="menu" name="Full menu" state="list" />
    <Phone scene="menu-grid" name="Full menu" state="grid" />
  </Section>;
}

// ───────────────────────── Chipotle + global
export function Legacy() {
  return <Section id="legacy" title="Chipotle (web components on iOS)" lede="Chipotle is the only live restaurant on iOS that still renders the shared web interface. These are the real screens.">
    <Phone scene="chipotle" name="Chipotle" state="start" where="RestaurantView, EntreeSelectionHero" />
    <Phone scene="chipotle" query="&entree=bowl&view=ingredients" name="Chipotle" state="building a bowl" where="IngredientCompactCard, StickyMacroTotalsBar" />
    <Phone scene="chipotle" query="&entree=high-protein-menu&view=menu" name="Chipotle" state="High Protein Menu" where="MenuItemCard" />
    <Phone scene="chipotle-filters" query="&entree=bowl&view=ingredients" name="Chipotle" state="filters" where="RestaurantFiltersPanel" />
    <Phone scene="chipotle-build" query="&entree=bowl&view=ingredients" name="Chipotle" state="build summary" where="BuildSummaryDrawer" />
    <Phone scene="chipotle-review" name="Chipotle" state="meal review" where="ItemRouteModal, PresetBuildReview" />
  </Section>;
}
