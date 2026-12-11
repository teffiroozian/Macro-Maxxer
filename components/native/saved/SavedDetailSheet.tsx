"use client";
import { useRef, useState } from "react";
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
import { card, muted, primaryButton, row } from "./savedStyles";

export type SavedDetailAction = { label: string; icon: LucideIcon; run: () => void; danger?: boolean };

// One sheet for a saved meal, a saved item and a past order (Home's previous
// orders and Saved's History both open this). Logo and title on top, the
// macros, what is in it, then two buttons at the bottom like the Home meal
// card: the first action beside the green Add to order. The rest sit behind
// the 3 dots in the top right.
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [main, ...more] = actions;
  const subline = when ? `${when} · ${countLabel(itemCount(items))}` : changes ? `${orderPlaceName(items, restaurants)} · Saved item` : mealMeta(items, restaurants);
  return (
    <SavedSheet titleId="saved-detail-title" onClose={onClose} initialFocusRef={primaryRef}>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-3">
        {menuOpen ? (
          <>
            <div aria-hidden="true" className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <ul role="menu" className={`absolute right-5 top-[60px] z-20 min-w-[200px] overflow-hidden rounded-2xl ${card} shadow-elev-3`}>
              {more.map(({ label, icon: Icon, run, danger }) => (
                <li key={label} className={row}>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); run(); }} className={`flex h-12 w-full cursor-pointer items-center gap-3 px-4 text-left text-[15px] font-medium active:bg-slate-50 dark:active:bg-surface-hover focus-ring ${danger ? "text-error dark:text-red-400" : ""}`}>
                    <Icon size={18} strokeWidth={2.2} aria-hidden="true" />{label}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <div className="flex items-center gap-3">
          <SavedPlace items={items} restaurants={restaurants} size={44} label="" className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 id="saved-detail-title" className="font-heading text-[21px] font-bold leading-7 tracking-[-0.02em] [overflow-wrap:anywhere]">{title}</h2>
            <p className={`mt-0.5 truncate text-[14.5px] leading-5 ${muted}`}>{subline}</p>
          </div>
          {onMore || more.length ? <button type="button" aria-label="More" aria-haspopup="menu" aria-expanded={menuOpen} onClick={onMore ?? (() => setMenuOpen((open) => !open))} className={`flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full active:opacity-80 focus-ring ${card}`}><Ellipsis size={20} strokeWidth={2.4} aria-hidden="true" /></button> : null}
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
      <div className="shrink-0 border-t border-slate-200 px-5 pb-[max(1.5rem,var(--safe-area-bottom))] pt-3 dark:border-divider">
        <div className="flex gap-2.5">
          {main ? (
            <button type="button" onClick={main.run} className={`flex h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-black/10 bg-surface-card text-base font-semibold active:opacity-80 dark:border-hairline focus-ring ${main.danger ? "text-error dark:text-red-400" : ""}`}>
              <main.icon size={18} strokeWidth={2.3} aria-hidden="true" />{main.label}
            </button>
          ) : null}
          <button ref={primaryRef} type="button" onClick={primary.run} className={`${primaryButton} flex-1 gap-2`}><Plus size={19} strokeWidth={2.6} aria-hidden="true" />{primary.label}</button>
        </div>
      </div>
    </SavedSheet>
  );
}
