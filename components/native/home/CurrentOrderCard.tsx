"use client";
import Link from "@/components/native/NativeLink";
import { useCallback, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import OrderClearSheet from "@/components/native/order/OrderClearSheet";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { buildCalorieSegments } from "@/components/nutrition/macroSegments";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import { restoreOrder } from "@/lib/native/orderWorkspace";
import { countLabel, itemCount } from "@/lib/native/savedLibrary";
import { formatCoveredMacro } from "@/lib/nutrition";
import { useCart } from "@/stores/cartStore";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { orderPhotos, orderPlaceName } from "./orderPresentation";

const MACROS = [["protein", "Protein"], ["carbs", "Carbs"], ["totalFat", "Fat"]] as const;

// The order in progress: big calories, the macro split, and two ways out.
// Save and Finish live on the Order page, so Home only clears or opens it.
export default function CurrentOrderCard({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const { items, clearCart, changeItems } = useCart();
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const noticeId = useRef(0);
  const closeNotice = useCallback(() => setNotice(null), []);
  // Clear asks first, in the same sheet the Order page uses.
  const [confirming, setConfirming] = useState(false);
  const closeConfirm = useCallback(() => setConfirming(false), []);
  const toast = notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null;
  if (!items.length) return toast;

  const ids = [...new Set(items.map((item) => item.restaurantId))];
  const logo = ids.length === 1 ? restaurants.find((r) => r.id === ids[0])?.logo : undefined;
  const coverage = buildCartNutritionCoverage(items);
  const { totals } = coverage;
  const segments = buildCalorieSegments({ protein: totals.protein || 0, carbs: totals.carbs || 0, fat: totals.totalFat || 0 });
  const clear = () => {
    setConfirming(false);
    const previous = items;
    clearCart();
    noticeId.current += 1;
    setNotice({ id: noticeId.current, text: "Order cleared", undo: () => changeItems((current) => restoreOrder(current, previous)) });
  };

  return (
    <section className="native-home-reveal mt-4">
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Your meal</h2>
      <article className="flex flex-col gap-3.5 rounded-3xl border border-black/8 bg-white p-4 shadow-elev-2 dark:border-hairline dark:bg-surface-card">
        <Link href="/cart" className="flex items-center gap-2 active:opacity-80 focus-ring">
          {logo ? <NativeRestaurantLogo src={logo} size={28} /> : null}
          <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{orderPlaceName(items, restaurants)} · {countLabel(itemCount(items))}</span>
          <span className="flex gap-1" aria-hidden="true">
            {orderPhotos(items).map((item) => (
              <RestaurantItemImage key={item.id} src={item.image} alt="" imagePresentation={item.imagePresentation} fallbackClassName="object-cover" containerClassName="size-[34px] overflow-hidden rounded-[10px] bg-slate-100" />
            ))}
          </span>
          <ChevronRight size={16} strokeWidth={2.4} className="text-slate-400" aria-hidden="true" />
        </Link>
        <p className="flex items-baseline gap-2">
          <span className="font-heading text-[44px] font-bold leading-none tracking-[-0.03em] tabular-nums">{formatCoveredMacro("calories", totals.calories, coverage.coverage.calories)}</span>
          <span className="text-base text-slate-500 dark:text-slate-400">calories</span>
        </p>
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100 dark:bg-surface-hover" aria-label={segments.map((s) => `${s.roundedPercent}% ${s.label.toLowerCase()}`).join(", ")}>
          {segments.map((segment) => <span key={segment.label} className={segment.color} style={{ width: `${segment.percent}%` }} />)}
        </div>
        <div className="grid grid-cols-3">
          {MACROS.map(([key, label]) => (
            <div key={key} className="min-w-0 text-center">
              <p className={`font-heading text-xl font-bold leading-tight tracking-[-0.02em] tabular-nums ${macroColorTokens[key].valueClassName}`}>{formatCoveredMacro(key, totals[key], coverage.coverage[key])}</p>
              <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          ))}
        </div>
        <div className="flex gap-2.5">
          <button type="button" onClick={() => setConfirming(true)} className="flex h-[46px] w-[110px] shrink-0 cursor-pointer items-center justify-center rounded-[15px] border border-black/10 bg-white text-[15px] font-bold text-slate-600 active:bg-slate-50 focus-ring dark:bg-surface-card dark:text-slate-300 dark:active:bg-surface-hover">Clear</button>
          <Link href="/cart" className="flex h-[46px] flex-1 items-center justify-center gap-1.5 rounded-[15px] bg-accent-strong text-[15px] font-bold text-white active:opacity-80 focus-ring">
            View order<ChevronRight size={16} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
      </article>
      {confirming ? <OrderClearSheet count={itemCount(items)} onClear={clear} onClose={closeConfirm} /> : null}
      {toast}
    </section>
  );
}
