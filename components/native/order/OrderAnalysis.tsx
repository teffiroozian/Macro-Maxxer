"use client";
import NativeFactsCard from "@/components/native/item/NativeFactsCard";
import { card } from "@/components/native/saved/savedStyles";
import type { Nutrition } from "@/types/nutrition";

// The Your Order page's Nutrition section: the item page's card, tap anywhere for NutritionSheet
// (full label + macro breakdown). The only way in; the header card is totals only (Tef, 2026-12-15).
export default function OrderAnalysis({ nutrition, onFacts }: { nutrition: Nutrition; onFacts: () => void }) {
  return (
    <section className="px-[18px] pt-[22px]" aria-labelledby="order-facts-title">
      <h2 id="order-facts-title" className="flex h-11 items-center text-xl font-bold">Nutrition</h2>
      <div className={`rounded-3xl pb-3.5 pt-[18px] ${card}`}><NativeFactsCard nutrition={nutrition} onOpen={onFacts} lineless link="Full nutrition label & macro breakdown" label="Open the full nutrition label and macro breakdown" /></div>
    </section>
  );
}
