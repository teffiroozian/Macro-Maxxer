"use client";
import { useEffect, useRef, useState } from "react";
import { Bookmark, Pencil, Plus } from "lucide-react";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { NativeMacroLine } from "@/components/native/item/NativeChoiceLayout";
import MacroTotalRow from "@/components/native/nutrition/MacroTotalRow";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import Dialog from "@/components/ui/Dialog";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCartItemImagePresentation } from "@/lib/cart/cartItemLookup";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import { countLabel, itemCount } from "@/lib/native/savedLibrary";
import type { PastOrder } from "@/lib/native/homeCollections";
import type { CartItem } from "@/types/cart";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { formatOrderDate, orderPlaceName } from "./orderPresentation";

const secondary = "flex h-[50px] flex-1 cursor-pointer items-center justify-center gap-[7px] rounded-[25px] bg-accent-soft text-[15px] font-bold text-accent-strong active:opacity-70 focus-ring";

// A past order, laid out like the order bar inside a restaurant: logo and count
// on top, the date where Hide sits there, items, the totals, then the actions.
// Every action covers the whole order.
export default function PreviousOrderSheet({ order, restaurants, onAdd, onCustomize, onSave, onClose }: {
  order: PastOrder;
  restaurants: RestaurantIndexEntry[];
  onAdd: () => void;
  onCustomize: () => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const ids = [...new Set(order.items.map((item) => item.restaurantId))];
  const logo = ids.length === 1 ? restaurants.find((r) => r.id === ids[0])?.logo : undefined;
  const placed = new Date(order.placedAt);
  const time = placed.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  return (
    <Dialog
      onClose={onClose}
      titleId="previous-order-title"
      initialFocusRef={addRef}
      presentation="bottom-sheet"
      panelClassName={`!flex max-h-[92%] max-w-2xl flex-col !rounded-t-[32px] !bg-white !p-0 text-slate-900 transition-transform duration-[250ms] ease-out motion-reduce:transition-none ${shown ? "translate-y-0" : "translate-y-full"}`}
    >
      <div className="flex h-[22px] shrink-0 items-end justify-center" aria-hidden="true"><span className="h-[5px] w-9 rounded-full bg-slate-300" /></div>
      <header className="shrink-0 px-5 pt-3.5">
        {logo ? <span className="flex"><NativeRestaurantLogo src={logo} size={52} /></span> : null}
        <div className="mt-2.5 flex items-baseline gap-2.5">
          <h2 id="previous-order-title" className="min-w-0 flex-1 font-heading text-2xl font-bold tracking-[-0.02em]">{countLabel(itemCount(order.items))}</h2>
          <time dateTime={placed.toISOString()} className="shrink-0 text-[15px] font-bold text-accent-strong">{formatOrderDate(order.placedAt)}</time>
        </div>
        <p className="mt-0.5 text-sm text-slate-500">{orderPlaceName(order.items, restaurants)} · ordered at {time}</p>
      </header>
      <ul aria-label="In this order" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1">
        {order.items.map((item) => <Row key={item.id} item={item} />)}
      </ul>
      <div className="shrink-0 px-5 pb-[max(1.25rem,var(--safe-area-bottom))]">
        <div className="h-px bg-[#eef2f6]" />
        <div className="pb-4 pt-2"><MacroTotalRow result={buildCartNutritionCoverage(order.items)} /></div>
        <div className="flex gap-2.5">
          <button type="button" onClick={onCustomize} className={secondary}><Pencil size={16} strokeWidth={2.4} aria-hidden="true" />Customize</button>
          <button type="button" onClick={onSave} className={secondary}><Bookmark size={16} strokeWidth={2.4} aria-hidden="true" />Save meal</button>
        </div>
        <button ref={addRef} type="button" onClick={onAdd} className="mt-2.5 flex h-14 w-full cursor-pointer items-center justify-center gap-[7px] rounded-[28px] bg-accent-strong text-[17px] font-bold text-white shadow-elev-brand active:scale-[0.98] motion-reduce:active:scale-100 focus-ring">
          <Plus size={18} strokeWidth={2.8} aria-hidden="true" />Add to order
        </button>
      </div>
    </Dialog>
  );
}

function Row({ item }: { item: CartItem }) {
  const name = formatCartItemName(item);
  const n = item.nutritionPerItem;
  const value = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v * item.quantity : NaN);
  return (
    <li className="flex items-center gap-3 border-t border-[#eef2f6] py-3 first:border-t-0">
      <RestaurantItemImage src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} containerClassName="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100" fallback={<CutleryIcon className="size-5 text-slate-400" />} />
      <span className="block min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold">{name}</span>
        <span className="mt-1.5 block"><NativeMacroLine macros={{ calories: value(n?.calories), protein: value(n?.protein), carbs: value(n?.carbs), totalFat: value(n?.totalFat) }} align="start" /></span>
      </span>
      <span className="flex h-9 min-w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft px-3 font-heading text-[15px] font-bold text-accent-strong" aria-label={`Quantity ${item.quantity}`}>×{item.quantity}</span>
    </li>
  );
}
