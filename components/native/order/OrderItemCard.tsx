import { ChevronRight, LoaderCircle } from "lucide-react";
import Stepper from "@/components/native/kit/Stepper";
import SavedMacros from "@/components/native/saved/SavedMacros";
import SavedPhoto from "@/components/native/saved/SavedPhoto";
import { card, muted } from "@/components/native/saved/savedStyles";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import { customizationLine } from "@/lib/native/savedLibrary";
import type { CartItem } from "@/types/cart";


// The whole card opens the item to edit; only the quantity stepper is its own control.
export default function OrderItemCard({ item, loading, onEdit, onRemove, onQuantity }: {
  item: CartItem;
  loading: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onQuantity: (quantity: number) => void;
}) {
  const name = formatCartItemName(item);
  return (
    <article aria-label={name} className={`relative rounded-3xl px-3.5 pb-3 pt-3 transition-transform duration-[120ms] has-[>button:active]:scale-[.98] motion-reduce:transition-none motion-reduce:has-[>button:active]:scale-100 ${card}`}>
      <button type="button" aria-label={`Edit ${name}`} aria-busy={loading} disabled={loading} onClick={onEdit} className="absolute inset-0 cursor-pointer rounded-3xl focus-ring" />
      <div className="pointer-events-none relative flex items-center gap-3">
        <SavedPhoto item={item} className="size-14 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15.5px] font-bold leading-5">{name}</h3>
          <p className={`mt-0.5 truncate text-[13px] leading-[18px] ${muted}`}>{customizationLine({ ...item, quantity: 1 })}</p>
        </div>
        {loading
          ? <LoaderCircle size={16} strokeWidth={2.3} className={`shrink-0 animate-spin motion-reduce:animate-none ${muted}`} aria-hidden="true" />
          : <ChevronRight size={16} strokeWidth={2.3} className="shrink-0 text-slate-400" aria-hidden="true" />}
      </div>
      <div className="pointer-events-none relative mt-2.5 flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5 dark:border-divider">
        <SavedMacros items={[item]} size="s" align="start" />
        <span className="pointer-events-auto">
          <Stepper name={name} count={item.quantity} onDecrement={() => (item.quantity <= 1 ? onRemove() : onQuantity(item.quantity - 1))} onIncrement={() => onQuantity(item.quantity + 1)} />
        </span>
      </div>
    </article>
  );
}
