"use client";
import { useRef } from "react";
import { Ellipsis, Plus, type LucideIcon } from "lucide-react";
import { orderPlaceName } from "@/components/native/home/orderPresentation";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import { countLabel, customizationLine, itemCount, mealMeta } from "@/lib/native/savedLibrary";
import type { CartItem } from "@/types/cart";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import SavedMacros from "./SavedMacros";
import SavedPhoto from "./SavedPhoto";
import SavedPlace from "./SavedPlace";
import SavedSheet from "./SavedSheet";
import { card, muted, primaryButton, quietButton, row } from "./savedStyles";

export type SavedDetailAction = { label: string; icon: LucideIcon; run: () => void; danger?: boolean };

// One sheet for a saved meal, a saved item and a past order (Home's previous
// orders and Saved's History both open this). Logo and title on top, the
// macros, what is in it, then slate actions above the green Add to order.
export default function SavedDetailSheet({ title, items, restaurants, when, listTitle, changes, primary, actions, onMore, onClose }: {
  title: string;
  items: CartItem[];
  restaurants: RestaurantIndexEntry[];
  // A past order shows when it was placed.
  when?: string;
  listTitle: string;
  // A saved item lists its changes; otherwise the items themselves.
  changes?: string[];
  primary: Omit<SavedDetailAction, "icon">;
  actions: SavedDetailAction[];
  onMore?: () => void;
  onClose: () => void;
}) {
  const primaryRef = useRef<HTMLButtonElement>(null);
  const subline = when ? `${when} · ${countLabel(itemCount(items))}` : changes ? `${orderPlaceName(items, restaurants)} · Saved item` : mealMeta(items, restaurants);
  return (
    <SavedSheet titleId="saved-detail-title" onClose={onClose} initialFocusRef={primaryRef}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-3">
        <div className="flex items-center gap-3">
          <SavedPlace items={items} restaurants={restaurants} size={44} label="" className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 id="saved-detail-title" className="font-heading text-[21px] font-bold leading-7 tracking-[-0.02em] [overflow-wrap:anywhere]">{title}</h2>
            <p className={`mt-0.5 truncate text-[14.5px] leading-5 ${muted}`}>{subline}</p>
          </div>
          {onMore ? <button type="button" aria-label="More" onClick={onMore} className={`flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full active:opacity-80 focus-ring ${card}`}><Ellipsis size={20} strokeWidth={2.4} aria-hidden="true" /></button> : null}
        </div>
        <SavedMacros items={items} size="lg" className="mt-[18px]" />
        {changes && !changes.length ? null : (
          <>
            <h3 className="mt-[22px] font-heading text-[15px] font-bold tracking-[-0.02em]">{listTitle}</h3>
            <ul className={`mt-2.5 rounded-3xl px-3.5 py-1 ${card}`}>
              {changes
                ? changes.map((change, index) => <li key={`${index}-${change}`} className={`py-3 text-[15px] font-semibold leading-5 ${row}`}>{change}</li>)
                : items.map((item) => (
                    <li key={item.id} className={`flex items-center gap-3 py-2.5 ${row}`}>
                      <SavedPhoto item={item} className="size-12 shrink-0 rounded-[14px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold leading-5">{formatCartItemName(item)}</span>
                        <span className={`block truncate text-[13px] leading-[17px] ${muted}`}>{customizationLine({ ...item, quantity: 1 })}</span>
                      </span>
                      <span className={`shrink-0 text-sm ${muted}`}>×{item.quantity}</span>
                    </li>
                  ))}
            </ul>
          </>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-2.5 border-t border-slate-200 px-5 pb-[max(1.5rem,var(--safe-area-bottom))] pt-3 dark:border-divider">
        <div className="flex gap-2">
          {actions.map(({ label, icon: Icon, run, danger }) => (
            <button key={label} type="button" onClick={run} className={`${quietButton} gap-1.5 ${danger ? "text-error dark:text-red-400" : ""}`}>
              <Icon size={17} strokeWidth={2.3} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        <button ref={primaryRef} type="button" onClick={primary.run} className={`${primaryButton} gap-2`}><Plus size={19} strokeWidth={2.6} aria-hidden="true" />{primary.label}</button>
      </div>
    </SavedSheet>
  );
}
