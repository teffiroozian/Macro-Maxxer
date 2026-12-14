"use client";
import { useEffect, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { MAX_ORDER_QUANTITY } from "@/components/native/item/NativeOrderIsland";
import Button from "./Button";
import { MacroStack, type MacroCoverages, type MacroValues } from "./MacroDisplay";

// The one floating island (audit A2.5): item page, builders, bundles and the
// Order bar. Same position above the tab bar, same 30px card, same parts top
// to bottom: a summary row that opens a review, the macro total (M, dividers),
// then quantity and the Large main button.
// The island card and its two spots, shared by every floating bar.
export const islandCard = "z-30 mx-auto flex max-w-[464px] flex-col gap-2.5 rounded-[30px] bg-white px-2 pb-2 pt-2.5 text-slate-900 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6] dark:bg-surface-card dark:text-slate-50";
// Above the tab bar (builders, Order bar) or at the foot of a full-screen page (item, bundle).
export const islandAboveTabs = "fixed inset-x-[10px] bottom-[calc(var(--native-nav-bottom)+72px)]";
export const islandOnPage = "absolute inset-x-[10px] bottom-[calc(var(--safe-area-bottom)+22px)]";

export default function Island({ title, summary, avatars, open = false, onToggle, review, values, coverage, muted, quantity, onQuantity, action, label, offset = 72 }: {
  title: string;
  // Shown after the title while closed ("2 items", "Pick your ingredients").
  summary?: string;
  avatars?: ReactNode;
  open?: boolean;
  // Without it the summary row is plain text (nothing to review).
  onToggle?: (open: boolean) => void;
  review?: ReactNode;
  values: MacroValues;
  coverage?: MacroCoverages;
  muted?: boolean;
  quantity?: number;
  onQuantity?: (quantity: number) => void;
  action: { label: string; onClick: () => void; disabled?: boolean; dim?: boolean };
  label?: string;
  // Distance above the tab bar.
  offset?: number;
}) {
  const expanded = open && Boolean(review);
  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onToggle?.(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, onToggle]);
  return (
    <>
      <div aria-hidden="true" onClick={() => onToggle?.(false)} className={`fixed inset-0 z-[29] bg-slate-900/40 transition-opacity duration-300 motion-reduce:transition-none ${expanded ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <section aria-label={label ?? title} style={{ bottom: `calc(var(--native-nav-bottom) + ${offset}px)` }}
        className={`fixed inset-x-[10px] ${islandCard}`}>
        <button type="button" aria-expanded={onToggle ? expanded : undefined} disabled={!onToggle || !review} onClick={() => onToggle?.(!open)}
          className="flex h-11 cursor-pointer items-center gap-2 rounded-[22px] pl-1.5 pr-2 text-left disabled:cursor-default focus-ring">
          {expanded || !avatars ? null : <span aria-hidden="true" className="flex pl-2">{avatars}</span>}
          <span className={`min-w-0 flex-1 truncate ${expanded ? "pl-1.5 font-heading text-[17px] font-bold tracking-[-0.02em]" : `${avatars ? "" : "pl-1.5 "}text-sm font-bold`}`}>
            {expanded || !summary ? title : `${title} · ${summary}`}
          </span>
          {onToggle && review ? (
            <span className="flex shrink-0 items-center gap-[3px] text-sm font-extrabold text-accent-strong">
              {expanded ? "Hide" : "Review"}{expanded ? <ChevronDown size={16} strokeWidth={2.8} aria-hidden="true" /> : <ChevronUp size={16} strokeWidth={2.8} aria-hidden="true" />}
            </span>
          ) : null}
        </button>
        {review ? (
          <div inert={!expanded} className={`-mt-1 grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.25,0.8,0.3,1)] motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "-mb-2.5 grid-rows-[0fr] opacity-0"}`}>
            <div className="min-h-0 overflow-hidden">
              <div className="overflow-y-auto overscroll-contain px-2" style={{ maxHeight: "max(180px, calc(var(--app-viewport-height) - var(--safe-area-top) - var(--native-nav-bottom) - 400px))" }}>{review}</div>
            </div>
          </div>
        ) : null}
        <div className="mx-2 h-px bg-surface-well dark:bg-app-background" />
        <MacroStack values={values} coverage={coverage} muted={muted} dividers live />
        {quantity !== undefined && quantity > 1 ? <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">Total for {quantity}</p> : null}
        <div className="flex gap-1.5">
          {quantity !== undefined && onQuantity ? (
            <div className="flex h-[52px] items-center rounded-[26px] bg-slate-200/80 dark:bg-surface-hover">
              <button type="button" onClick={() => onQuantity(quantity - 1)} disabled={quantity <= 1} aria-label="Decrease quantity" className="flex h-[52px] w-11 cursor-pointer items-center justify-center disabled:opacity-30 focus-ring">
                <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
              </button>
              <span className="min-w-4 text-center text-[17px] font-bold tabular-nums" aria-label={`Quantity ${quantity}`}>{quantity}</span>
              <button type="button" onClick={() => onQuantity(quantity + 1)} disabled={quantity >= MAX_ORDER_QUANTITY} aria-label="Increase quantity" className="flex h-[52px] w-11 cursor-pointer items-center justify-center disabled:opacity-30 focus-ring">
                <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
              </button>
            </div>
          ) : null}
          <Button size="l" className={`flex-1 ${action.dim ? "opacity-70" : ""}`} onClick={action.onClick} disabled={action.disabled}>{action.label}</Button>
        </div>
      </section>
    </>
  );
}
