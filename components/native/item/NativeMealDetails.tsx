"use client";
import { useState } from "react";
import { ChartNoAxesColumn, ChevronRight, ClipboardList, PencilLine, Zap } from "lucide-react";
import { card, muted, row as rowStyle } from "@/components/native/saved/savedStyles";
import OrderSheet from "@/components/native/order/OrderSheet";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import { proteinScoreTierStyles } from "@/components/nutrition/proteinScoreStyles";
import NutritionBreakdown from "@/components/native/nutrition/NutritionBreakdown";
import { canScoreProtein } from "@/components/native/nutrition/MacroTotalRow";
import {
  formatCoveredMacro,
  type NutritionCoverageTotals,
  getProteinPer100Calories,
  getProteinScoreTier,
  PROTEIN_SCORE_TIER_ORDER,
  PROTEIN_SCORE_TIER_SCALE,
} from "@/lib/nutrition";
import type { Nutrition } from "@/types/nutrition";
import NativeImageWell from "./NativeImageWell";
import {
  calorieShares, formatDelta, formatMacro, formatPlainCalories, MACRO_KEYS, MACRO_LABELS, subMacros, toMacros,
  type MealAdjustments, type MealRow, type Macros,
} from "./nativeItemModel";

const eyebrow = "text-xs font-bold uppercase tracking-[0.08em] text-slate-500";
const subHeader = "pb-0.5 pt-[10px] text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-500";

function MacroLine({ macros, grey }: { macros: Macros; grey?: boolean }) {
  const c = (tone: string) => (grey ? "text-slate-500" : tone);
  const sign = (key: keyof Macros, v: number) => (grey ? formatDelta(key, v) || formatMacro(key, Number.isFinite(v) ? 0 : v) : formatMacro(key, v));
  return (
    <span className="flex flex-wrap gap-x-2 text-[11.5px] font-bold" aria-hidden="true">
      <span className={c("text-[#111318]")}>{sign("calories", macros.calories)} cal</span>
      <span className={c("text-[#c2410c]")}>{sign("protein", macros.protein)} P</span>
      <span className={c("text-[#ca8a04]")}>{sign("carbs", macros.carbs)} C</span>
      <span className={c("text-[#2563eb]")}>{sign("totalFat", macros.totalFat)} F</span>
    </span>
  );
}

function ItemRows({ title, rows, grey }: { title: string; rows: MealRow[]; grey?: boolean }) {
  if (rows.length === 0) return null;
  return (
    <div>
      <p className={subHeader}>{title}</p>
      {rows.map((row) => (
        <div key={row.key} className="flex items-center gap-3 py-[7px]">
          <NativeImageWell src={row.image} className="size-[42px] shrink-0 rounded-xl p-1" />
          <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <span className="truncate text-sm font-bold text-slate-900 dark:text-slate-50">{row.prefix}{row.name}</span>
            <MacroLine macros={row.macros} grey={grey} />
          </span>
        </div>
      ))}
    </div>
  );
}

