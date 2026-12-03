"use client";
import { useMemo, useState } from "react";
import restaurantIndex from "@/data/restaurants/index.json";
import {
  bundleRemaining, bundleTotal, defaultBundleSelection, isBundleComplete, isDefaultSelection,
  resolveBundleSlots, setChoice, slotPicked, stepCount, type BundleSelection, type ResolvedBundleSlot,
} from "@/lib/bundles";
import type { MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import MacroTotalRow from "@/components/native/nutrition/MacroTotalRow";
import NutritionBreakdown from "@/components/native/nutrition/NutritionBreakdown";
import { scaleCoverageTotals, sumNutritionWithCoverage } from "@/lib/nutrition";
import NativeChoiceSet, { NativeMacroLine, type ChoiceEntry } from "./NativeChoiceLayout";
import NativeImageWell from "./NativeImageWell";
import NativeItemHero from "./NativeItemHero";
import { MAX_ORDER_QUANTITY } from "./NativeOrderIsland";
import NativeSectionCard, { CARD_RING, CARD_RING_SELECTED, ringTransition } from "./NativeSectionCard";
import { formatMacro, scaleMacros, toMacros, type Macros } from "./nativeItemModel";

const EMPTY: Macros = { calories: NaN, protein: NaN, carbs: NaN, totalFat: NaN };
const LIST_PREVIEW = 5;

export type BundlePick = { slotId: string; slotLabel: string; item: MenuItem; count: number; nutrition: Nutrition };

const plural = (n: number, word: string) => `${n} ${word.toLowerCase()}${n === 1 || /s$/i.test(word) ? "" : "s"}`;

function StepButton({ kind, label, disabled, onClick }: { kind: "add" | "remove"; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className={`flex size-9 items-center justify-center rounded-full disabled:opacity-35 focus-ring ${kind === "add" ? "bg-accent-strong text-white" : "bg-white text-slate-700 shadow-[0_0_0_1.5px_#e2e8f0]"}`}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
        {kind === "add" ? <path d="M12 5v14M5 12h14" /> : <path d="M5 12h14" />}
      </svg>
    </button>
  );
}

// Counter rows: mix slots (pick N in any mix) and add-ons (any number, start at 0).
function CounterRows({ slot, selection, onStep }: { slot: ResolvedBundleSlot; selection: BundleSelection; onStep: (itemId: string, delta: 1 | -1) => void }) {
  const [expanded, setExpanded] = useState(false);
  const picks = selection[slot.id] ?? {};
  const full = slot.kind === "mix" && slotPicked(selection, slot.id) >= (slot.quantity ?? 1);
  const visible = expanded ? slot.resolved : slot.resolved.slice(0, LIST_PREVIEW);
  return (
    <div className="flex flex-col gap-2 px-5">
      {visible.map((option) => {
        const count = picks[option.id] ?? 0;
        return (
          <div key={option.id} className={`flex min-h-16 items-center gap-3 rounded-[18px] bg-white p-[10px] ${ringTransition} ${count > 0 ? CARD_RING_SELECTED : CARD_RING}`}>
            <NativeImageWell src={option.item.image} presentation={option.item.imagePresentation} className="size-12 flex-none rounded-xl p-1" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="truncate font-heading text-[13px] font-bold leading-[1.2] text-slate-900">{option.item.name}</span>
              <NativeMacroLine macros={toMacros(option.nutrition)} align="start" />
            </span>
            <span className="flex flex-none items-center gap-0.5">
              {count > 0 ? <StepButton kind="remove" label={`Remove one ${option.item.name}`} onClick={() => onStep(option.id, -1)} /> : null}
              {count > 0 ? <span aria-live="polite" className="min-w-[22px] text-center font-heading text-sm font-bold tabular-nums">{count}</span> : null}
              <StepButton kind="add" label={`Add one ${option.item.name}`} disabled={full || (slot.maxPerOption ? count >= slot.maxPerOption : false)} onClick={() => onStep(option.id, 1)} />
            </span>
          </div>
        );
      })}
      {slot.resolved.length > LIST_PREVIEW ? (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="min-h-11 text-sm font-bold text-accent-strong focus-ring">
          {expanded ? "Show less" : `Show all ${slot.resolved.length}`}
        </button>
      ) : null}
    </div>
  );
}

function FixedRow({ slot }: { slot: ResolvedBundleSlot }) {
  const option = slot.resolved[0];
  if (!option) return null;
  const quantity = slot.quantity ?? 1;
  return (
    <div className="flex flex-col gap-3 px-5">
      <div className={`flex items-center gap-3 rounded-[18px] bg-white p-[10px] ${CARD_RING}`}>
        <span className="flex h-11 min-w-11 flex-none items-center justify-center rounded-xl bg-[#e5f2ec] px-2 font-heading text-[15px] font-bold text-accent-strong">{quantity}×</span>
        <NativeImageWell src={option.item.image} presentation={option.item.imagePresentation} className="size-14 flex-none rounded-xl p-1" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-heading text-[13px] font-bold leading-[1.2] text-slate-900">{option.item.name}</span>
          <span className="text-xs text-slate-500">{formatMacro("calories", option.nutrition.calories)} cal each</span>
        </span>
      </div>
      {quantity > 1 ? <div className="px-1"><NativeMacroLine macros={scaleMacros(toMacros(option.nutrition), quantity)} /></div> : null}
    </div>
  );
}

function Pips({ picked, total }: { picked: number; total: number }) {
  if (total > 8) return null;
  return (
    <div className="flex items-center gap-1.5 px-5" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => <span key={i} className={`h-2 w-6 rounded ${i < picked ? "bg-accent-strong" : "bg-slate-200"}`} />)}
      <span className="ml-1.5 text-[12.5px] text-slate-500">{picked >= total ? "All picked" : `Pick any mix · ${total - picked} left`}</span>
    </div>
  );
}

