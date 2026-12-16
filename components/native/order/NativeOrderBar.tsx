"use client";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { copyItems } from "@/lib/native/savedLibrary";
import { islandAboveTabs, islandCard } from "@/components/native/kit/Island";
import { kitButtonClass } from "@/components/native/kit/Button";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Pencil, Trash2 } from "lucide-react";
import { useSwipeToDelete } from "@/hooks/useSwipeToDelete";
import { useMealEditActions } from "@/hooks/useMealEditActions";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import NativeStepper from "@/components/native/item/NativeStepper";
import OrderClearSheet from "./OrderClearSheet";
import MacroTotalRow from "@/components/native/nutrition/MacroTotalRow";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCartItemImagePresentation } from "@/lib/cart/cartItemLookup";
import { formatCartItemName, summarizeItem } from "@/lib/cart/displayLabels";
import { orderSizeChoices, withSize } from "@/lib/native/orderSizes";
import SizeMenu from "@/components/native/kit/SizeMenu";
import ItemRouteModal from "@/components/item-route-modal/ItemRouteModal";
import { useCartItemEditModal } from "@/hooks/useCartItemEditModal";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import { useCart } from "@/stores/cartStore";
import { useNoScrollBehind, useRubberBand } from "@/hooks/useRubberBand";
import type { CartItem } from "@/types/cart";
import { slideForward } from "@/lib/native/pageTransition";

// The order, always in reach while you browse: item count and live totals above the
// tab bar. Tap it to review every item (change a count, or take one off with the trash
// at 1) and go to the full order. It replaces the "Just added" sheet and the Undo toast.
// restaurantId: on a restaurant page the bar only shows that restaurant's order;
// another restaurant's order stays out of the way until you add from here (Tef, 2026-12-14).
// While a saved meal is being edited the bar is that meal: "Editing <meal>", always shown,
// with Cancel and Save meal in place of Clear and View order (Tef, 2026-12-15).
export default function NativeOrderBar({ restaurantId }: { restaurantId?: string }) {
  const router = useRouter();
  const { items, updateQuantity, removeItem, clearCart } = useCart();
  const { edit, save, cancel } = useMealEditActions();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { requestAddItems } = useCartAddConfirmation();
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  // Tapping a row opens that item to change it, as on the Order page.
  const { editState, openModal, closeEditModal } = useCartItemEditModal();
  const closeNotice = useCallback(() => setNotice(null), []);
  // A saved edit stays on this page and offers the updated meal for the order.
  const saveMeal = () => {
    const meal = save();
    if (!meal) return;
    setNotice({ id: Date.now(), text: `${meal.name} updated`, action: { label: "Add to order", run: () => requestAddItems(copyItems(meal.items), undefined, meal.name) } });
  };
  const coverage = useMemo(() => buildCartNutritionCoverage(items), [items]);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Open, the panel never scrolls the page behind: a drag that has nothing to scroll gives a little and
  // springs back, so it's clear there's no more (Tef, 2026-12-16).
  const panel = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const showing = open && items.length > 0;
  useRubberBand(panel, showing, list);
  useRubberBand(list, showing);
  useNoScrollBehind(shade, showing);

  const toast = notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null;
  if (!edit) {
    if (count === 0) return toast;
    if (restaurantId && !items.some((item) => item.restaurantId === restaurantId)) return toast;
  }
  const countText = count === 0 ? "No items" : `${count} ${count === 1 ? "item" : "items"}`;
  const title = edit ? <span className="flex min-w-0 items-center gap-1.5"><Pencil size={14} strokeWidth={2.6} aria-hidden="true" className="shrink-0 text-accent-strong" /><span className="truncate">Editing {edit.name}</span></span> : countText;
  const expanded = open && items.length > 0;
  return (
    <>
      {/* Keeps the last menu cards clear of the bar. */}
      <div aria-hidden="true" className={edit ? "h-[164px]" : "h-[104px]"} />
      <div ref={shade} aria-hidden="true" onClick={() => setOpen(false)} className={`fixed inset-0 z-[29] bg-slate-900/40 transition-opacity duration-300 motion-reduce:transition-none ${expanded ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <section ref={panel} aria-label={`Your order, ${count} ${count === 1 ? "item" : "items"}`}
        data-floating-island=""
        className={`${islandAboveTabs} ${islandCard}`}>
        {expanded ? (
          <div className="native-fade-in flex h-10 items-center gap-2 pl-1.5 pr-2">
            <span className="min-w-0 flex-1 truncate pl-1.5 font-heading text-[17px] font-bold tracking-[-0.02em]">{title}</span>
            {edit ? null : <button type="button" onClick={() => setConfirming(true)} className="flex h-10 shrink-0 cursor-pointer items-center px-2 text-sm font-bold text-slate-500 active:opacity-70 focus-ring">Clear</button>}
            <button type="button" aria-expanded onClick={() => setOpen(false)} className="flex h-10 shrink-0 cursor-pointer items-center gap-[3px] text-sm font-extrabold text-accent-strong focus-ring">
              Hide<ChevronDown size={16} strokeWidth={2.8} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className="native-fade-in flex h-10 cursor-pointer items-center gap-2 rounded-[20px] pl-1.5 pr-2 text-left focus-ring">
            <span aria-hidden="true" className="flex pl-2">
              {items.slice(0, 4).map((item) => (
                <RestaurantItemImage key={item.id} src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} containerClassName="-ml-2 size-7 overflow-hidden rounded-full border-2 border-white bg-slate-100 shadow-[0_1px_2px_rgb(15_23_42/0.2)]" fallback={<CutleryIcon className="size-3 text-slate-400" />} />
              ))}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-bold">{title}</span>
            <span className="flex shrink-0 items-center gap-[3px] text-sm font-extrabold text-accent-strong">{edit ? countText : "Review"}<ChevronUp size={16} strokeWidth={2.8} aria-hidden="true" /></span>
          </button>
        )}

        {/* Opens and closes by sliding (Tef, 2026-12-15): the list's row grows from zero height. */}
        <div inert={!expanded} className={`-mt-1 grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "-mb-2.5 grid-rows-[0fr] opacity-0"}`}>
          <ul ref={list} aria-label="In your order" className="min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2" style={{ maxHeight: "max(180px, calc(var(--app-viewport-height) - var(--safe-area-top) - var(--native-nav-bottom) - 340px))" }}>
            {items.map((item) => <Row key={item.id} item={item} onOpen={() => void openModal(item, "edit")} onQuantity={(q) => (q <= 0 ? removeItem(item.id) : updateQuantity(item.id, q))} />)}
          </ul>
        </div>

        <div className="mx-2 h-px bg-surface-well dark:bg-app-background" />
        <MacroTotalRow result={coverage} />
        {edit ? (
          <div className="mt-1 flex gap-2">
            <button type="button" onClick={() => { setOpen(false); cancel(); }} className={`flex-1 ${kitButtonClass({ kind: "secondary" })}`}>Cancel</button>
            <button type="button" disabled={count === 0} onClick={() => { setOpen(false); saveMeal(); }} className={`flex-1 disabled:opacity-40 ${kitButtonClass()}`}>Save meal</button>
          </div>
        ) : (
          <div inert={!expanded} className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "-mt-2.5 grid-rows-[0fr] opacity-0"}`}>
            <div className="min-h-0 overflow-hidden">
              <button type="button" onClick={() => { setOpen(false); slideForward(() => router.push("/cart")); }}
                className={`mt-1 w-full ${kitButtonClass({ size: "l" })}`}>
                View order
              </button>
            </div>
          </div>
        )}
      </section>
      {toast}
      {editState ? (
        <ItemRouteModal
          restaurantId={editState.restaurant.id}
          restaurantName={editState.restaurant.name}
          restaurantPath={`/restaurant/${editState.restaurant.id}`}
          item={editState.sourceItem}
          menuItems={editState.restaurant.items}
          addons={editState.addons}
          ingredients={editState.restaurant.ingredients}
          customizationRules={editState.restaurant.customizationRules}
          builderConfig={editState.restaurant.builderConfig}
          closeBehavior="local"
          editCartItemId={editState.cartItemId}
          initialMode={editState.mode}
          onClose={closeEditModal}
        />
      ) : null}
      {confirming ? (
        <OrderClearSheet count={count} onClose={() => setConfirming(false)} onClear={() => { setConfirming(false); setOpen(false); clearCart(); }} />
      ) : null}
    </>
  );
}