export default function NativeMealDetails({ nutrition, coverage, baseline, quantity, isEditing, main, mealRows, adjustments, onOpenFacts, onRemove }: {
  nutrition: Nutrition; coverage?: NutritionCoverageTotals; baseline: Macros; quantity: number; isEditing: boolean;
  main: MealRow; mealRows: MealRow[]; adjustments: MealAdjustments; onOpenFacts: () => void; onRemove?: () => void;
}) {
  const macros = coverage && !coverage.isComplete ? (coverage.totals as Macros) : toMacros(nutrition);
  const covered = (key: keyof Macros) => (coverage ? formatCoveredMacro(key, macros[key], coverage.coverage[key]) : formatMacro(key, macros[key]));
  const scorable = !coverage || canScoreProtein(coverage);
  const delta = subMacros(macros, baseline);
  const shares = calorieShares(macros);
  const donut = `conic-gradient(#c2410c 0 ${shares.protein}%, #ca8a04 ${shares.protein}% ${shares.protein + shares.carbs}%, #2563eb ${shares.protein + shares.carbs}% 100%)`;
  const score = scorable ? getProteinPer100Calories(macros.protein, macros.calories) : undefined;
  const tier = score === undefined ? undefined : getProteinScoreTier(score);
  const tierStyle = tier ? proteinScoreTierStyles[tier] : undefined;
  const reference = isEditing ? "vs. your saved item" : "vs. standard";
  const sub = `${quantity > 1 ? `Per item · ${quantity} in order · ` : ""}${reference}`;
  const empty = shares.protein + shares.carbs + shares.totalFat === 0;

  const changes = [
    ...adjustments.added.map((r) => `${r.prefix ?? ""}${r.name}`),
    ...adjustments.removed.map((r) => `no ${r.name}`),
    ...adjustments.sauces.map((r) => `${r.prefix ?? ""}${r.name}`),
  ];
  const [open, setOpen] = useState<null | "score" | "breakdown" | "changes">(null);
  const plainIcon = "bg-slate-100 text-slate-600";
  const rows = [
    ...(score !== undefined && tier && tierStyle ? [{ part: "score" as const, title: "Protein Score", detail: `${score.toFixed(1)}g per 100 calories`, Icon: Zap, icon: `${tierStyle.iconWrap} ${tierStyle.icon}`, tag: PROTEIN_SCORE_TIER_SCALE[tier].label }] : []),
    { part: "breakdown" as const, title: "Macro breakdown", detail: `${formatPlainCalories(macros.calories)} cal · ${shares.protein}% protein`, Icon: ChartNoAxesColumn, icon: plainIcon, tag: "" },
    ...(changes.length ? [{ part: "changes" as const, title: "Your changes", detail: changes.join(", "), Icon: PencilLine, icon: plainIcon, tag: "" }] : []),
    { part: "facts" as const, title: "Nutrition Facts", detail: "Sodium, sugar, fiber and more", Icon: ClipboardList, icon: plainIcon, tag: "" },
  ];

  return (
    <div className="flex flex-col gap-[22px] px-5">
      <p className="-mt-2 text-[13px] text-slate-500 dark:text-slate-400">{sub}</p>

      <ul className={`overflow-hidden rounded-3xl ${card}`}>
        {rows.map(({ part, title, detail, Icon, icon, tag }) => (
          <li key={part} className={rowStyle}>
            <button type="button" aria-haspopup="dialog" onClick={() => (part === "facts" ? onOpenFacts() : setOpen(part))} className="flex min-h-[70px] w-full cursor-pointer items-center gap-3.5 px-4 text-left active:bg-slate-50 focus-ring dark:active:bg-surface-hover">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${icon}`}><Icon size={20} strokeWidth={2.2} fill={part === "score" ? "currentColor" : "none"} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-semibold leading-5">{title}</span>
                <span className={`mt-px block truncate text-sm leading-[18px] ${muted}`}>{detail}</span>
              </span>
              {tag && tierStyle ? <span className={`shrink-0 rounded-full px-[11px] py-[5px] text-sm font-bold leading-4 ${tierStyle.chip} ${tierStyle.value}`}>{tag}</span> : null}
              <ChevronRight size={16} strokeWidth={2.3} className={`shrink-0 ${muted}`} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      {open === "score" ? (
        <OrderSheet title="Protein Score" onClose={() => setOpen(null)}>
      {score !== undefined && tier && tierStyle ? (
        <div className="flex flex-col gap-[10px]">
          <p className={eyebrow}>Protein score</p>
          <div className={`rounded-[20px] p-4 ${tierStyle.chip}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span className={`font-heading text-[28px] font-bold leading-none tracking-[-0.02em] tabular-nums ${tierStyle.value}`}>{(Math.round(score * 10) / 10).toFixed(1)}g</span>
                <span className="text-[13px] font-semibold text-slate-500 dark:text-slate-400">protein / 100 cal</span>
              </div>
              <span className={`rounded-full bg-white/70 px-[10px] py-[5px] text-xs font-bold ${tierStyle.value}`}>{PROTEIN_SCORE_TIER_SCALE[tier].label}</span>
            </div>
            <div className="mt-[14px] grid grid-cols-5 gap-1" aria-hidden="true">
              {PROTEIN_SCORE_TIER_ORDER.map((t, index) => {
                const filled = index <= PROTEIN_SCORE_TIER_ORDER.indexOf(tier);
                return (
                  <div key={t} className="flex flex-col gap-1.5">
                    <span className={`h-1.5 rounded-[3px] ${filled ? proteinScoreTierStyles[tier].iconWrap : "bg-slate-200 dark:bg-divider"}`} />
                    <span className={`text-[10px] font-bold ${t === tier ? tierStyle.value : "text-slate-400"}`}>{PROTEIN_SCORE_TIER_SCALE[t].label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

        </OrderSheet>
      ) : null}
      {open === "breakdown" ? (
        <OrderSheet title="Macro breakdown" onClose={() => setOpen(null)}>
          <div className="flex flex-col gap-[22px]">
      <div className="flex items-center gap-[18px] rounded-[22px] bg-slate-50 p-4 dark:bg-app-background">
        <div className="relative size-[104px] shrink-0 rounded-full transition-[background] duration-300 motion-reduce:transition-none" style={{ background: empty ? "#e2e8f0" : donut }} role="img" aria-label={`${Math.round(macros.calories)} calories`}>
          <div className="absolute inset-[13px] flex flex-col items-center justify-center rounded-full bg-slate-50 dark:bg-app-background">
            <span className="font-heading text-lg font-bold leading-none tabular-nums text-slate-900 dark:text-slate-50">{coverage ? covered("calories") : formatPlainCalories(macros.calories)}</span>
            <span className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">Calories</span>
          </div>
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-[10px]">
          {MACRO_KEYS.map((key) => (
            <li key={key} className="flex items-baseline gap-2">
              <span className="text-[13px] text-slate-500 dark:text-slate-400">{MACRO_LABELS[key]}</span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{formatDelta(key, delta[key])}</span>
              <span className={`font-heading ml-auto text-[15px] font-bold leading-none tabular-nums ${macroColorTokens[key].valueClassName}`}>{covered(key)}</span>
            </li>
          ))}
        </ul>
      </div>
      {coverage ? <NutritionBreakdown result={coverage} className="-mt-3" /> : null}

      <div className="flex flex-col gap-1.5">
        <p className={eyebrow}>Items</p>
        <ItemRows title="Main item" rows={[main]} />
        <ItemRows title="Side & drink" rows={mealRows} />
      </div>

      <div className="flex flex-col gap-[10px]">
        <p className={eyebrow}>Macro split</p>
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-md bg-slate-100 dark:bg-surface-hover" role="img" aria-label={`Protein ${shares.protein}%, carbs ${shares.carbs}%, fat ${shares.totalFat}%`}>
          {([["protein", "#c2410c"], ["carbs", "#ca8a04"], ["totalFat", "#2563eb"]] as const).map(([key, color]) => (
            <span key={key} className="block h-full transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${shares[key]}%`, background: color }} />
          ))}
        </div>
        <div className="grid grid-cols-3" aria-hidden="true">
          {(["protein", "carbs", "totalFat"] as const).map((key) => (
            <div key={key} className="flex flex-col gap-[5px]">
              <span className={`font-heading text-[17px] font-bold leading-none tabular-nums ${macroColorTokens[key].valueClassName}`}>{shares[key]}%</span>
              <span className="text-[10px] font-bold uppercase tracking-[0.07em] text-slate-500 dark:text-slate-400">{MACRO_LABELS[key]}</span>
            </div>
          ))}
        </div>
      </div>

          </div>
        </OrderSheet>
      ) : null}
      {open === "changes" ? (
        <OrderSheet title="Your changes" onClose={() => setOpen(null)}>
          <ItemRows title="Added" rows={adjustments.added} grey />
          <ItemRows title="Removed" rows={adjustments.removed} grey />
          <ItemRows title="Dipping sauces" rows={adjustments.sauces} />
        </OrderSheet>
      ) : null}

      {onRemove ? <button type="button" onClick={onRemove} className="h-12 rounded-2xl bg-[#fef2f2] text-[15px] font-bold text-[#b91c1c] focus-ring">Remove from order</button> : null}
    </div>
  );
}
