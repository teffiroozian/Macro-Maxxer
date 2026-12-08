"use client";
import { useEffect, useState, type ReactNode } from "react";
import { NavigationPromisesContext, PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import RestaurantPageContent from "@/components/RestaurantPageContent";
import NativeBottomNav from "@/components/NativeBottomNav";
import { useBuildInProgressGuard } from "@/components/BuildInProgressGuardContext";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { useGlobalItemPreview } from "@/components/GlobalItemPreviewContext";
import NativeHomePage from "@/components/native/NativeHomePage";
import NativeSavedPage from "@/components/native/NativeSavedPage";
import NativeSearchPage from "@/components/native/NativeSearchPage";
import NativeCartPage from "@/components/native/cart/NativeCartPage";
import NativeFullMenu from "@/components/native/restaurant/NativeFullMenu";
import NativeRestaurantsPage from "@/components/native/restaurants/NativeRestaurantsPage";
import { buildStandardCartItemPayload } from "@/lib/cart/standardItemConfiguration";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { getRestaurantData } from "@/lib/restaurants";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";
import type { RestaurantData } from "@/types/restaurant";
import { CSS } from "./css";
import { useFixtures, type Fixtures } from "./fixtures";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Scenes reach their state by pressing the real controls.
async function press(find: () => Element | null | undefined) {
  for (let i = 0; i < 60; i++) {
    const el = find();
    if (el instanceof HTMLElement) { el.click(); await wait(120); return; }
    await wait(100);
  }
}
const q = (sel: string) => () => document.querySelector(sel);
const byText = (sel: string, text: string) => () => [...document.querySelectorAll(sel)].find((e) => e.textContent?.includes(text));

const cartLine = (restaurantId: string, item: MenuItem): CartItem => {
  const variant = item.variants?.find((v) => v.id === item.defaultVariantId) ?? item.variants?.[0];
  return { id: crypto.randomUUID(), restaurantId, itemId: item.id, ...buildStandardCartItemPayload({ item, selectedVariant: variant, quantity: 1, nutritionPerItem: resolveMenuItemVariantNutrition(item, variant) }) };
};

type Ctx = {
  fx: Fixtures;
  preview: ReturnType<typeof useGlobalItemPreview>;
  guard: ReturnType<typeof useBuildInProgressGuard>;
  confirm: ReturnType<typeof useCartAddConfirmation>;
  cart: ReturnType<typeof useCart>;
};
// The tab each scene belongs to, so the bottom nav shows its usual active state.
const tabPath = (id: string) => id === "home" ? "/" : id === "search" ? "/search" : id === "saved" ? "/saved" : ["cart", "item-edit", "share", "score", "split"].includes(id) ? "/cart" : "/restaurants";
type Scene = { render: (fx: Fixtures) => ReactNode; run?: (c: Ctx) => unknown };

function Builder() {
  const [data, setData] = useState<RestaurantData | null>(null);
  useEffect(() => { void getRestaurantData("chipotle").then(setData); }, []);
  return data ? <RestaurantPageContent restaurantData={data} /> : null;
}
const menu = (fx: Fixtures) => <NativeFullMenu restaurantData={fx.cfa} />;
const cartPage = () => <NativeCartPage />;

const SCENES: Record<string, Scene> = {
  home: { render: (fx) => <NativeHomePage restaurants={fx.restaurants} /> },
  restaurants: { render: (fx) => <NativeRestaurantsPage restaurants={[fx.cfa, fx.mcd, fx.sbux].map((r) => ({ id: r.id, name: r.name, logo: r.logo, itemCount: r.menuItemCount ?? 0 }))} /> },
  saved: { render: () => <NativeSavedPage /> },
  search: { render: (fx) => <NativeSearchPage restaurants={[fx.cfa, fx.mcd, fx.sbux].map((r) => ({ id: r.id, name: r.name, logo: r.logo, itemCount: r.menuItemCount ?? 0 }))} /> },
  cart: { render: cartPage },
  restaurant: { render: (fx) => <RestaurantPageContent restaurantData={fx.cfa} /> },
  "restaurant-scrolled": { render: (fx) => <RestaurantPageContent restaurantData={fx.cfa} />, run: async () => { await wait(900); window.scrollTo({ top: 420 }); } },
  menu: { render: menu },
  "menu-grid": { render: menu, run: () => press(q('[role=radio][aria-label="Grid"]')) },
  "menu-filtered": { render: menu, run: async () => {
    await press(q('button[aria-label^="Filters"]'));
    await press(byText('[aria-label="Min protein"] button', "20g"));
    await press(byText('[aria-label="Min Protein Score"] button', "Good"));
    await press(byText('[role=dialog] button', "Show "));
  } },
  rank: { render: menu, run: () => press(q('[aria-haspopup="listbox"]')) },
  filters: { render: menu, run: () => press(q('button[aria-label^="Filters"]')) },
  "filters-set": { render: menu, run: async () => {
    await press(q('button[aria-label^="Filters"]'));
    await press(byText('[aria-label="Max calories"] button', "450"));
    await press(byText('[aria-label="Min protein"] button', "20g"));
    await press(byText('[aria-label="Min Protein Score"] button', "Good"));
    document.querySelector('[aria-label="Nutrition"]')?.scrollIntoView();
  } },
  "filters-none": { render: menu, run: async () => {
    await press(q('button[aria-label^="Filters"]'));
    await press(byText('[aria-label="Max calories"] button', "300"));
    await press(byText('[aria-label="Min protein"] button', "40g"));
    document.querySelector('[aria-label="Nutrition"]')?.scrollIntoView();
  } },
  item: { render: menu, run: ({ fx, preview }) => preview.openPreview("chickfila", fx.item("nuggets")) },
  "item-combo": { render: menu, run: async ({ fx, preview }) => { await preview.openPreview("chickfila", fx.item("sandwich")); await press(byText('[aria-label="Order type"] button', "Combo")); } },
  "item-edit": { render: cartPage, run: () => press(q('button[aria-label^="Edit "]')) },
  facts: { render: menu, run: async ({ fx, preview }) => { await preview.openPreview("chickfila", fx.item("sandwich")); await press(byText("button", "Sodium, sugar")); } },
  cross: { render: menu, run: async ({ fx, confirm }) => { await wait(300); confirm.requestAddItem(cartLine("mcdonalds", fx.item("bigMac"))); } },
  build: { render: menu, run: async ({ guard }) => { guard.registerActiveBuild({ hasInProgressBuild: true, onAddToCart: () => {}, onDiscard: () => {} }); await wait(200); guard.guardNavigation(() => {}); } },
  added: { render: menu, run: async ({ fx, cart }) => { await wait(400); cart.addItem(cartLine("chickfila", fx.item("biscuit"))); } },
  share: { render: cartPage, run: () => press(byText("button", "Share Meal")) },
  score: { render: cartPage, run: () => press(byText('button[aria-haspopup="dialog"]', "Protein Score")) },
  split: { render: cartPage, run: () => press(byText('button[aria-haspopup="dialog"]', "Macro Split")) },
  chipotle: { render: () => <Builder /> },
  "chipotle-filters": { render: () => <Builder />, run: () => press(q('[aria-label="Menu controls"] button')) },
  "chipotle-build": { render: () => <Builder />, run: async () => { await press(byText("main button, main [role=button]", "Chicken")); await press(byText("button", "View Build")); } },
  "chipotle-review": { render: () => <Builder />, run: async ({ preview }) => {
    const data = await getRestaurantData("chipotle");
    const meal = data?.items.find((i) => i.id.startsWith("chipotle-meal-"));
    if (meal) await preview.openPreview("chipotle", meal);
  } },
};

export default function Frame() {
  const { data: fx, error } = useFixtures();
  const [id] = useState(() => new URLSearchParams(location.search).get("s") ?? "");
  const scene = SCENES[id];
  const preview = useGlobalItemPreview();
  const guard = useBuildInProgressGuard();
  const confirm = useCartAddConfirmation();
  const cart = useCart();
  const ready = Boolean(fx);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!fx || !scene || done) return;
    const timer = setTimeout(() => { setDone(true); void scene.run?.({ fx, preview, guard, confirm, cart }); }, 250);
    return () => clearTimeout(timer);
    // Runs once per load; the context values only need to be current when it fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, scene, done]);
  return (
    <div data-sc-root="frame" onClickCapture={(e) => {
      const link = (e.target as HTMLElement).closest("a[href]");
      if (link) e.preventDefault();
    }}>
      <style>{CSS}</style>
      {error ? <p style={{ padding: 24 }}>{error}</p> : !scene ? <p style={{ padding: 24 }}>Unknown scene: {id}</p> : fx ? <>
        {scene.render(fx)}
        <PathnameContext.Provider value={tabPath(id)}><NavigationPromisesContext.Provider value={null}><NativeBottomNav /></NavigationPromisesContext.Provider></PathnameContext.Provider>
      </> : null}
    </div>
  );
}
