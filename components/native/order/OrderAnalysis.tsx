"use client";
import { useState } from "react";
import { Candy, ChevronDown, Droplet, Drumstick, Flame, Hexagon, Leaf, Wheat, Zap, type LucideIcon } from "lucide-react";
import { kitButtonClass } from "@/components/native/kit/Button";
import { NativeSortRow } from "@/components/native/NativeSectionSort";
import { formatNutrient } from "@/components/native/cart/cartPresentation";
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
const ICONS: Record<Metric["key"], LucideIcon> = { protein: Drumstick, carbs: Wheat, totalFat: Droplet, score: Zap, calories: Flame, sodium: Hexagon, sugars: Candy, fiber: Leaf };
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
  const cells = [
    { label: "Sodium", value: nutrition.sodium, unit: "mg" },
    { label: "Sugars", value: nutrition.sugars, unit: "g" },
    { label: "Fiber", value: nutrition.fiber, unit: "g" },
  ].filter((cell): cell is typeof cell & { value: number } => typeof cell.value === "number" && Number.isFinite(cell.value));
  const noun = (kind?: string) => (kind === "items" ? "items" : "ingredients");

  return (
    <section className="px-[18px] pt-[22px]" aria-labelledby="order-breakdown-title">
      {/* Section titles sit outside the cards, like Home's sections (Tef, 2026-12-14). */}
      <h2 id="order-breakdown-title" className="flex h-11 items-center text-xl font-bold">Macro breakdown</h2>
      <div className={`rounded-3xl pb-2 pt-2 ${card}`}>
        <div className="flex items-center justify-between gap-3 px-4">
          <NativeSortRow title="Macro breakdown" value={active.key} options={offered.map(({ key, label }) => ({ value: key, label, Icon: ICONS[key] }))} onChange={(key) => { setMetric(key); setOpen(null); }} />
        </div>
        <p className={`px-4 pt-1 text-[13px] leading-[18px] ${muted}`}>
          {active.key === "score"
            ? "Grams of protein in every 100 calories. Higher means more protein for the calories."
            : <><b className="font-bold text-slate-700 dark:text-slate-200">{show(total)}</b> {active.label.toLowerCase()} in this order</>}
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
      <h2 className="mt-6 flex h-11 items-center text-xl font-bold">Nutrition Facts</h2>
      <div className={`rounded-3xl px-4 pb-4 pt-4 ${card}`}>
        {cells.length ? (
          <div className="flex">
            {cells.map((cell, index) => (
              <span key={cell.label} className={`flex flex-1 flex-col items-center gap-1 px-2 ${index ? "border-l border-surface-well" : ""}`}>
                <span className="font-heading text-base font-bold leading-5 tabular-nums">{Math.round(cell.value).toLocaleString("en-US")}{cell.unit}</span>
                <span className={`text-xs leading-4 ${muted}`}>{cell.label}</span>
              </span>
            ))}
          </div>
        ) : null}
        <button type="button" aria-haspopup="dialog" onClick={onFacts} className={`${cells.length ? "mt-4" : ""} ${kitButtonClass({ kind: "secondary", block: true })}`}>See the full label</button>
      </div>
    </section>
  );
}
