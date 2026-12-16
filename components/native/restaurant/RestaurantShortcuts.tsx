import { Bookmark, History, UtensilsCrossed, type LucideIcon } from "lucide-react";
import type { PastOrder, SavedMeal } from "@/lib/native/homeCollections";

export type YoursTab = "meals" | "orders";
export type RestaurantTab = "menu" | YoursTab;

// Menu | Saved | Recent under the restaurant cover (TA with icons, Tef 2026-12-16). Saved and Recent
// show their cards right on the page. Hidden until there is a saved meal or a past order here.
export default function RestaurantTabs({ meals, orders, value, onChange }: { meals: SavedMeal[]; orders: PastOrder[]; value: RestaurantTab; onChange: (tab: RestaurantTab) => void }) {
  if (!meals.length && !orders.length) return null;
  const tabs: { value: RestaurantTab; label: string; Icon: LucideIcon }[] = [
    { value: "menu", label: "Menu", Icon: UtensilsCrossed },
    { value: "meals", label: "Saved", Icon: Bookmark },
    { value: "orders", label: "Recent", Icon: History },
  ];
  return (
    <div className="px-[18px] pt-3.5">
      <div role="tablist" aria-label="Show" className="flex rounded-full bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_14px_rgba(15,23,42,0.06)] dark:bg-surface-card">
        {tabs.map(({ value: tab, label, Icon }) => {
          const on = tab === value;
          return (
            <button key={tab} type="button" role="tab" aria-selected={on} onClick={() => onChange(tab)}
              className={`flex h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-[7px] rounded-full text-[15px] font-semibold transition-colors duration-200 motion-reduce:transition-none focus-ring ${on ? "bg-accent-strong text-white" : "text-slate-700 dark:text-slate-300"}`}>
              <Icon size={17} strokeWidth={2.2} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
