import { ChevronRight, LoaderCircle, Trash2 } from "lucide-react";
import { useSwipeToDelete } from "@/hooks/useSwipeToDelete";
import Stepper from "@/components/native/kit/Stepper";
import SavedMacros from "@/components/native/saved/SavedMacros";
import SavedPhoto from "@/components/native/saved/SavedPhoto";
import { card, muted } from "@/components/native/saved/savedStyles";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import { customizationLine } from "@/lib/native/savedLibrary";
import type { CartItem } from "@/types/cart";
import SizeMenu from "@/components/native/kit/SizeMenu";
import { orderSizeChoices, withSize } from "@/lib/native/orderSizes";
import { useCart } from "@/stores/cartStore";


// The whole card opens the item to edit; only the quantity stepper is its own control.
// Swipe left to delete (Tef, 2026-12-14), as on Home's Your meal card.
export default function OrderItemCard({ item, loading, onEdit, onRemove, onQuantity }: {
  item: CartItem;
  loading: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onQuantity: (quantity: number) => void;
}) {
  const name = formatCartItemName(item);
  // A plain item with sizes shows its size as the pill that switches it in place (Y1, Tef 2026-12-16).
  const { updateItem } = useCart();
  const choices = orderSizeChoices(item);
  const { open, remove, cardRef, actionRef, cardProps } = useSwipeToDelete(onRemove);
  return (
    <div className="relative">
    <button ref={actionRef} type="button" onClick={remove} aria-hidden={!open} tabIndex={open ? 0 : -1} style={{ width: 24, opacity: 0 }}
      className="absolute inset-y-0 right-0 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl bg-error pl-6 text-[13px] font-bold text-white focus-ring">
      <span className="flex flex-col items-center gap-1"><Trash2 size={19} strokeWidth={2.3} aria-hidden="true" />Delete</span>
    </button>
    <article ref={cardRef} {...cardProps} aria-label={name} className={`relative rounded-3xl px-3.5 pb-3 pt-3 transition-transform duration-[120ms] has-[>button:active]:scale-[.98] motion-reduce:transition-none motion-reduce:has-[>button:active]:scale-100 ${card}`}>
      <button type="button" aria-label={`Edit ${name}`} aria-busy={loading} disabled={loading} onClick={onEdit} className="absolute inset-0 cursor-pointer rounded-3xl focus-ring" />
      <div className="pointer-events-none relative flex items-center gap-3">
        <SavedPhoto item={item} className="size-14 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15.5px] font-bold leading-5">{name}</h3>
          {choices ? (
            <span data-no-swipe="" className="block">
              <SizeMenu name={name} item={choices.item} sizes={choices.sizes} current={choices.current} onPick={(variant) => updateItem(item.id, withSize(item, choices.item, variant))} className="mt-1" />
            </span>
          ) : <p className={`mt-0.5 truncate text-[13px] leading-[18px] ${muted}`}>{customizationLine({ ...item, quantity: 1 })}</p>}
        </div>
        {loading
          ? <LoaderCircle size={16} strokeWidth={2.3} className={`shrink-0 animate-spin motion-reduce:animate-none ${muted}`} aria-hidden="true" />
          : <ChevronRight size={16} strokeWidth={2.3} className="shrink-0 text-slate-400" aria-hidden="true" />}
      </div>
      <div className="pointer-events-none relative mt-2.5 flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5 dark:border-divider">
        <SavedMacros items={[item]} size="s" align="start" />
        <span data-no-swipe="" className="pointer-events-auto">
          <Stepper name={name} count={item.quantity} onDecrement={() => (item.quantity <= 1 ? onRemove() : onQuantity(item.quantity - 1))} onIncrement={() => onQuantity(item.quantity + 1)} />
        </span>
      </div>
    </article>
    </div>
  );
}
