"use client";
import Link from "@/components/native/NativeLink";
import { useCallback, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Ellipsis, Eye, Plus, Trash2 } from "lucide-react";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import OrderClearSheet from "@/components/native/order/OrderClearSheet";
import OrderSavePreview from "@/components/native/order/OrderSavePreview";
import SavedMealNameSheet from "@/components/native/saved/SavedMealNameSheet";
import SavedSheet from "@/components/native/saved/SavedSheet";
import { card, row } from "@/components/native/saved/savedStyles";
import { useSavedLibrary } from "@/hooks/useHomeCollections";
import { useMealEditActions } from "@/hooks/useMealEditActions";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { buildCalorieSegments } from "@/components/nutrition/macroSegments";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import { createOrder, findMatchingMeal, restoreOrder } from "@/lib/native/orderWorkspace";
import { countLabel, createMeal, itemCount } from "@/lib/native/savedLibrary";
import { formatCoveredMacro } from "@/lib/nutrition";
import { useCart } from "@/stores/cartStore";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { orderPhotos, orderPlaceName } from "./orderPresentation";

const MACROS = [["protein", "Protein"], ["carbs", "Carbs"], ["totalFat", "Fat"]] as const;

const SWIPE_OPEN = 96;

// The order in progress: big calories, the macro split, and the two things
// people do next (Save meal, Finish order). The rest sits behind the 3 dots,
// and swiping the card left shows Clear, like a row in Mail.
export default function CurrentOrderCard({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const router = useRouter();
  const { items, clearCart, changeItems } = useCart();
  const { meals, updateMeals, updateOrders } = useSavedLibrary();
  const mealEdit = useMealEditActions();
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);
  const [overlay, setOverlay] = useState<"menu" | "clear" | "save" | null>(null);
  const close = useCallback(() => setOverlay(null), []);
  const [offset, setOffset] = useState(0);
  const drag = useRef<{ x: number; y: number; start: number; axis?: "x" | "y" } | null>(null);
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);
  const toast = notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null;
  if (!items.length && !mealEdit.edit) return toast;
  // Mid-edit of a saved meal, the card leads back to it instead.
  if (mealEdit.edit) return (
    <section className="native-home-reveal mt-4">
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Editing a meal</h2>
      <article className="flex flex-col gap-3 rounded-3xl border border-black/8 bg-white p-4 shadow-elev-2 dark:border-hairline dark:bg-surface-card">
        <Link href="/cart" className="active:opacity-80 focus-ring">
          <span className="font-heading block truncate text-lg font-bold tracking-[-0.02em]">{mealEdit.edit.name}</span>
          <span className="block text-[13px] text-slate-500 dark:text-slate-400">{countLabel(itemCount(items))} · not saved yet</span>
        </Link>
        <div className="flex gap-2.5">
          <button type="button" onClick={mealEdit.cancel} className="flex h-[46px] flex-1 cursor-pointer items-center justify-center rounded-[15px] border border-black/10 bg-white text-[15px] font-bold text-slate-700 active:bg-slate-50 focus-ring dark:bg-surface-card dark:text-slate-200">Cancel</button>
          <Link href="/cart" className="flex h-[46px] flex-1 items-center justify-center rounded-[15px] bg-accent-strong text-[15px] font-bold text-white active:opacity-80 focus-ring">Keep editing</Link>
        </div>
      </article>
    </section>
  );

  const ids = [...new Set(items.map((item) => item.restaurantId))];
  const logo = ids.length === 1 ? restaurants.find((r) => r.id === ids[0])?.logo : undefined;
  const place = orderPlaceName(items, restaurants);
  const coverage = buildCartNutritionCoverage(items);
  const { totals } = coverage;
  const segments = buildCalorieSegments({ protein: totals.protein || 0, carbs: totals.carbs || 0, fat: totals.totalFat || 0 });
  const savedMeal = findMatchingMeal(meals, items);
  const say = (text: string, undo?: () => void) => {
    setNotice({ id: Date.now(), text, undo });
  };
  const clear = () => {
    close();
    setOffset(0);
    const previous = items;
    clearCart();
    say("Order cleared", () => changeItems((current) => restoreOrder(current, previous)));
  };
  const save = () => {
    close();
    if (savedMeal) say(`Already saved as ${savedMeal.name}`);
    else setOverlay("save");
  };
  const finish = () => {
    close();
    const previous = items;
    const order = createOrder(items);
    updateOrders((current) => [...current, order]);
    clearCart();
    say("Logged to History", () => {
      updateOrders((current) => current.filter((o) => o.id !== order.id));
      changeItems((current) => restoreOrder(current, previous));
    });
  };

  const onPointerDown = (e: PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, start: offset };
    moved.current = false;
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis && Math.hypot(dx, dy) > 8) d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (d.axis !== "x") return;
    moved.current = true;
    setDragging(true);
    const next = d.start + dx;
    // Rubber band past the Clear button and to the right of rest.
    setOffset(next > 0 ? next / 4 : next < -SWIPE_OPEN ? -SWIPE_OPEN + (next + SWIPE_OPEN) / 4 : next);
  };
  const onPointerEnd = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (d?.axis === "x") setOffset((o) => (o < -SWIPE_OPEN / 2 ? -SWIPE_OPEN : 0));
  };
  // A swipe, or a tap while Clear shows, shouldn't also open the order.
  const onClickCapture = (e: MouseEvent) => {
    if (moved.current || offset !== 0) {
      e.preventDefault();
      e.stopPropagation();
      if (!moved.current) setOffset(0);
      moved.current = false;
    }
  };
  const menuActions = [
    { label: "View order", Icon: Eye, run: () => { close(); router.push("/cart"); } },
    ...(ids.length === 1 ? [{ label: `Add more from ${place}`, Icon: Plus, run: () => { close(); router.push(`/restaurant/${ids[0]}`); } }] : []),
    { label: savedMeal ? "Saved to Meals" : "Save meal", Icon: Bookmark, run: save },
    { label: "Finish order", Icon: Check, run: finish },
    { label: "Clear order", Icon: Trash2, run: () => setOverlay("clear") },
  ];

  return (
    <section className="native-home-reveal mt-4">
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Your meal</h2>
      <div className="relative">
        <button type="button" onClick={clear} aria-hidden={offset === 0} tabIndex={offset === 0 ? -1 : 0} style={{ width: Math.max(0, -offset) + 24, opacity: offset < 0 ? 1 : 0 }} className="absolute inset-y-0 right-0 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-3xl bg-error pl-6 text-[13px] font-bold text-white focus-ring">
          <Trash2 size={20} strokeWidth={2.3} aria-hidden="true" />Clear
        </button>
        <article
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onClickCapture={onClickCapture}
          style={{ transform: `translateX(${offset}px)`, transition: dragging ? "none" : "transform 260ms cubic-bezier(.2,.8,.2,1)", touchAction: "pan-y" }}
          className="relative flex flex-col gap-3.5 rounded-3xl border border-black/8 bg-white p-4 shadow-elev-2 dark:border-hairline dark:bg-surface-card"
        >
          <div className="flex items-center gap-2">
            <Link href="/cart" className="flex min-w-0 flex-1 items-center gap-2 active:opacity-80 focus-ring">
              {logo ? <NativeRestaurantLogo src={logo} size={28} /> : null}
              <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{place} · {countLabel(itemCount(items))}</span>
              <span className="flex gap-1" aria-hidden="true">
                {orderPhotos(items).map((item) => (
                  <RestaurantItemImage key={item.id} src={item.image} alt="" imagePresentation={item.imagePresentation} fallbackClassName="object-cover" containerClassName="size-[34px] overflow-hidden rounded-[10px] bg-slate-100" />
                ))}
              </span>
            </Link>
            <button type="button" aria-label="More meal actions" aria-haspopup="dialog" onClick={() => setOverlay("menu")} className="-mr-1.5 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 active:bg-slate-100 dark:text-slate-400 dark:active:bg-surface-hover focus-ring">
              <Ellipsis size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
          <Link href="/cart" aria-label="View order" className="flex flex-col gap-3.5 active:opacity-80 focus-ring">
            <p className="flex items-baseline gap-2">
              <span className="font-heading text-[44px] font-bold leading-none tracking-[-0.03em] tabular-nums">{formatCoveredMacro("calories", totals.calories, coverage.coverage.calories)}</span>
              <span className="text-base text-slate-500 dark:text-slate-400">calories</span>
            </p>
            <span className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100 dark:bg-surface-hover" aria-label={segments.map((s) => `${s.roundedPercent}% ${s.label.toLowerCase()}`).join(", ")}>
              {segments.map((segment) => <span key={segment.label} className={segment.color} style={{ width: `${segment.percent}%` }} />)}
            </span>
            <span className="grid grid-cols-3">
              {MACROS.map(([key, label]) => (
                <span key={key} className="min-w-0 text-center">
                  <span className={`block font-heading text-xl font-bold leading-tight tracking-[-0.02em] tabular-nums ${macroColorTokens[key].valueClassName}`}>{formatCoveredMacro(key, totals[key], coverage.coverage[key])}</span>
                  <span className="mt-0.5 block text-[13px] text-slate-500 dark:text-slate-400">{label}</span>
                </span>
              ))}
            </span>
          </Link>
          <div className="flex gap-2.5">
            <button type="button" onClick={save} className={`flex h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-[15px] border border-black/10 bg-white text-[15px] font-bold active:bg-slate-50 focus-ring dark:bg-surface-card dark:active:bg-surface-hover ${savedMeal ? "text-accent-strong" : "text-slate-700 dark:text-slate-200"}`}>
              <Bookmark size={17} strokeWidth={2.4} fill={savedMeal ? "currentColor" : "none"} aria-hidden="true" />{savedMeal ? "Saved" : "Save meal"}
            </button>
            <button type="button" onClick={finish} className="flex h-[46px] flex-1 cursor-pointer items-center justify-center rounded-[15px] bg-accent-strong text-[15px] font-bold text-white active:opacity-80 focus-ring">Finish order</button>
          </div>
        </article>
      </div>
      {overlay === "menu" ? (
        <SavedSheet titleId="home-meal-menu-title" onClose={close}>
          <div className="min-h-0 overflow-y-auto px-5 pb-[max(2rem,var(--safe-area-bottom))]">
            <h2 id="home-meal-menu-title" className="py-4 font-heading text-lg font-bold leading-[25px] tracking-[-0.02em]">Your meal</h2>
            <ul className={`overflow-hidden rounded-3xl ${card}`}>
              {menuActions.map(({ label, Icon, run }) => (
                <li key={label} className={row}>
                  <button type="button" onClick={run} className={`flex h-[50px] w-full cursor-pointer items-center gap-3.5 px-[18px] text-left text-base font-medium active:bg-slate-50 dark:active:bg-surface-hover focus-ring ${label === "Clear order" ? "text-error dark:text-red-400" : ""}`}>
                    <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </SavedSheet>
      ) : null}
      {overlay === "clear" ? <OrderClearSheet count={itemCount(items)} onClear={clear} onClose={close} /> : null}
      {overlay === "save" ? (
        <SavedMealNameSheet title="Save as a meal" preview={<OrderSavePreview items={items} restaurants={restaurants} />} note="Your order stays open." submitLabel="Save meal" onSubmit={(name) => { close(); updateMeals((current) => [...current, createMeal(name, items)]); say(`${name} saved to Meals`); }} onClose={close} />
      ) : null}
      {toast}
    </section>
  );
}
