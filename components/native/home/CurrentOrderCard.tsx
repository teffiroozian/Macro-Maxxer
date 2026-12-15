"use client";
import Link from "@/components/native/NativeLink";
import { useCallback, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { hapticLight, hapticWarning } from "@/lib/native/haptics";
import { Bookmark, Trash2 } from "lucide-react";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import OrderClearSheet from "@/components/native/order/OrderClearSheet";
import OrderSavePreview from "@/components/native/order/OrderSavePreview";
import SavedMealNameSheet from "@/components/native/saved/SavedMealNameSheet";
import { useSavedLibrary } from "@/hooks/useHomeCollections";
import { useMealEditActions } from "@/hooks/useMealEditActions";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { MacroTotal } from "@/components/native/kit/MacroDisplay";
import Button, { kitButtonClass } from "@/components/native/kit/Button";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import { createOrder, findMatchingMeal, restoreOrder } from "@/lib/native/orderWorkspace";
import { countLabel, createMeal, itemCount } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { orderPhotos, orderPlaceName } from "./orderPresentation";

const SWIPE_OPEN = 96;
// Past this share of the card's width, letting go clears the order (Mail's full swipe).
const FULL_SWIPE = 0.55;
const SPRING = "transform 420ms cubic-bezier(.22,1.2,.36,1)";

// The order in progress: big calories, the macro split, and the two things
// people do next (Save meal, Finish order). Swiping the card left shows Clear,
// like a row in Mail; a long swipe clears it. No 3 dots: tapping opens the
// order and the buttons cover the rest (Tef, 2026-12-14).
export default function CurrentOrderCard({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const { items, clearCart, changeItems } = useCart();
  const { meals, updateMeals, updateOrders } = useSavedLibrary();
  const mealEdit = useMealEditActions();
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);
  const [overlay, setOverlay] = useState<"clear" | "save" | null>(null);
  const close = useCallback(() => setOverlay(null), []);
  // Open (Clear showing) or shut; the finger itself moves the card through the DOM, no re-render per frame.
  const [open, setOpen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const clearRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; start: number; axis?: "x" | "y"; offset: number; lastX: number; lastT: number; v: number; armed: boolean } | null>(null);
  const moved = useRef(false);
  const toast = notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null;
  if (!items.length && !mealEdit.edit) return toast;
  // Mid-edit of a saved meal, the card leads back to it instead.
  const editHref = items[0]?.restaurantId ? `/restaurant/${items[0].restaurantId}` : "/cart";
  if (mealEdit.edit) return (
    <section className="native-home-reveal mt-4">
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Editing a meal</h2>
      <article className="flex flex-col gap-3 rounded-3xl border border-black/8 bg-white p-4 shadow-elev-2 dark:border-hairline dark:bg-surface-card">
        <Link href={editHref} className="active:opacity-80 focus-ring">
          <span className="font-heading block truncate text-lg font-bold tracking-[-0.02em]">{mealEdit.edit.name}</span>
          <span className="block text-[13px] text-slate-500 dark:text-slate-400">{countLabel(itemCount(items))} · not saved yet</span>
        </Link>
        <div className="flex gap-2.5">
          <Button kind="secondary" size="m" onClick={mealEdit.cancel} className="flex-1">Cancel</Button>
          <Link href={editHref} className={`flex-1 ${kitButtonClass()}`}>Keep editing</Link>
        </div>
      </article>
    </section>
  );

  const ids = [...new Set(items.map((item) => item.restaurantId))];
  const logo = ids.length === 1 ? restaurants.find((r) => r.id === ids[0])?.logo : undefined;
  const place = orderPlaceName(items, restaurants);
  const coverage = buildCartNutritionCoverage(items);
  const { totals } = coverage;
  const savedMeal = findMatchingMeal(meals, items);
  const say = (text: string, undo?: () => void) => {
    setNotice({ id: Date.now(), text, undo });
  };
  const clear = () => {
    close();
    setOpen(false);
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
    say("Logged to Recents", () => {
      updateOrders((current) => current.filter((o) => o.id !== order.id));
      changeItems((current) => restoreOrder(current, previous));
    });
  };

  const paint = (x: number, animate: boolean) => {
    const card = cardRef.current;
    const button = clearRef.current;
    if (card) {
      card.style.transition = animate ? SPRING : "none";
      card.style.transform = `translateX(${x}px)`;
    }
    if (button) {
      const reveal = Math.min(1, Math.max(0, -x / SWIPE_OPEN));
      button.style.transition = animate ? "width 420ms cubic-bezier(.22,1.2,.36,1), opacity 200ms" : "none";
      button.style.width = `${Math.max(0, -x) + 24}px`;
      button.style.opacity = x < 0 ? "1" : "0";
      const icon = button.firstElementChild as HTMLElement | null;
      if (icon) { icon.style.transition = button.style.transition; icon.style.transform = `scale(${0.6 + 0.4 * reveal})`; icon.style.opacity = String(reveal); }
    }
  };
  const settle = (to: "open" | "shut") => { setOpen(to === "open"); paint(to === "open" ? -SWIPE_OPEN : 0, true); };

  const onPointerDown = (e: PointerEvent) => {
    const start = open ? -SWIPE_OPEN : 0;
    drag.current = { x: e.clientX, y: e.clientY, start, offset: start, lastX: e.clientX, lastT: e.timeStamp, v: 0, armed: false };
    moved.current = false;
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis && Math.hypot(dx, dy) > 6) d.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
    if (d.axis !== "x") return;
    moved.current = true;
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = 0.8 * ((e.clientX - d.lastX) / dt) + 0.2 * d.v;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    const width = cardRef.current?.offsetWidth ?? 340;
    const next = d.start + dx;
    // Free to the left (a long swipe clears), a soft rubber band to the right of rest.
    d.offset = next > 0 ? Math.sqrt(next) * 4 : Math.max(next, -width);
    paint(d.offset, false);
    const armed = -d.offset > width * FULL_SWIPE;
    if (armed !== d.armed) { d.armed = armed; if (armed) hapticWarning(); else hapticLight(); }
  };
  const onPointerEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.axis !== "x") return;
    const width = cardRef.current?.offsetWidth ?? 340;
    if (d.armed || (d.v < -1.6 && -d.offset > SWIPE_OPEN)) {
      paint(-width - 24, true);
      window.setTimeout(clear, 220);
      return;
    }
    // A flick decides by direction, a slow drag by how far it went.
    if (d.v < -0.4) settle("open");
    else if (d.v > 0.4) settle("shut");
    else settle(d.offset < -SWIPE_OPEN / 2 ? "open" : "shut");
  };
  // A swipe, or a tap while Clear shows, shouldn't also open the order.
  const onClickCapture = (e: MouseEvent) => {
    if (moved.current || open) {
      e.preventDefault();
      e.stopPropagation();
      if (!moved.current) settle("shut");
      moved.current = false;
    }
  };

  return (
    <section className="native-home-reveal mt-4">
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Your meal</h2>
      <div className="relative">
        <button ref={clearRef} type="button" onClick={clear} aria-hidden={!open} tabIndex={open ? 0 : -1} style={{ width: 24, opacity: 0 }} className="absolute inset-y-0 right-0 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl bg-error pl-6 text-[13px] font-bold text-white focus-ring">
          <span className="flex flex-col items-center gap-1"><Trash2 size={20} strokeWidth={2.3} aria-hidden="true" />Clear</span>
        </button>
        <article
          ref={cardRef}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onClickCapture={onClickCapture}
          style={{ touchAction: "pan-y" }}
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
          </div>
          <Link href="/cart" aria-label="View order" className="flex flex-col gap-3.5 active:opacity-80 focus-ring">
            <MacroTotal values={totals} coverage={coverage.coverage} />
          </Link>
          <div className="flex gap-2.5">
            <Button kind="secondary" size="m" onClick={save} className={`flex-1 gap-2 ${savedMeal ? "!text-accent-strong" : ""}`}>
              <Bookmark size={17} strokeWidth={2.4} fill={savedMeal ? "currentColor" : "none"} aria-hidden="true" />{savedMeal ? "Saved" : "Save meal"}
            </Button>
            <Button size="m" onClick={finish} className="flex-1">Finish order</Button>
          </div>
        </article>
      </div>
      {overlay === "clear" ? <OrderClearSheet count={itemCount(items)} onClear={clear} onClose={close} /> : null}
      {overlay === "save" ? (
        <SavedMealNameSheet title="Save as a meal" preview={<OrderSavePreview items={items} restaurants={restaurants} />} note="Your order stays open." submitLabel="Save meal" onSubmit={(name) => { close(); updateMeals((current) => [...current, createMeal(name, items)]); say(`${name} saved`); }} onClose={close} />
      ) : null}
      {toast}
    </section>
  );
}