export default function NativeBundleDetails({ restaurantId, restaurantName, item, menuItems, image, onBack, onSubmit }: {
  restaurantId: string; restaurantName: string; item: MenuItem & { bundle: NonNullable<MenuItem["bundle"]> }; menuItems: MenuItem[];
  image?: string; onBack: () => void; onSubmit: (args: { nutrition: Nutrition; picks: BundlePick[]; quantity: number }) => void;
}) {
  const slots = useMemo(() => resolveBundleSlots(item.bundle, menuItems), [item.bundle, menuItems]);
  const [selection, setSelection] = useState<BundleSelection>(() => defaultBundleSelection(item.bundle.slots));
  const [quantity, setQuantity] = useState(1);

  const logo = (restaurantIndex as { id: string; logo: string }[]).find((r) => r.id === restaurantId)?.logo;
  const complete = isBundleComplete(slots, selection);
  const remaining = bundleRemaining(slots, selection);
  const anyPicked = slots.some((slot) => slot.kind !== "addon" && slot.kind !== "fixed" && slotPicked(selection, slot.id) > 0) || slots.some((s) => s.kind === "fixed");
  const total = bundleTotal(slots, selection);
  const picksForTotal = slots.flatMap((slot) => Object.entries(selection[slot.id] ?? {}).flatMap(([id, count]) => {
    const option = slot.resolved.find((o) => o.id === id);
    return option && count > 0 ? [{ key: `${slot.id}:${id}`, label: option.item.name, nutrition: option.nutrition, quantity: count }] : [];
  }));
  const coverage = sumNutritionWithCoverage(picksForTotal);
  const macros = anyPicked ? (coverage.totals as ReturnType<typeof toMacros>) : EMPTY;
  const islandCoverage = scaleCoverageTotals(coverage, quantity);
  const hasChoiceDefaults = slots.some((slot) => slot.kind === "choice" && slot.defaultItemIds?.length);
  const usingDefaults = isDefaultSelection(slots, selection);
  const mixSlot = slots.find((slot) => slot.kind === "mix");
  const itemCount = slots.filter((s) => s.kind !== "addon").reduce((n, s) => n + (s.kind === "choice" ? 1 : s.quantity ?? 1), 0);

  const subtitle = complete
    ? hasChoiceDefaults ? `Total of your ${plural(itemCount, "pick")}` : `Bundle total · ${plural(itemCount, "item")}`
    : `Pick ${plural(remaining, mixSlot?.label ?? "item")}`;

  const status = complete
    ? null
    : mixSlot && slotPicked(selection, mixSlot.id) > 0
      ? `${slotPicked(selection, mixSlot.id)} of ${plural(mixSlot.quantity ?? 1, mixSlot.label)}`
      : `Pick ${plural(remaining, mixSlot?.label ?? "item")}`;

  const picks: BundlePick[] = slots.flatMap((slot) => Object.entries(selection[slot.id] ?? {}).flatMap(([id, count]) => {
    const option = slot.resolved.find((o) => o.id === id);
    return option && count > 0 ? [{ slotId: slot.id, slotLabel: slot.label, item: option.item, count, nutrition: option.nutrition }] : [];
  }));

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#eef2f6]">
      <div className="absolute inset-x-0 top-[calc(var(--safe-area-top)+4px)] z-30 flex items-center justify-between px-4">
        <button type="button" onClick={onBack} aria-label="Back" className="flex size-10 items-center justify-center rounded-full bg-white text-slate-900 shadow-[0_2px_10px_rgba(15,23,42,0.12)] focus-ring">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <div className="h-full overflow-y-auto overscroll-contain pb-[calc(200px+var(--safe-area-bottom))]">
        <NativeItemHero image={image} presentation={item.imagePresentation} title={item.name} subtitle={subtitle}
          restaurantName={restaurantName} restaurantLogo={logo} editing={false} macros={macros} />
        {hasChoiceDefaults ? (
          <div className="-mt-3 flex justify-center rounded-b-[28px] bg-white pb-3">
            <button type="button" disabled={usingDefaults} onClick={() => setSelection(defaultBundleSelection(item.bundle.slots))}
              className="min-h-9 text-[13px] font-semibold text-accent-strong disabled:text-slate-400 focus-ring">
              {usingDefaults ? "Using defaults" : "Reset to defaults"}
            </button>
          </div>
        ) : null}
        {slots.map((slot, index) => {
          const picked = slotPicked(selection, slot.id);
          if (slot.kind === "fixed") {
            return <NativeSectionCard key={slot.id} step={index + 1} title={slot.label} aside="Included"><FixedRow slot={slot} /></NativeSectionCard>;
          }
          if (slot.kind === "choice") {
            const entries: ChoiceEntry[] = slot.resolved.map((o) => ({ id: o.id, label: o.item.name, image: o.item.image, presentation: o.item.imagePresentation, macros: toMacros(o.nutrition) }));
            const selectedId = Object.keys(selection[slot.id] ?? {})[0];
            return (
              <NativeSectionCard key={slot.id} step={index + 1} title={slot.label} aside={`${slot.resolved.length} choices`}>
                <NativeChoiceSet label={slot.label} entries={entries} selectedId={selectedId} onSelect={(id) => setSelection((s) => setChoice(s, slot.id, id))} />
              </NativeSectionCard>
            );
          }
          const step = (id: string, delta: 1 | -1) => setSelection((s) => stepCount(s, slot, id, delta));
          return (
            <NativeSectionCard key={slot.id} step={index + 1} title={slot.label}
              aside={slot.kind === "mix" ? `${picked} of ${slot.quantity ?? 1}` : "Optional"}>
              {slot.kind === "mix" ? <Pips picked={picked} total={slot.quantity ?? 1} /> : null}
              <CounterRows slot={slot} selection={selection} onStep={step} />
            </NativeSectionCard>
          );
        })}
      </div>

      {/* White total island, same family as the build-your-own total. */}
      <div className="absolute inset-x-[10px] bottom-[calc(var(--safe-area-bottom)+22px)] z-30 flex flex-col gap-[10px] rounded-[30px] bg-white px-2 pb-2 pt-3 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6]">
        {status ? <p className="px-3 text-center text-[13px] font-bold text-slate-900">{item.name} · {status}</p> : null}
        {anyPicked ? <NutritionBreakdown result={islandCoverage} tableFirst className="px-1" /> : null}
        <MacroTotalRow result={anyPicked ? islandCoverage : { ...islandCoverage, totals: EMPTY }} muted={!anyPicked} />
        {!complete && anyPicked ? <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">Total so far</p> : quantity > 1 ? <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">Total for {quantity}</p> : null}
        <div className="flex gap-1.5">
          <div className="flex h-[52px] items-center rounded-[26px] bg-[#f1f5f9] text-slate-900">
            <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity" className="flex h-[52px] w-11 items-center justify-center disabled:opacity-30 focus-ring">
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
            <span className="min-w-4 text-center text-[17px] font-bold tabular-nums">{quantity}</span>
            <button type="button" onClick={() => setQuantity((q) => Math.min(MAX_ORDER_QUANTITY, q + 1))} disabled={quantity >= MAX_ORDER_QUANTITY} aria-label="Increase quantity" className="flex h-[52px] w-11 items-center justify-center disabled:opacity-30 focus-ring">
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
          </div>
          <button type="button" disabled={!complete} onClick={() => onSubmit({ nutrition: total, picks, quantity })}
            className="h-[52px] flex-1 rounded-[26px] bg-accent-strong text-[16.5px] font-bold text-white shadow-elev-brand transition-transform duration-120 active:scale-[0.98] disabled:opacity-50 motion-reduce:active:scale-100 focus-ring">
            {complete ? "Add to Order" : status}
          </button>
        </div>
      </div>
    </div>
  );
}
