"use client";
import { useMemo, useState } from "react";
import NativeItemTopBar, { useItemTopBar } from "./NativeItemTopBar";
import restaurantIndex from "@/data/restaurants/index.json";
import {
  bundleRemaining, bundleTotal, defaultBundleSelection, isBundleComplete, isDefaultSelection,
  isSlotFull, optionLabel, resolveBundleSlots, setChoice, slotPicked, stepCount, type BundleSelection, type ResolvedBundleSlot,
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
import NativeSectionCard, { CARD_RING, CARD_RING_SELECTED, Radio, ringTransition } from "./NativeSectionCard";
import { formatMacro, scaleMacros, toMacros, type Macros } from "./nativeItemModel";

const EMPTY: Macros = { calories: NaN, protein: NaN, carbs: NaN, totalFat: NaN };
const LIST_PREVIEW = 5;

export type BundlePick = { slotId: string; slotLabel: string; label: string; item: MenuItem; count: number; nutrition: Nutrition };

const plural = (n: number, word: string) => `${n} ${word.toLowerCase()}${n === 1 || /s$/i.test(word) ? "" : "s"}`;

function StepButton({ kind, label, disabled, onClick }: { kind: "add" | "remove"; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className={`relative flex size-9 items-center justify-center rounded-full before:absolute before:-inset-1 disabled:opacity-35 focus-ring ${kind === "add" ? "bg-accent-strong text-white" : "bg-white text-slate-700 shadow-[0_0_0_1.5px_#e2e8f0] dark:bg-surface-card dark:text-slate-200"}`}>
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
  const full = isSlotFull(selection, slot);
  const visible = expanded ? slot.resolved : slot.resolved.slice(0, LIST_PREVIEW);
  return (
    <div className="flex flex-col gap-2 px-5">
      {visible.map((option) => {
        const count = picks[option.id] ?? 0;
        return (
          <div key={option.id} className={`flex min-h-16 items-center gap-3 rounded-[18px] bg-white p-[10px] dark:bg-surface-card ${ringTransition} ${count > 0 ? CARD_RING_SELECTED : CARD_RING}`}>
            <NativeImageWell src={option.item.image} presentation={option.item.imagePresentation} className="size-12 flex-none rounded-xl p-1" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="truncate font-heading text-[13px] font-bold leading-[1.2] text-slate-900 dark:text-slate-50">{option.item.name}</span>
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

// What the meal comes with. Every part can be taken out (No Fries, No Toast),
// like the restaurant's own "Customize" step; never added past what it includes.
function FixedRow({ slot, count, onStep }: { slot: ResolvedBundleSlot; count: number; onStep: (itemId: string, delta: 1 | -1) => void }) {
  const option = slot.resolved[0];
  if (!option) return null;
  const quantity = slot.quantity ?? 1;
  const removed = count === 0;
  return (
    <div className="flex flex-col gap-3 px-5">
      <div className={`flex items-center gap-3 rounded-[18px] bg-white p-[10px] dark:bg-surface-card ${ringTransition} ${removed ? CARD_RING : CARD_RING_SELECTED}`}>
        <NativeImageWell src={option.item.image} presentation={option.item.imagePresentation} className={`size-12 flex-none rounded-xl p-1 ${removed ? "opacity-40" : ""}`} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={`truncate font-heading text-[13px] font-bold leading-[1.2] ${removed ? "text-slate-400 line-through" : "text-slate-900 dark:text-slate-50"}`}>{option.item.name}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{removed ? "Removed" : `${formatMacro("calories", option.nutrition.calories)} cal${quantity > 1 ? " each" : ""}`}</span>
        </span>
        <span className="flex flex-none items-center gap-0.5">
          {count > 0 ? <StepButton kind="remove" label={`Remove one ${option.item.name}`} onClick={() => onStep(option.id, -1)} /> : null}
          {quantity > 1 || count > 0 ? <span aria-live="polite" className="min-w-[22px] text-center font-heading text-sm font-bold tabular-nums">{count}</span> : null}
          {count < quantity ? <StepButton kind="add" label={`Add back ${option.item.name}`} onClick={() => onStep(option.id, 1)} /> : null}
        </span>
      </div>
      {count > 1 ? <div className="px-1"><NativeMacroLine macros={scaleMacros(toMacros(option.nutrition), count)} /></div> : null}
    </div>
  );
}

// Whole-group swap: one pick applies to all N units ("12×"), so rows are
// radios with the group's macros, never steppers. Board 4a.
function GroupRows({ slot, selectedId, onSelect }: { slot: ResolvedBundleSlot; selectedId?: string; onSelect: (id: string) => void }) {
  const quantity = slot.quantity ?? 1;
  const selected = slot.resolved.find((o) => o.id === selectedId);
  return (
    <div className="flex flex-col gap-3 px-5">
      <p className="text-[12.5px] text-slate-500 dark:text-slate-400">One pick sets all {quantity}.</p>
      <div role="radiogroup" aria-label={slot.label} className="flex flex-col gap-2">
        {slot.resolved.map((option) => {
          const isSelected = option.id === selectedId;
          return (
            <button key={option.id} type="button" role="radio" aria-checked={isSelected} onClick={() => onSelect(option.id)}
              className={`flex min-h-16 w-full items-center gap-3 rounded-[18px] bg-white p-[10px] text-left dark:bg-surface-card ${ringTransition} ${isSelected ? CARD_RING_SELECTED : CARD_RING} focus-ring`}>
              <span className="flex h-11 min-w-11 flex-none items-center justify-center rounded-xl bg-[#e5f2ec] px-2 font-heading text-[15px] font-bold text-accent-strong">{quantity}×</span>
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="truncate font-heading text-[13px] font-bold leading-[1.2] text-slate-900 dark:text-slate-50">{optionLabel(option)}</span>
                <NativeMacroLine macros={scaleMacros(toMacros(option.nutrition), quantity)} align="start" />
              </span>
              <Radio selected={isSelected} />
            </button>
          );
        })}
      </div>
      {selected ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-slate-50 p-3 dark:bg-app-background">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">Group total · {quantity} {selected.item.name}</p>
          <NativeMacroLine macros={scaleMacros(toMacros(selected.nutrition), quantity)} />
        </div>
      ) : null}
    </div>
  );
}

const fmt = (value: number | undefined, unit = "") => (typeof value === "number" && Number.isFinite(value) ? `${formatMacro("calories", value)}${unit}` : "—");

// Versions of one item (Chalupa Supreme: chicken, steak, beef): rows per item;
// the picked item opens a compact B3-style table of its versions. Board 4b.
function VariantChoiceRows({ slot, selectedId, onSelect }: { slot: ResolvedBundleSlot; selectedId?: string; onSelect: (id: string) => void }) {
  const groups = slot.resolved.reduce<ResolvedBundleSlot["resolved"][]>((acc, option) => {
    const group = acc.find((g) => g[0].groupId === option.groupId);
    if (group) group.push(option); else acc.push([option]);
    return acc;
  }, []);
  return (
    <div role="radiogroup" aria-label={slot.label} className="flex flex-col gap-2 px-5">
      {groups.map((group) => {
        const picked = group.find((o) => o.id === selectedId);
        const shown = picked ?? group[0];
        const hasVersions = group.length > 1;
        return (
          <div key={shown.groupId} className={`flex flex-col gap-2 rounded-[18px] bg-white p-[10px] dark:bg-surface-card ${ringTransition} ${picked ? CARD_RING_SELECTED : CARD_RING}`}>
            <button type="button" role="radio" aria-checked={Boolean(picked)} onClick={() => onSelect(shown.id)} className="flex min-h-14 w-full items-center gap-3 text-left focus-ring">
              <NativeImageWell src={shown.item.image} presentation={shown.item.imagePresentation} className="size-14 flex-none rounded-xl p-1.5" />
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="truncate font-heading text-[13px] font-bold leading-[1.2] text-slate-900 dark:text-slate-50">{shown.item.name}</span>
                <NativeMacroLine macros={toMacros(shown.nutrition)} align="start" />
              </span>
              <Radio selected={Boolean(picked)} />
            </button>
            {hasVersions && !picked ? <p className="pl-[68px] text-xs text-slate-500 dark:text-slate-400">{group.map((o) => o.variantLabel).join(", ")}</p> : null}
            {hasVersions && picked ? (
              <div className="rounded-2xl bg-slate-50 px-2 pb-1.5 pt-3 dark:bg-app-background">
                <table className="w-full border-collapse text-[12.5px] tabular-nums">
                  <thead>
                    <tr className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                      <th scope="col" className="px-1.5 pb-2 text-left">Version</th>
                      <th scope="col" className="px-1.5 pb-2 text-right">Cal</th>
                      <th scope="col" className="px-1.5 pb-2 text-right">Protein</th>
                      <th scope="col" className="px-1.5 pb-2 text-right">Carbs</th>
                      <th scope="col" className="px-1.5 pb-2 text-right">Fat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.map((option) => {
                      const active = option.id === selectedId;
                      const cell = `h-11 border-t border-surface-well px-1.5 text-right ${active ? "bg-[#e5f2ec] font-heading text-[12px] font-bold" : "font-semibold"}`;
                      return (
                        <tr key={option.id} onClick={() => onSelect(option.id)} className="cursor-pointer">
                          <td className={`${cell} rounded-l-[10px] text-left text-slate-700 dark:text-slate-200`}>
                            <label className="flex min-h-11 cursor-pointer items-center gap-2">
                              <input type="radio" name={`${slot.id}-${option.groupId}`} checked={active} onChange={() => onSelect(option.id)} className="m-0 accent-[#2f7a5a]" />
                              {option.variantLabel}
                            </label>
                          </td>
                          <td className={`${cell} text-slate-900 dark:text-slate-50`}>{fmt(option.nutrition.calories)}</td>
                          <td className={`${cell} text-[#c2410c]`}>{fmt(option.nutrition.protein, "g")}</td>
                          <td className={`${cell} text-[#ca8a04]`}>{fmt(option.nutrition.carbs, "g")}</td>
                          <td className={`${cell} rounded-r-[10px] text-[#2563eb]`}>{fmt(option.nutrition.totalFat, "g")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function Pips({ picked, total }: { picked: number; total: number }) {
  if (total > 8) return null;
  return (
    <div className="flex items-center gap-1.5 px-5" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => <span key={i} className={`h-2 w-6 rounded ${i < picked ? "bg-accent-strong" : "bg-slate-200 dark:bg-divider"}`} />)}
      <span className="ml-1.5 text-[12.5px] text-slate-500 dark:text-slate-400">{picked >= total ? "All picked" : `Pick any mix · ${total - picked} left`}</span>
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
  const topBar = useItemTopBar();

  const logo = (restaurantIndex as { id: string; logo: string }[]).find((r) => r.id === restaurantId)?.logo;
  const complete = isBundleComplete(slots, selection);
  const remaining = bundleRemaining(slots, selection);
  const anyPicked = slots.some((slot) => slot.kind !== "addon" && slot.kind !== "fixed" && slotPicked(selection, slot.id) > 0) || slots.some((s) => s.kind === "fixed");
  const total = bundleTotal(slots, selection);
  const picksForTotal = slots.flatMap((slot) => Object.entries(selection[slot.id] ?? {}).flatMap(([id, count]) => {
    const option = slot.resolved.find((o) => o.id === id);
    return option && count > 0 ? [{ key: `${slot.id}:${id}`, label: optionLabel(option), nutrition: option.nutrition, quantity: count }] : [];
  }));
  // Calories: the rounded-once bundle total (exact parts added, then rounded), so the page matches the list card.
  const summed = sumNutritionWithCoverage(picksForTotal);
  const coverage = summed.coverage.calories === "complete" && Number.isFinite(total.calories)
    ? { ...summed, totals: { ...summed.totals, calories: total.calories } }
    : summed;
  const macros = anyPicked ? (coverage.totals as ReturnType<typeof toMacros>) : EMPTY;
  const islandCoverage = scaleCoverageTotals(coverage, quantity);
  const hasChoiceDefaults = slots.some((slot) => (slot.kind === "choice" || slot.kind === "group") && slot.defaultItemIds?.length);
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
    return option && count > 0 ? [{ slotId: slot.id, slotLabel: slot.label, label: optionLabel(option), item: option.item, count, nutrition: option.nutrition }] : [];
  }));

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface-well dark:bg-app-background">
      <NativeItemTopBar onBack={onBack} title={item.name} image={image} presentation={item.imagePresentation} condensed={topBar.condensed} />
      <div onScroll={topBar.onScroll} className="h-full overflow-y-auto overscroll-contain pb-[calc(200px+var(--safe-area-bottom))]">
        <NativeItemHero image={image} presentation={item.imagePresentation} title={item.name} subtitle={subtitle}
          restaurantName={restaurantName} restaurantLogo={logo} editing={false} macros={macros} />
        {hasChoiceDefaults ? (
          <div className="-mt-3 flex justify-center rounded-b-[28px] bg-white pb-3 dark:bg-surface-card">
            <button type="button" disabled={usingDefaults} onClick={() => setSelection(defaultBundleSelection(item.bundle.slots))}
              className="min-h-9 text-[13px] font-semibold text-accent-strong disabled:text-slate-400 focus-ring">
              {usingDefaults ? "Using defaults" : "Reset to defaults"}
            </button>
          </div>
        ) : null}
        {slots.map((slot, index) => {
          const picked = slotPicked(selection, slot.id);
          if (slot.kind === "fixed") {
            const id = slot.resolved[0]?.id ?? "";
            return (
              <NativeSectionCard key={slot.id} step={index + 1} title={slot.label} aside={picked < (slot.quantity ?? 1) ? `${picked} of ${slot.quantity ?? 1}` : "Included"}>
                <FixedRow slot={slot} count={selection[slot.id]?.[id] ?? 0} onStep={(itemId, delta) => setSelection((s) => stepCount(s, slot, itemId, delta))} />
              </NativeSectionCard>
            );
          }
          if (slot.kind === "group") {
            const selectedId = Object.keys(selection[slot.id] ?? {})[0];
            return (
              <NativeSectionCard key={slot.id} step={index + 1} title={slot.label} aside={`All ${slot.quantity ?? 1}`}>
                <GroupRows slot={slot} selectedId={selectedId} onSelect={(id) => setSelection((s) => setChoice(s, slot.id, id, slot.quantity ?? 1))} />
              </NativeSectionCard>
            );
          }
          if (slot.kind === "choice" && slot.resolved.some((o) => o.variantLabel)) {
            const selectedId = Object.keys(selection[slot.id] ?? {})[0];
            const count = new Set(slot.resolved.map((o) => o.groupId)).size;
            return (
              <NativeSectionCard key={slot.id} step={index + 1} title={slot.label} aside={`${count} ${count === 1 ? "choice" : "choices"}`}>
                <VariantChoiceRows slot={slot} selectedId={selectedId} onSelect={(id) => setSelection((s) => setChoice(s, slot.id, id))} />
              </NativeSectionCard>
            );
          }
          if (slot.kind === "choice") {
            const entries: ChoiceEntry[] = slot.resolved.map((o) => ({ id: o.id, label: optionLabel(o), image: o.item.image, presentation: o.item.imagePresentation, macros: toMacros(o.nutrition) }));
            const selectedId = Object.keys(selection[slot.id] ?? {})[0];
            return (
              <NativeSectionCard key={slot.id} step={index + 1} title={slot.label} aside={`${slot.resolved.length} ${slot.resolved.length === 1 ? "choice" : "choices"}`}>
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
      <div className="absolute inset-x-[10px] bottom-[calc(var(--safe-area-bottom)+22px)] z-30 flex flex-col gap-[10px] rounded-[30px] bg-white px-2 pb-2 pt-3 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6] dark:bg-surface-card">
        {status ? <p className="px-3 text-center text-[13px] font-bold text-slate-900 dark:text-slate-50">{item.name} · {status}</p> : null}
        {anyPicked ? <NutritionBreakdown result={islandCoverage} tableFirst className="px-1" /> : null}
        <MacroTotalRow result={anyPicked ? islandCoverage : { ...islandCoverage, totals: EMPTY }} muted={!anyPicked} />
        {!complete && anyPicked ? <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">Total so far</p> : quantity > 1 ? <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">Total for {quantity}</p> : null}
        <div className="flex gap-1.5">
          <div className="flex h-[52px] items-center rounded-[26px] bg-slate-100 text-slate-900 dark:bg-surface-hover dark:text-slate-50">
            <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity" className="flex h-[52px] w-11 items-center justify-center disabled:opacity-30 focus-ring">
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
            <span className="min-w-4 text-center text-[17px] font-bold tabular-nums">{quantity}</span>
            <button type="button" onClick={() => setQuantity((q) => Math.min(MAX_ORDER_QUANTITY, q + 1))} disabled={quantity >= MAX_ORDER_QUANTITY} aria-label="Increase quantity" className="flex h-[52px] w-11 items-center justify-center disabled:opacity-30 focus-ring">
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
          </div>
          <button type="button" disabled={!complete} onClick={() => onSubmit({ nutrition: total, picks, quantity })}
            className="h-[52px] flex-1 rounded-[26px] bg-accent-strong text-[16.5px] font-bold text-white shadow-elev-brand transition-transform duration-120 active:scale-[.99] disabled:opacity-50 motion-reduce:active:scale-100 focus-ring">
            {complete ? "Add to Order" : status}
          </button>
        </div>
      </div>
    </div>
  );
}
