"use client";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { Bookmark, Pencil } from "lucide-react";
import { ActionSheet } from "@/components/native/kit/Sheet";
import CarouselDots, { useCarouselPage } from "./CarouselDots";
import { MealCard } from "@/components/native/saved/SavedMealCard";
import SavedMealNameSheet from "@/components/native/saved/SavedMealNameSheet";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import { useSavedLibrary } from "@/hooks/useHomeCollections";
import { useOpenSavedMeal } from "@/hooks/useOpenSavedMeal";
import type { PastOrder } from "@/lib/native/homeCollections";
import { requestSavedTab } from "@/lib/native/savedTabRequest";
import { findMatchingMeal, restoreOrder } from "@/lib/native/orderWorkspace";
import { copyItems, countLabel, createMeal, itemCount } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { formatOrderDate, orderItemNames, orderPlaceName } from "./orderPresentation";

export default function PreviousOrdersCarousel({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const router = useRouter();
  const { orders, meals, updateMeals } = useSavedLibrary();
  const { items, changeItems, dismissLastAddedPreview } = useCart();
  const { requestAddItems } = useCartAddConfirmation();
  // Same card as Saved meals (Tef, 2026-12-14): tap opens the restaurant with
  // the order in the Order bar, + adds it, the 3 dots save or edit it.
  const [menu, setMenu] = useState<PastOrder | null>(null);
  const [openOrder, mealSheet] = useOpenSavedMeal(restaurants);
  const [naming, setNaming] = useState<PastOrder | null>(null);
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const noticeId = useRef(0);
  const closeNotice = useCallback(() => setNotice(null), []);
  const closeMenu = useCallback(() => setMenu(null), []);
  const dots = useCarouselPage();
  const recent = [...orders].sort((a, b) => b.placedAt - a.placedAt).slice(0, 5);

  const say = (text: string, undo?: () => void) => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, text, undo });
  };
  // Copies the order into the cart. A different restaurant asks first, as anywhere else.
  const addToCart = (order: PastOrder, then: (undo: () => void) => void) => {
    const added = copyItems(order.items);
    const before = items;
    setMenu(null);
    requestAddItems(added, ({ replaced }) => {
      dismissLastAddedPreview();
      then(() => changeItems((current) => {
        const rest = current.filter((item) => !added.some((other) => other.id === item.id));
        return replaced ? restoreOrder(rest, before) : rest;
      }));
    }, "This order");
  };
  const add = (order: PastOrder) => addToCart(order, (undo) => say(`${orderPlaceName(order.items, restaurants)} order added`, undo));
  const customize = (order: PastOrder) => addToCart(order, () => router.push("/cart"));
  const save = (order: PastOrder) => {
    const match = findMatchingMeal(meals, order.items);
    if (match) {
      setMenu(null);
      say(`Already saved as ${match.name}`);
    } else {
      setMenu(null);
      setNaming(order);
    }
  };

  if (!recent.length) return notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null;

  const seeAll = () => { requestSavedTab("history"); router.push("/saved"); };

  return (
    <section className="native-home-reveal mt-8">
      <div className="flex h-11 items-center justify-between px-0.5">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Recent orders</h2>
        <button type="button" onClick={seeAll} className="flex h-11 items-center text-[15px] font-semibold text-accent-strong focus-ring">See all</button>
      </div>
      <div className="native-home-carousel" aria-label="Recent orders" onScroll={dots.onScroll}>
        {recent.map((order) => (
          <MealCard
            key={order.id} title={orderPlaceName(order.items, restaurants)} items={order.items} restaurants={restaurants}
            place={`${formatOrderDate(order.placedAt)} · ${countLabel(itemCount(order.items))}`}
            variant="order" className="w-[320px] shrink-0 snap-start shadow-elev-2" coverHeight="180px"
            onOpen={() => openOrder(order)}
            onMenu={() => setMenu(order)}
            onAdd={() => add(order)}
          />
        ))}
      </div>
      <CarouselDots count={recent.length} page={dots.page} />
      {menu ? (
        <ActionSheet
          title={orderPlaceName(menu.items, restaurants)}
          subtitle={`${formatOrderDate(menu.placedAt)} · ${countLabel(itemCount(menu.items))}`}
          onClose={closeMenu}
          actions={[
            { label: "Save as meal", icon: Bookmark, onSelect: () => save(menu) },
            { label: "Edit", icon: Pencil, onSelect: () => customize(menu) },
          ]}
        />
      ) : null}
      {naming ? (
        <SavedMealNameSheet
          title="Save as a meal"
          detail={orderItemNames(naming.items)}
          initialName={orderPlaceName(naming.items, restaurants)}
          submitLabel="Save"
          onClose={() => setNaming(null)}
          onSubmit={(name) => { setNaming(null); updateMeals((current) => [...current, createMeal(name, naming.items)]); say(`${name} saved`); }}
        />
      ) : null}
      {notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null}
      {mealSheet}
    </section>
  );
}
