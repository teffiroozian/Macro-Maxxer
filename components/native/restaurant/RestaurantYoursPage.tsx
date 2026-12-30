"use client";
import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { BackButton } from "@/components/native/kit/Surface";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import Tabs from "@/components/native/kit/Tabs";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { formatOrderDate } from "@/components/native/home/orderPresentation";
import MealItemRow from "@/components/native/saved/MealItemRow";
import SavedPhoto from "@/components/native/saved/SavedPhoto";
import { card, muted, soft } from "@/components/native/saved/savedStyles";
import { buildCartNutritionTotals } from "@/lib/cart/nutrition";
import type { PastOrder, SavedMeal } from "@/lib/native/homeCollections";
import { countLabel, itemCount } from "@/lib/native/savedLibrary";
import type { CartItem } from "@/types/cart";
import type { YoursTab } from "./RestaurantShortcuts";

const HEADER = 52;
type Entry = { id: string; title: string; items: CartItem[] };

// Your saved meals and recent orders at one restaurant, as a page (Round 8 R1, Tef 2026-12-15).
// Each meal or order opens in place: every item with its own stepper, and Add all at the bottom.
// Closed cards (K2, Tef 2026-12-15): title, count and round photos on top; the meal's macros and a green + below.
export default function RestaurantYoursPage({ name, logo, meals, orders, tab, inOrder, onTab, onBack, onAddAll, onAddOne, onRemoveOne }: {
  name: string;
  logo?: string;
  meals: SavedMeal[];
  orders: PastOrder[];
  tab: YoursTab;
  // How many of this item are in the order now.
  inOrder: (item: CartItem) => number;
  onTab: (tab: YoursTab) => void;
  onBack: () => void;
  onAddAll: (label: string, items: CartItem[]) => void;
  onAddOne: (item: CartItem) => void;
  onRemoveOne: (item: CartItem) => void;
}) {
  return (
    <>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[var(--z-sticky)] h-[var(--safe-area-top)] bg-slate-50 dark:bg-app-background" />
      <header className="fixed inset-x-0 top-[var(--safe-area-top)] z-[var(--z-sticky)] flex h-[52px] items-center gap-2 bg-slate-50 pl-[max(14px,var(--safe-area-left))] pr-[max(14px,var(--safe-area-right))] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <BackButton onClick={onBack} aria-label={`Back to ${name}`} />
        <div className="flex min-w-0 flex-1 items-center gap-[9px]">
          {logo ? <NativeRestaurantLogo src={logo} size={32} /> : null}
          <h1 className="min-w-0 truncate text-[15px] font-bold">Your {name}</h1>
        </div>
      </header>

      <main className="native-nav-page min-h-[var(--app-viewport-height)] bg-slate-50 pb-6 pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] pt-[calc(var(--safe-area-top)+52px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <div className="sticky z-[var(--z-sticky)] bg-slate-50 px-[18px] pb-3 pt-1 dark:bg-app-background" style={{ top: `calc(var(--safe-area-top) + ${HEADER}px)` }}>
          <Tabs label="Show" value={tab} onChange={onTab}
            options={[{ value: "meals", label: "Saved", count: meals.length }, { value: "orders", label: "Recents", count: orders.length }]} />
        </div>
        <YoursList name={name} meals={meals} orders={orders} tab={tab} inOrder={inOrder} onAddAll={onAddAll} onAddOne={onAddOne} onRemoveOne={onRemoveOne} className="pt-1" />
      </main>
    </>
  );
}

// Saved meals or recent orders at one restaurant: cards that open in place, each item with its own
// stepper; the meal's totals and a green + stay at the bottom whether open or closed.
export function YoursList({ name, meals, orders, tab, inOrder, onAddAll, onAddOne, onRemoveOne, className = "" }: {
  name: string;
  meals: SavedMeal[];
  orders: PastOrder[];
  tab: YoursTab;
  inOrder: (item: CartItem) => number;
  onAddAll: (label: string, items: CartItem[]) => void;
  onAddOne: (item: CartItem) => void;
  onRemoveOne: (item: CartItem) => void;
  className?: string;
}) {
  const entries: Entry[] = tab === "meals"
    ? meals.map((meal) => ({ id: meal.id, title: meal.name, items: meal.items }))
    : orders.map((order) => ({ id: order.id, title: formatOrderDate(order.placedAt), items: order.items }));
  // All start closed (Tef, 2026-12-15); one open at a time.
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const openId = open ?? null;

  return (
    <>
        {entries.length ? (
          <ul className={`flex flex-col gap-3 px-[18px] ${className}`}>
            {entries.map((entry) => {
              const expanded = entry.id === openId;
              const count = itemCount(entry.items);
              const totals = buildCartNutritionTotals(entry.items);
              const addAll = () => onAddAll(entry.title, entry.items);
              return (
                <li key={entry.id} className={`rounded-3xl px-4 pb-4 pt-3 ${card}`}>
                  <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : entry.id)} className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left focus-ring">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-bold leading-5">{entry.title}</span>
                      <span className={`mt-0.5 block text-[13px] leading-[18px] ${muted}`}>{countLabel(count)}</span>
                    </span>
                    <span aria-hidden="true" className={`flex shrink-0 pl-2.5 transition-opacity duration-300 motion-reduce:transition-none ${expanded ? "opacity-0" : "opacity-100"}`}>
                      {entry.items.slice(0, 3).map((item) => <SavedPhoto key={item.id} item={item} className="-ml-2.5 size-9 shrink-0 rounded-full border-2 border-white shadow-[0_1px_3px_rgba(15,23,42,0.18)] dark:border-surface" />)}
                    </span>
                    <ChevronDown size={18} strokeWidth={2.4} aria-hidden="true" className={`shrink-0 text-slate-400 transition-transform duration-300 motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} />
                  </button>
                  {/* Open and closed both stay in place and slide between each other (Tef, 2026-12-15). */}
                  <div inert={!expanded} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                    <div className="min-h-0 overflow-hidden">
                      <ul className="mt-1">
                        {entry.items.map((item, index) => <MealItemRow key={item.id} item={item} first={!index} count={inOrder(item)} onAdd={() => onAddOne(item)} onRemove={() => onRemoveOne(item)} />)}
                      </ul>
                    </div>
                  </div>
                  {/* Open or closed, the meal's totals and + stay at the bottom (Tef, 2026-12-16). */}
                  <div>
                    <div>
                      <div className="mt-3 flex items-end justify-between gap-3 border-t border-slate-100 pt-3 dark:border-divider">
                        <MacroStack values={{ calories: totals.calories, protein: totals.protein, carbs: totals.carbs, totalFat: totals.totalFat }} size="m" align="left" />
                        {/* Green like the open card's button (Tef, 2026-12-14). */}
                        <button type="button" aria-label={`Add all of ${entry.title}`} onClick={addAll} className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent-strong text-white transition-transform active:scale-95 focus-ring">
                          <Plus size={20} strokeWidth={2.8} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p className={`px-8 pt-14 text-center text-base leading-[22px] ${soft}`}>{tab === "meals" ? `No saved meals from ${name} yet.` : `No recent orders from ${name} yet.`}</p>}
    </>
  );
}
