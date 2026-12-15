"use client";
import { useState } from "react";
import { Candy, ChevronDown, Droplet, Drumstick, Flame, Hexagon, Leaf, Wheat, type LucideIcon } from "lucide-react";
import { ContentSheet } from "@/components/native/kit/Sheet";
import { formatNutrient } from "@/components/native/cart/cartPresentation";
import { muted, soft } from "@/components/native/saved/savedStyles";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import type { CartItem } from "@/types/cart";
import { buildOrderBreakdown } from "./orderContributions";

type CoreKey = "calories" | "protein" | "carbs" | "totalFat";
type Metric = { key: CoreKey | "sodium" | "sugars" | "fiber"; label: string; unit: string };

const METRICS: Metric[] = [
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "totalFat", label: "Fat", unit: "g" },
  { key: "calories", label: "Calories", unit: "" },
  { key: "sodium", label: "Sodium", unit: "mg" },
  { key: "sugars", label: "Sugars", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g" },
];
const ICONS: Record<Metric["key"], LucideIcon> = { protein: Drumstick, carbs: Wheat, totalFat: Droplet, calories: Flame, sodium: Hexagon, sugars: Candy, fiber: Leaf };
const CORE = new Set<Metric["key"]>(["calories", "protein", "carbs", "totalFat"]);
const isCore = (key: Metric["key"]): key is CoreKey => CORE.has(key);

// Macro breakdown sheet, opened from the Your Order header (Round 9 H1, Tef 2026-12-14): each item
// ranked by the picked nutrient. The nutrient is picked with the app's category chips; no Protein Score.
export default function OrderBreakdownSheet({ items, onClose }: { items: CartItem[]; onClose: () => void }) {
  const [metric, setMetric] = useState<Metric["key"]>("protein");
  const [open, setOpen] = useState<string | null>(null);
  const lines = buildOrderBreakdown(items).map((line, index) => {
    const source = items[index].nutritionPerItem;
    const q = items[index].quantity;
    const per = (key: "sodium" | "sugars" | "fiber") => (typeof source[key] === "number" && Number.isFinite(source[key]) ? source[key]! * q : undefined);
    return { ...line, sodium: per("sodium"), sugars: per("sugars"), fiber: per("fiber") };
  });
  // A nutrient is offered only when every item has it.
  const offered = METRICS.filter(({ key }) => isCore(key) || lines.every((line) => typeof line[key] === "number"));
  const active = offered.find((m) => m.key === metric) ?? offered[0];
  const value = (line: (typeof lines)[number]) => line[active.key] ?? 0;
  const ranked = [...lines].sort((a, b) => value(b) - value(a));
  const total = lines.reduce((sum, line) => sum + value(line), 0);
  const show = (v: number) => formatNutrient(active.key, v, active.unit);
  const coreColor = isCore(active.key) ? macroColorTokens[active.key] : null;
  const noun = (kind?: string) => (kind === "items" ? "items" : "ingredients");

  return (
    <ContentSheet title="Macro breakdown" onClose={onClose} tall>
      {/* The menu's category chips (Explore), so the sheet looks like the rest of the app (Tef, 2026-12-14). */}
      <div role="tablist" aria-label="Nutrient" className="-mx-1 flex gap-0.5 overflow-x-auto rounded-full bg-white p-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_6px_16px_-8px_rgb(15_23_42/0.25)] [scrollbar-width:none] dark:bg-surface-card [&::-webkit-scrollbar]:hidden">
        {offered.map(({ key, label }) => {
          const on = key === active.key;
          const Icon = ICONS[key];
          return (
            <button key={key} type="button" role="tab" aria-selected={on} onClick={() => { setMetric(key); setOpen(null); }}
              className={`flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-bold focus-ring ${on ? "bg-accent-strong text-white" : "text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-surface-hover"}`}>
              <Icon size={16} strokeWidth={2.1} aria-hidden={true} />{label}
            </button>
          );
        })}
      </div>
      <p className={`mt-4 text-[13px] leading-[18px] ${muted}`}>
        <b className="font-bold text-slate-700 dark:text-slate-200">{show(total)}</b> {active.label.toLowerCase()} in this order
      </p>
      <ul className="-mx-4 mt-1.5 flex flex-col">
          {ranked.map((line) => {
            const v = value(line);
            const width = total > 0 ? (v / total) * 100 : 0;
            const parts = isCore(active.key) && line.nestedItems && line.nestedItems.length > 1 ? [...line.nestedItems].sort((a, b) => b[active.key as CoreKey] - a[active.key as CoreKey]) : [];
            const expanded = open === line.id;
            return (
              <li key={line.id} className="px-4 py-2">
                <div className="flex items-center gap-3">
                  <RestaurantItemImage src={line.image} alt="" imagePresentation={line.imagePresentation} fallbackClassName="object-cover" containerClassName="size-11 shrink-0 overflow-hidden rounded-[13px] bg-slate-100 dark:bg-image-placeholder" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline gap-2">
                      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-5">{line.name}</span>
                      <span className={`shrink-0 font-heading text-[15px] font-bold tabular-nums ${coreColor?.valueClassName ?? "text-slate-900 dark:text-slate-50"}`}>{show(v)}</span>
                    </p>
                    <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-surface-hover">
                      <div className={`h-full rounded-full ${coreColor?.segmentClassName ?? "bg-slate-500"}`} style={{ width: `${Math.min(100, Math.max(v > 0 ? 3 : 0, width))}%` }} />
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
    </ContentSheet>
  );
}