// Swipe left to delete, as on the Order page's cards (Tef, 2026-12-15).
function Row({ item, onQuantity, onOpen }: { item: CartItem; onQuantity: (quantity: number) => void; onOpen: () => void }) {
  const { updateItem } = useCart();
  const name = formatCartItemName(item);
  const n = item.nutritionPerItem;
  const value = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v * item.quantity : NaN);
  const { open, remove, cardRef, actionRef, cardProps } = useSwipeToDelete(() => onQuantity(0));
  const choices = orderSizeChoices(item);
  const note = choices ? "" : summarizeItem(item);
  return (
    <li className="relative border-t border-surface-well first:border-t-0">
      <button ref={actionRef} type="button" onClick={remove} aria-hidden={!open} tabIndex={open ? 0 : -1} style={{ width: 24, opacity: 0 }}
        className="absolute inset-y-1.5 right-0 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl bg-error pl-6 text-[12px] font-bold text-white focus-ring">
        <span className="flex flex-col items-center gap-0.5"><Trash2 size={17} strokeWidth={2.3} aria-hidden="true" />Delete</span>
      </button>
      {/* Q2 (Tef, 2026-12-15): the menu card at panel size, roomier; tap the row to change the item. */}
      <div ref={cardRef as React.RefObject<HTMLDivElement>} {...cardProps} className="relative flex gap-3.5 bg-white py-4 dark:bg-surface-card">
        <button type="button" aria-label={`Change ${name}`} onClick={() => { if (!open) onOpen(); }} className="absolute inset-0 cursor-pointer focus-ring" />
        <RestaurantItemImage src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} fitFood containerClassName="pointer-events-none relative flex size-[76px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-slate-100" fallback={<CutleryIcon className="size-5 text-slate-400" />} />
        <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col pt-0.5">
          <span className={`line-clamp-2 font-heading text-[15px] font-bold leading-5 tracking-[-0.02em] text-slate-900 dark:text-slate-50 ${item.quantity > 0 ? "pr-[96px]" : "pr-10"}`}>{name}</span>
          {choices ? (
            <span className="pointer-events-auto pr-[96px]">
              <SizeMenu name={name} item={choices.item} sizes={choices.sizes} current={choices.current} onPick={(variant) => updateItem(item.id, withSize(item, choices.item, variant))} />
            </span>
          ) : note ? <span className="mt-1 block truncate pr-[96px] text-[12.5px] leading-4 text-slate-500 dark:text-slate-400">{note}</span> : null}
          <span className="mt-auto block pt-2.5"><MacroStack values={{ calories: value(n?.calories), protein: value(n?.protein), carbs: value(n?.carbs), totalFat: value(n?.totalFat) }} size="s" align="left" /></span>
        </span>
        <span data-no-swipe="" className="absolute right-0 top-3.5">
          <NativeStepper name={name} count={item.quantity} max={9} onDecrement={() => onQuantity(item.quantity - 1)} onIncrement={() => onQuantity(item.quantity + 1)} />
        </span>
      </div>
    </li>
  );
}
