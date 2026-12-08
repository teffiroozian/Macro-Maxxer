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
import { findMatchingMeal, restoreOrder } from "@/lib/native/orderWorkspace";
import { copyItems, createMeal } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import HomeMacroRow from "./HomeMacroRow";
import { formatOrderDate, orderItemNames, orderPhotos, orderPlaceName } from "./orderPresentation";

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

  return (
    <section className="native-home-reveal mt-5">
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900">Previous orders</h2>
      <div className="native-home-carousel" aria-label="Previous orders">
        {recent.map((order) => {
          const ids = [...new Set(order.items.map((item) => item.restaurantId))];
          const logo = ids.length === 1 ? restaurants.find((r) => r.id === ids[0])?.logo : undefined;
          return (
            <button key={order.id} type="button" onClick={() => setViewing(order)} aria-label={`View ${orderPlaceName(order.items, restaurants)} order from ${formatOrderDate(order.placedAt)}`} className="w-[312px] max-w-full shrink-0 cursor-pointer snap-start rounded-3xl border border-black/8 bg-white px-4 pb-4 pt-3.5 text-left shadow-elev-2 active:scale-[.98] motion-reduce:active:scale-100 focus-ring">
              <span className="flex h-[30px] items-center gap-2">
                {logo ? <NativeRestaurantLogo src={logo} size={28} /> : null}
                <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{orderPlaceName(order.items, restaurants)}</span>
                <span className="shrink-0 text-[13px] text-slate-500">{formatOrderDate(order.placedAt)}</span>
              </span>
              <span className="mt-2.5 block truncate text-sm font-semibold leading-[19px]">{orderItemNames(order.items)}</span>
              <span className="mt-2 flex h-14 gap-1.5" aria-hidden="true">
                {orderPhotos(order.items).map((item) => (
                  <RestaurantItemImage key={item.id} src={item.image} alt="" imagePresentation={item.imagePresentation} fallbackClassName="object-cover" containerClassName="size-14 overflow-hidden rounded-2xl bg-slate-100" />
                ))}
              </span>
              <span className="mt-3.5 block"><HomeMacroRow totals={buildCartMacroTotals(order.items)} approximate={hasPartialCartNutritionData(order.items)} /></span>
              <span className="mt-3.5 flex h-10 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-900" aria-hidden="true">View order</span>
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
