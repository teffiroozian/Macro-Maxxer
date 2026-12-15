"use client";
import { useEffect, useRef, useState } from "react";
import { card } from "@/components/native/saved/savedStyles";
import SavedMacros from "@/components/native/saved/SavedMacros";
import { MacroTotal } from "@/components/native/kit/MacroDisplay";
import NutritionBreakdown from "@/components/native/nutrition/NutritionBreakdown";
import { buildCartNutritionCoverage } from "@/lib/cart/nutrition";
import type { CartItem } from "@/types/cart";
import OrderMacroBar, { type OrderTotals } from "./OrderMacroBar";

export default function OrderOverview({ items, totals }: { items: CartItem[]; totals: OrderTotals; approximate?: boolean }) {
  const coverage = buildCartNutritionCoverage(items);
  const section = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setPinned(!entry.isIntersecting && entry.boundingClientRect.top < 0), { rootMargin: "-110px 0px 0px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <section ref={section} aria-label="Nutrition overview" className={`mx-[18px] mt-4 rounded-[28px] px-5 py-[18px] ${card}`}>
        <MacroTotal values={coverage.totals} coverage={coverage.coverage} />
        <NutritionBreakdown result={coverage} className="mt-3.5" />
      </section>
      <div aria-hidden="true" className={`glass-surface pointer-events-none fixed inset-x-0 top-0 z-20 !rounded-none !border-x-0 !border-t-0 px-5 pb-2.5 pt-[calc(var(--safe-area-top)+8px)] transition-opacity duration-150 motion-reduce:transition-none ${pinned ? "opacity-100" : "opacity-0"}`}>
        <div className="mx-auto max-w-2xl">
          <SavedMacros items={items} size="m" />
          <OrderMacroBar totals={totals} className="mt-2 h-[5px] rounded-full" />
        </div>
      </div>
    </>
  );
}
