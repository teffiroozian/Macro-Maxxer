"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { formatNutrient } from "@/components/native/cart/cartPresentation";
import NativeFactsCard from "@/components/native/item/NativeFactsCard";
import { card, muted, soft } from "@/components/native/saved/savedStyles";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { formatScore, getScoreTier, PILL_TIERS } from "@/lib/native/fullMenu";
import type { CartItem } from "@/types/cart";
import type { Nutrition } from "@/types/nutrition";
import { buildOrderBreakdown } from "./orderContributions";

type CoreKey = "calories" | "protein" | "carbs" | "totalFat";
type Metric = { key: CoreKey | "score" | "sodium" | "sugars" | "fiber"; label: string; unit: string };

const METRICS: Metric[] = [
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "totalFat", label: "Fat", unit: "g" },
  { key: "score", label: "Protein Score", unit: "g" },
  { key: "calories", label: "Calories", unit: "" },
  { key: "sodium", label: "Sodium", unit: "mg" },
  { key: "sugars", label: "Sugars", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g" },
];
const CORE = new Set<Metric["key"]>(["calories", "protein", "carbs", "totalFat"]);
const isCore = (key: Metric["key"]): key is CoreKey => CORE.has(key);

// Macro breakdown (each item ranked by the picked nutrient, in grams) and the item page's Nutrition Facts card.
export default function OrderAnalysis({ items, nutrition, scorable, onFacts }: {
  items: CartItem[];
  nutrition: Nutrition;
  scorable: boolean;
  onFacts: () => void;
}) {
  const [metric, setMetric] = useState<Metric["key"]>("protein");
  const [open, setOpen] = useState<string | null>(null);
  const lines = buildOrderBreakdown(items).map((line, index) => {
    const source = items[index].nutritionPerItem;
    const q = items[index].quantity;
    const per = (key: "sodium" | "sugars" | "fiber") => (typeof source[key] === "number" && Number.isFinite(source[key]) ? source[key]! * q : undefined);
    return { ...line, sodium: per("sodium"), sugars: per("sugars"), fiber: per("fiber"), score: line.calories > 0 ? (line.protein / line.calories) * 100 : undefined };
  });
  // A nutrient is offered only when every item has it; Protein Score only when the order can be scored.
  const offered = METRICS.filter(({ key }) => (key === "score" ? scorable : isCore(key) || lines.every((line) => typeof line[key] === "number")));
  const active = offered.find((m) => m.key === metric) ?? offered[0];
  const value = (line: (typeof lines)[number]) => line[active.key] ?? 0;
  const ranked = [...lines].sort((a, b) => value(b) - value(a));
  const total = lines.reduce((sum, line) => sum + value(line), 0);
  const top = Math.max(...lines.map(value), 0);
  const show = (v: number) => (active.key === "score" ? `${formatScore(v)}g` : formatNutrient(active.key, v, active.unit));
  const coreColor = isCore(active.key) ? macroColorTokens[active.key] : null;
  const noun = (kind?: string) => (kind === "items" ? "items" : "ingredients");

  return (
    <section className="px-[18px] pt-[22px]">
      <h2 className="flex h-11 items-center text-xl font-bold">Meal analysis</h2>
      <div className={`rounded-3xl pb-2 pt-4 ${card}`}>
        <h3 className="px-4 text-lg font-bold">Macro breakdown</h3>
        <div className="mt-3 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div role="group" aria-label="Rank items by" className="flex h-11 w-max min-w-full rounded-2xl bg-slate-200/70 p-1 dark:bg-app-background">
            {offered.map(({ key, label }) => {
              const on = key === active.key;
              return (
                <button key={key} type="button" aria-pressed={on} onClick={(event) => { setMetric(key); setOpen(null); event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); }}
                  className={`flex flex-1 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl px-3.5 text-sm transition-colors duration-150 motion-reduce:transition-none focus-ring ${on ? "bg-white font-bold text-accent-strong shadow-[0_1px_3px_rgba(15,23,42,0.12)] dark:bg-surface-hover" : `font-semibold ${soft}`}`}>
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <p className={`px-4 pt-3 text-[13px] leading-[18px] ${muted}`}>
          {active.key === "score"
            ? "Grams of protein in every 100 calories. Higher means more protein for the calories."
            : <><b className="font-bold text-slate-700 dark:text-slate-200">{show(total)}</b> in this order</>}
        </p>
        <ul className="mt-1.5 flex flex-col">
          {ranked.map((line) => {
            const v = value(line);
            const tier = active.key === "score" ? PILL_TIERS[getScoreTier(line.score)] : null;
            const width = active.key === "score" ? (top > 0 ? (v / top) * 100 : 0) : total > 0 ? (v / total) * 100 : 0;
            const parts = isCore(active.key) && line.nestedItems && line.nestedItems.length > 1 ? [...line.nestedItems].sort((a, b) => b[active.key as CoreKey] - a[active.key as CoreKey]) : [];
            const expanded = open === line.id;
            return (
              <li key={line.id} className="px-4 py-2">
                <div className="flex items-center gap-3">
                  <RestaurantItemImage src={line.image} alt="" imagePresentation={line.imagePresentation} fallbackClassName="object-cover" containerClassName="size-11 shrink-0 overflow-hidden rounded-[13px] bg-slate-100 dark:bg-image-placeholder" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline gap-2">
                      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-5">{line.name}</span>
                      <span className={`shrink-0 font-heading text-[15px] font-bold tabular-nums ${coreColor?.valueClassName ?? (tier ? "" : "text-slate-900 dark:text-slate-50")}`} style={tier ? { color: tier.value } : undefined}>{show(v)}</span>
                    </p>
                    <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-surface-hover">
                      <div className={`h-full rounded-full ${coreColor?.segmentClassName ?? (tier ? "" : "bg-slate-500")}`} style={{ width: `${Math.min(100, Math.max(v > 0 ? 3 : 0, width))}%`, ...(tier ? { background: tier.value } : {}) }} />
                    </div>
                  </div>
                </div>
                {parts.length ? (
                  <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : line.id)} className="ml-14 flex h-9 cursor-pointer items-center gap-1 text-sm font-semibold text-accent-strong active:opacity-80 focus-ring">
                    {expanded ? `Hide ${noun(line.nestedKind)}` : `Show ${noun(line.nestedKind)}`}
                    <ChevronDown size={15} strokeWidth={2.4} className={`transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
                  </button>
                ) : null}
                {expanded ? (
                  <ul className="ml-14 flex flex-col gap-2 pb-1">
                    {parts.map((part) => (
                      <li key={part.id} className="flex items-center gap-2.5">
                        <RestaurantItemImage src={part.image} alt="" imagePresentation={part.imagePresentation} fallbackClassName="object-contain" containerClassName="size-8 shrink-0 overflow-hidden rounded-[10px] bg-slate-100 dark:bg-image-placeholder" />
                        <span className={`min-w-0 flex-1 truncate text-sm ${soft}`}>{part.name}</span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">{formatNutrient(active.key, part[active.key as CoreKey], active.unit)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
      <div className={`mt-3 rounded-3xl pb-4 pt-4 ${card}`}>
        <h3 className="mb-3.5 px-5 text-lg font-bold">Nutrition Facts</h3>
        <NativeFactsCard nutrition={nutrition} onOpen={onFacts} />
      </div>
    </section>
  );
}
