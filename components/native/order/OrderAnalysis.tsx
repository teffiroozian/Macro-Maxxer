"use client";
import NativeFactsCard from "@/components/native/item/NativeFactsCard";
import { card } from "@/components/native/saved/savedStyles";
import type { Nutrition } from "@/types/nutrition";

// The Your Order page's Nutrition Facts: the item page's card, tap anywhere for the full label (Tef, 2026-12-14).
// The macro breakdown moved to a sheet that opens from the header (OrderBreakdownSheet).
export default function OrderAnalysis({ nutrition, onFacts }: { nutrition: Nutrition; onFacts: () => void }) {
  return (
    <section className="px-[18px] pt-[22px]" aria-labelledby="order-facts-title">
      <h2 id="order-facts-title" className="flex h-11 items-center text-xl font-bold">Nutrition Facts</h2>
      <div className={`rounded-3xl pb-3.5 pt-[18px] ${card}`}><NativeFactsCard nutrition={nutrition} onOpen={onFacts} lineless /></div>
    </section>
  );
}
