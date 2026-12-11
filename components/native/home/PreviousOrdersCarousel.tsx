"use client";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import PastOrderSheet from "@/components/native/saved/PastOrderSheet";
import SavedMealNameSheet from "@/components/native/saved/SavedMealNameSheet";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { useSavedLibrary } from "@/hooks/useHomeCollections";
import { buildCartMacroTotals, hasPartialCartNutritionData } from "@/lib/cart/nutrition";
import type { PastOrder } from "@/lib/native/homeCollections";
import { requestSavedTab } from "@/lib/native/savedTabRequest";
import { findMatchingMeal, restoreOrder } from "@/lib/native/orderWorkspace";
import { copyItems, createMeal } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import HomeMacroRow from "./HomeMacroRow";
import { formatOrderDate, orderItemNames, orderPhotos, orderPlaceName } from "./orderPresentation";

const SHOWN = 3;

export default function PreviousOrdersCarousel({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const router = useRouter();
  const { orders, meals, updateMeals } = useSavedLibrary();
  const { items, changeItems, dismissLastAddedPreview } = useCart();
  const { requestAddItems } = useCartAddConfirmation();
  const [viewing, setViewing] = useState<PastOrder | null>(null);
  const [naming, setNaming] = useState<PastOrder | null>(null);
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const noticeId = useRef(0);
  const closeNotice = useCallback(() => setNotice(null), []);
  const closeViewing = useCallback(() => setViewing(null), []);
  const recent = [...orders].sort((a, b) => b.placedAt - a.placedAt).slice(0, 8);

  const say = (text: string, undo?: () => void) => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, text, undo });
  };
  // Copies the order into the cart. A different restaurant asks first, as anywhere else.
  const addToCart = (order: PastOrder, then: (undo: () => void) => void) => {
    const added = copyItems(order.items);
    const before = items;
    setViewing(null);
    requestAddItems(added, ({ replaced }) => {
      dismissLastAddedPreview();
      then(() => changeItems((current) => {
        const rest = current.filter((item) => !added.some((other) => other.id === item.id));
        return replaced ? restoreOrder(rest, before) : rest;
      }));
    });
  };
  const add = (order: PastOrder) => addToCart(order, (undo) => say(`${orderPlaceName(order.items, restaurants)} order added`, undo));
  const customize = (order: PastOrder) => addToCart(order, () => router.push("/cart"));
  const save = (order: PastOrder) => {
    const match = findMatchingMeal(meals, order.items);
    if (match) {
      setViewing(null);
      say(`Already saved as ${match.name}`);
    } else {
      setViewing(null);
      setNaming(order);
    }
  };

  if (!recent.length) return notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null;

  const seeAll = () => { requestSavedTab("history"); router.push("/saved"); };

  return (
    <section className="native-home-reveal mt-5">
      <div className="flex h-11 items-center justify-between px-0.5">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Previous orders</h2>
        {orders.length > SHOWN ? <button type="button" onClick={seeAll} className="flex h-11 items-center text-[15px] font-semibold text-accent-strong focus-ring">See all</button> : null}
      </div>
      <div className="flex flex-col gap-2" aria-label="Previous orders">
        {recent.slice(0, SHOWN).map((order) => {
          const ids = [...new Set(order.items.map((item) => item.restaurantId))];
          const logo = ids.length === 1 ? restaurants.find((r) => r.id === ids[0])?.logo : undefined;
          const photos = orderPhotos(order.items);
          return (
            <button key={order.id} type="button" onClick={() => setViewing(order)} aria-label={`View ${orderPlaceName(order.items, restaurants)} order from ${formatOrderDate(order.placedAt)}`} className="w-full cursor-pointer rounded-[22px] border border-black/8 bg-white px-3.5 pb-3.5 pt-3 text-left shadow-elev-2 active:scale-[.99] motion-reduce:active:scale-100 focus-ring dark:border-hairline dark:bg-surface-card">
              <span className="flex h-10 items-center gap-2.5">
                {logo ? <NativeRestaurantLogo src={logo} size={38} /> : null}
                <span className="font-heading min-w-0 flex-1 truncate text-[18px] font-bold leading-6 tracking-[-0.02em]">{orderPlaceName(order.items, restaurants)}</span>
                <span className="shrink-0 text-[13px] text-slate-500 dark:text-slate-400">{formatOrderDate(order.placedAt)}</span>
              </span>
              <span className="mt-2 flex items-center gap-3">
                <span className="line-clamp-2 min-w-0 flex-1 text-[13.5px] font-medium leading-[18px] text-slate-500 dark:text-slate-400">{orderItemNames(order.items)}</span>
                {photos.length ? (
                  <span className="flex shrink-0" aria-hidden="true">
                    {photos.map((item, index) => (
                      <span key={item.id} className={`relative ${index ? "-ml-3" : ""}`} style={{ zIndex: photos.length - index }}>
                        <RestaurantItemImage src={item.image} alt="" imagePresentation={item.imagePresentation} fallbackClassName="object-cover" containerClassName="size-[38px] overflow-hidden rounded-xl border-2 border-white bg-slate-100 shadow-[0_1px_3px_rgba(15,23,42,.12)]" />
                      </span>
                    ))}
                  </span>
                ) : null}
              </span>
              <span className="mt-2.5 block"><HomeMacroRow align="start" totals={buildCartMacroTotals(order.items)} approximate={hasPartialCartNutritionData(order.items)} /></span>
            </button>
          );
        })}
      </div>
      {viewing ? (
        <PastOrderSheet
          order={viewing}
          restaurants={restaurants}
          onAdd={() => add(viewing)}
          onEdit={() => customize(viewing)}
          onSave={() => save(viewing)}
          onClose={closeViewing}
        />
      ) : null}
      {naming ? (
        <SavedMealNameSheet
          title="Save as a meal"
          detail={orderItemNames(naming.items)}
          initialName={orderPlaceName(naming.items, restaurants)}
          submitLabel="Save"
          onClose={() => setNaming(null)}
          onSubmit={(name) => { setNaming(null); updateMeals((current) => [...current, createMeal(name, naming.items)]); say(`${name} saved to Meals`); }}
        />
      ) : null}
      {notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null}
    </section>
  );
}
