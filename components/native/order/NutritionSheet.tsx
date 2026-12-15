"use client";
import { useState } from "react";
import Tabs from "@/components/native/kit/Tabs";
import { ContentSheet } from "@/components/native/kit/Sheet";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { buildCartNutritionTotals, hasPartialCartNutritionData } from "@/lib/cart/nutrition";
import { getCartItemImagePresentation } from "@/lib/cart/cartItemLookup";
import { itemCount } from "@/lib/native/savedLibrary";
import type { CartItem } from "@/types/cart";
import OrderBreakdown from "./OrderBreakdown";
import OrderFacts from "./OrderFacts";

export type NutritionTab = "facts" | "breakdown";
const WHOLE = "whole";

// One sheet for an order's or a saved meal's nutrition (Round 17 N2, Tef 2026-12-15): Nutrition Facts
// first, the full label for everything or for one item picked from the chips; Macro breakdown second.
// One item has nothing to break down or pick, so it is just that label.
export default function NutritionSheet({ items, start = "facts", onClose }: { items: CartItem[]; start?: NutritionTab; onClose: () => void }) {
  const several = items.length > 1;
  const [tab, setTab] = useState<NutritionTab>(several ? start : "facts");
  const [scope, setScope] = useState(WHOLE);
  const picked = items.find((item) => item.id === scope);
  const shown = picked ? [picked] : items;
  const pill = (on: boolean) => `flex h-[38px] shrink-0 cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-full bg-surface-card text-[15px] font-medium focus-ring ${on ? "shadow-[inset_0_0_0_2px_#0f172a] dark:shadow-[inset_0_0_0_2px_#f8fafc]" : "shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] dark:shadow-[inset_0_0_0_1px_var(--border-hairline)]"}`;
  return (
    <ContentSheet title="Nutrition" onClose={onClose} tall>
      {several ? <Tabs label="Nutrition view" value={tab} onChange={setTab} options={[{ value: "facts", label: "Nutrition Facts" }, { value: "breakdown", label: "Macro breakdown" }]} className="mb-4" /> : null}
      {tab === "breakdown" ? <OrderBreakdown items={items} /> : (
        <>
          {several ? (
            <div role="group" aria-label="Show the label for" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button type="button" aria-pressed={!picked} onClick={() => setScope(WHOLE)} className={`${pill(!picked)} px-[15px]`}>All items</button>
              {items.map((item) => (
                <button key={item.id} type="button" aria-pressed={picked === item} onClick={() => setScope(item.id)} className={`${pill(picked === item)} pl-[5px] pr-[13px]`}>
                  <RestaurantItemImage src={item.image} alt="" imagePresentation={getCartItemImagePresentation(item)} fallbackClassName="object-cover" containerClassName="size-7 shrink-0 overflow-hidden rounded-full bg-slate-100 dark:bg-image-placeholder" />
                  {item.name}
                </button>
              ))}
            </div>
          ) : null}
          <OrderFacts totals={buildCartNutritionTotals(shown)} count={itemCount(shown)} approximate={hasPartialCartNutritionData(shown)} item={picked ? `${picked.quantity > 1 ? `${picked.quantity} × ` : ""}${picked.name}` : undefined} />
        </>
      )}
    </ContentSheet>
  );
}
