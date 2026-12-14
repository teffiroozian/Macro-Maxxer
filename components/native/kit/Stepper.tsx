import { Check, Minus, Plus, Trash2 } from "lucide-react";

// S4 stepper (Tef's pick, 2026-12-14): a slate track holding raised white buttons.
// Not added: the track holds one white + button. Added: the track grows to trash/−, the count,
// and a + that turns solid green with a white icon, so added items stand out the way picked
// build-your-own ingredients do.
const track = "flex h-10 shrink-0 items-center rounded-full bg-slate-100 p-1 dark:bg-surface-hover";
const knob = "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 active:opacity-80 disabled:cursor-default disabled:opacity-40 focus-ring motion-reduce:transition-none";
const raised = "bg-white shadow-[0_1px_3px_rgba(15,23,42,0.15)] dark:bg-control";

export function StepperButton({ kind, label, onClick, disabled, green = false }: {
  kind: "plus" | "minus" | "trash";
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  // The + of an added item: solid green, white icon.
  green?: boolean;
}) {
  const Icon = kind === "plus" ? Plus : kind === "minus" ? Minus : Trash2;
  const tone = green ? "bg-accent-strong text-white" : `${raised} ${kind === "plus" ? "text-accent-strong" : "text-slate-700 dark:text-slate-200"}`;
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className={`${knob} ${tone}`}>
      <Icon size={kind === "trash" ? 15 : 16} strokeWidth={kind === "trash" ? 2.4 : 3} aria-hidden="true" />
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
  if (count <= 0 && min === 0) {
    return (
      <span className={track}>
        <StepperButton kind="plus" label={addLabel ?? `Add ${name}`} onClick={onIncrement} disabled={max <= 0} />
      </span>
    );
  }
  const removes = count === 1 && min === 0;
  return (
    <span className={track}>
      <StepperButton kind={removes ? "trash" : "minus"} label={removes ? `Remove ${name}` : `One fewer ${name}`} onClick={onDecrement} disabled={count <= min} />
      <span aria-live="polite" aria-label={`${name}, ${count}`} className="min-w-[22px] px-0.5 text-center font-heading text-[15px] font-bold tabular-nums text-slate-900 dark:text-slate-50">{count}</span>
      <StepperButton kind="plus" label={`One more ${name}`} onClick={onIncrement} disabled={count >= max} green />
    </span>
  );
}

// A one-tap pick (build-your-own ingredient): white + on the track, or a green check on a light green track once picked.
// `single` rows (pick one) show an empty white circle instead of +.
export function PickMark({ on, single = false }: { on: boolean; single?: boolean }) {
  return (
    <span aria-hidden="true" className={`flex h-10 shrink-0 items-center rounded-full p-1 transition-colors duration-150 motion-reduce:transition-none ${on ? "bg-[#e7f3ee] dark:bg-accent-strong/20" : "bg-slate-100 dark:bg-surface-hover"}`}>
      <span className={`flex size-8 items-center justify-center rounded-full ${on ? "bg-accent-strong text-white" : `${raised} text-accent-strong`}`}>
        {on ? <Check size={16} strokeWidth={3.2} /> : single ? null : <Plus size={16} strokeWidth={3} />}
      </span>
    </span>
  );
}
