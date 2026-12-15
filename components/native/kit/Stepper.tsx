"use client";
import { useEffect, useRef } from "react";
import { Check, Minus, Plus, Trash2 } from "lucide-react";
import { flyToBagIfAdded } from "@/lib/native/flyToBag";

// S4 stepper (Tef's pick, 2026-12-14): a slate track holding raised white buttons.
// Not added: the track holds one white + button. Added: the track grows to trash/−, the count,
// and a + that turns solid green with a white icon, so added items stand out the way picked
// build-your-own ingredients do.
// 2026-12-15 (Tef): the change between the two is a smooth slide, not a jump, so both states are
// one element: the trash and count sit in a column that opens from zero width. The count is in
// the body font (the heading font read too big next to the buttons) and pops when it changes.
const track = "flex h-[34px] shrink-0 items-center rounded-full bg-slate-100 p-[3px] dark:bg-surface-hover";
const knob = "relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,transform] duration-200 active:scale-90 disabled:cursor-default disabled:opacity-40 before:absolute before:-inset-1.5 before:content-[''] focus-ring motion-reduce:transition-none";
const raised = "bg-white shadow-[0_1px_3px_rgba(15,23,42,0.15)] dark:bg-control";
const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function StepperButton({ kind, label, onClick, disabled, green = false, hidden = false }: {
  kind: "plus" | "minus" | "trash";
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  // The + of an added item: solid green, white icon.
  green?: boolean;
  // Folded away (the closed half of a stepper): out of the tab order.
  hidden?: boolean;
}) {
  const Icon = kind === "plus" ? Plus : kind === "minus" ? Minus : Trash2;
  const tone = green ? "bg-accent-strong text-white" : `${raised} ${kind === "plus" ? "text-accent-strong" : "text-slate-700 dark:text-slate-200"}`;
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled} tabIndex={hidden ? -1 : undefined} className={`${knob} ${tone}`}>
      <Icon size={14} strokeWidth={kind === "trash" ? 2.3 : 2.8} aria-hidden="true" />
    </button>
  );
}

export default function Stepper({ name, count, max = 99, min = 0, onDecrement, onIncrement, addLabel }: {
  name: string;
  count: number;
  max?: number;
  min?: number;
  onDecrement: () => void;
  onIncrement: () => void;
  // Label for the lone + when nothing is added yet.
  addLabel?: string;
}) {
  const added = count > 0 || min > 0;
  const number = useRef<HTMLSpanElement>(null);
  const before = useRef(count);
  useEffect(() => {
    if (before.current === count) return;
    const up = count > before.current;
    before.current = count;
    if (count > 0 && !calm()) number.current?.animate([{ transform: `translateY(${up ? 5 : -5}px)`, opacity: 0.2 }, { transform: "translateY(0)", opacity: 1 }], { duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  }, [count]);
  const removes = count <= 1 && min === 0;
  const box = useRef<HTMLSpanElement>(null);
  // The first add of an item flies a photo of it into the bag (F1); more of the same don't.
  const increment = () => { if (count === 0) flyToBagIfAdded(box.current); onIncrement(); };
  return (
    <span ref={box} className={track}>
      {/* The clip box reaches 3px past the buttons so their shadows are not cut. */}
      <span aria-hidden={added ? undefined : true} className={`grid transition-[grid-template-columns,opacity] duration-200 ease-out motion-reduce:transition-none ${added ? "grid-cols-[1fr] opacity-100" : "pointer-events-none grid-cols-[0fr] opacity-0"}`}>
        <span className="-my-[3px] -ml-[3px] flex min-w-0 items-center overflow-hidden py-[3px] pl-[3px]">
          <StepperButton kind={removes ? "trash" : "minus"} label={removes ? `Remove ${name}` : `One fewer ${name}`} onClick={onDecrement} disabled={!added || count <= min} hidden={!added} />
          <span ref={number} aria-live="polite" aria-label={`${name}, ${count}`} className="min-w-[26px] px-1.5 text-center text-[15px] font-semibold leading-none tabular-nums text-slate-900 dark:text-slate-50">{Math.max(count, 1)}</span>
        </span>
      </span>
      <StepperButton kind="plus" label={added ? `One more ${name}` : addLabel ?? `Add ${name}`} onClick={increment} disabled={added ? count >= max : max <= 0} green={added} />
    </span>
  );
}

// A one-tap pick (build-your-own ingredient): white + on the track, or a green check on a light green track once picked.
// `single` rows (pick one) show an empty white circle instead of +.
export function PickMark({ on, single = false }: { on: boolean; single?: boolean }) {
  return (
    <span aria-hidden="true" className={`flex h-[34px] shrink-0 items-center rounded-full p-[3px] transition-colors duration-150 motion-reduce:transition-none ${on ? "bg-[#e7f3ee] dark:bg-accent-strong/20" : "bg-slate-100 dark:bg-surface-hover"}`}>
      <span className={`flex size-7 items-center justify-center rounded-full ${on ? "bg-accent-strong text-white" : `${raised} text-accent-strong`}`}>
        {on ? <Check size={14} strokeWidth={3.2} /> : single ? null : <Plus size={13} strokeWidth={3} />}
      </span>
    </span>
  );
}
