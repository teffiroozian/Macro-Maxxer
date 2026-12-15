"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { BackButton } from "@/components/native/kit/Surface";
import Tabs from "@/components/native/kit/Tabs";
import Stepper from "@/components/native/kit/Stepper";
import { kitButtonClass } from "@/components/native/kit/Button";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { formatOrderDate } from "@/components/native/home/orderPresentation";
import SavedPhoto from "@/components/native/saved/SavedPhoto";
import { card, muted, soft } from "@/components/native/saved/savedStyles";
import { roundCalories } from "@/lib/calorieRounding";
import { buildCartNutritionTotals } from "@/lib/cart/nutrition";
import { formatCartItemName } from "@/lib/cart/displayLabels";
import type { PastOrder, SavedMeal } from "@/lib/native/homeCollections";
import { countLabel, itemCount } from "@/lib/native/savedLibrary";
import type { CartItem } from "@/types/cart";
import type { YoursTab } from "./RestaurantShortcuts";

const HEADER = 52;
type Entry = { id: string; title: string; items: CartItem[] };

// Your saved meals and recent orders at one restaurant, as a page (Round 8 R1, Tef 2026-12-15).
// Each meal or order opens in place: every item with its own stepper, and Add all at the bottom.
// Closed cards keep a green Add all beside their photos.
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
  const entries: Entry[] = tab === "meals"
    ? meals.map((meal) => ({ id: meal.id, title: meal.name, items: meal.items }))
    : orders.map((order) => ({ id: order.id, title: formatOrderDate(order.placedAt), items: order.items }));
  // The newest one starts open; one open at a time.
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const openId = open === undefined ? entries[0]?.id : open;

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
          <Tabs label="Show" value={tab} onChange={(next) => { setOpen(undefined); onTab(next); }}
            options={[{ value: "meals", label: "Saved", count: meals.length }, { value: "orders", label: "Recents", count: orders.length }]} />
        </div>
        {entries.length ? (
          <ul className="flex flex-col gap-3 px-[18px] pt-1">
            {entries.map((entry) => {
              const expanded = entry.id === openId;
              const count = itemCount(entry.items);
              const calories = roundCalories(buildCartNutritionTotals(entry.items).calories ?? 0);
              const addAll = () => onAddAll(entry.title, entry.items);
              return (
                <li key={entry.id} className={`rounded-3xl px-4 pb-4 pt-3 ${card}`}>
                  <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : entry.id)} className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left focus-ring">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-bold leading-5">{entry.title}</span>
                      <span className={`mt-0.5 block text-[13px] leading-[18px] ${muted}`}>{countLabel(count)} · {calories.toLocaleString("en-US")} cal</span>
                    </span>
                    <ChevronDown size={18} strokeWidth={2.4} aria-hidden="true" className={`shrink-0 text-slate-400 transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} />
                  </button>
                  {expanded ? (
                    <>
                      <ul className="mt-1">
                        {entry.items.map((item, index) => {
                          const itemName = formatCartItemName(item);
                          const n = item.nutritionPerItem;
                          const times = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v * item.quantity : NaN);
                          return (
                            <li key={item.id} className={`flex items-start gap-3 py-2.5 ${index ? "border-t border-slate-100 dark:border-divider" : ""}`}>
                              <SavedPhoto item={item} className="size-12 shrink-0 rounded-[15px]" />
                              {/* Stepper on the name's line, so the macros get the full width under it. */}
                              <span className="min-w-0 flex-1">
                                <span className="flex items-start gap-2">
                                  <span className="line-clamp-2 min-w-0 flex-1 pt-1.5 text-[15px] font-bold leading-[19px]">{item.quantity > 1 ? `${item.quantity}× ` : ""}{itemName}</span>
                                  <Stepper name={itemName} count={inOrder(item)} onIncrement={() => onAddOne(item)} onDecrement={() => onRemoveOne(item)} addLabel={`Add ${itemName}`} />
                                </span>
                                <span className="mt-1.5 block"><MacroStack values={{ calories: times(n?.calories), protein: times(n?.protein), carbs: times(n?.carbs), totalFat: times(n?.totalFat) }} size="s" align="left" /></span>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                      <button type="button" onClick={addAll} className={`mt-2 ${kitButtonClass({ block: true })}`}>Add all {countLabel(count)}</button>
                    </>
                  ) : (
                    <div className="mt-2.5 flex items-center gap-3">
                      <span aria-hidden="true" className="flex min-w-0 flex-1 gap-1.5 overflow-hidden">
                        {entry.items.slice(0, 4).map((item) => <SavedPhoto key={item.id} item={item} className="size-11 shrink-0 rounded-[13px]" />)}
                      </span>
                      {/* Green like the open card's button (Tef, 2026-12-14). */}
                      <button type="button" aria-label={`Add all of ${entry.title}`} onClick={addAll} className={`shrink-0 ${kitButtonClass()} !h-10 !px-4 !text-sm`}>Add all</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <p className={`px-8 pt-14 text-center text-base leading-[22px] ${soft}`}>{tab === "meals" ? `No saved meals from ${name} yet.` : `No recent orders from ${name} yet.`}</p>}
      </main>
    </>
  );
}
