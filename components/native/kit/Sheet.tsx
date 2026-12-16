"use client";
import { useRubberBand } from "@/hooks/useRubberBand";
import { useId, useRef, type ComponentType, type FormEvent, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import SavedSheet from "@/components/native/saved/SavedSheet";
import { card } from "@/components/native/saved/savedStyles";
import Button from "./Button";

// Three sheet types on one shell (audit A2.2). Same corners, grabber, keyboard
// lift and header layout everywhere:
//   action   a list of actions; tapping one runs it (the caller closes)
//   content  something to read or pick
// Action and content sheets have no Done button: swipe down (or tap outside)
// closes them, as in iOS (Tef, 2026-12-14).
//   form     settings or a confirm; round X top right, slate second + main button
type Common = {
  title: string;
  subtitle?: ReactNode;
  // Picture left of the title (a meal photo, a restaurant logo).
  lead?: ReactNode;
  // Count next to the title (active filters).
  badge?: number;
  onClose: () => void;
  tall?: boolean;
  // Where focus lands on open; defaults to the close button / first action.
  initialFocusRef?: RefObject<HTMLElement | null>;
};

export type SheetAction = { label: string; icon?: ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>; destructive?: boolean; onSelect: () => void };

function Header({ id, title, subtitle, lead, badge, right }: { id: string; title: string; subtitle?: ReactNode; lead?: ReactNode; badge?: number; right?: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-3 px-5 pb-3 pt-2.5">
      {lead ? <span className="shrink-0">{lead}</span> : null}
      <span className="block min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <h2 id={id} className="truncate font-heading text-[18px] font-bold leading-[25px] tracking-[-0.02em] [overflow-wrap:anywhere]">{title}</h2>
          {badge ? <span className="flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-accent-strong px-1.5 text-[13px] font-bold text-white">{badge}<span className="sr-only"> active</span></span> : null}
        </span>
        {subtitle ? <span className="mt-0.5 block truncate text-sm text-slate-500 dark:text-slate-400">{subtitle}</span> : null}
      </span>
      {right}
    </div>
  );
}

// A sheet's scrolling body: a drag with nothing more to scroll gives a little and springs back
// instead of scrolling the page behind (Tef, 2026-12-16: every panel and pop-up).
function Body({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useRubberBand(ref);
  return <div ref={ref} className={className}>{children}</div>;
}

// body: shown in place of the actions, in the same sheet (renaming a saved meal).
export function ActionSheet({ title, subtitle, lead, onClose, actions, body }: Common & { actions: SheetAction[]; body?: ReactNode }) {
  const id = useId();
  const first = useRef<HTMLButtonElement>(null);
  return (
    <SavedSheet titleId={id} onClose={onClose} initialFocusRef={first}>
      <Header id={id} title={title} subtitle={subtitle} lead={lead} />
      <Body className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,var(--safe-area-bottom))]">
        {body ?? <ul className={`overflow-hidden rounded-3xl ${card}`}>
          {actions.map(({ label, icon: Icon, destructive, onSelect }, index) => (
            <li key={label} className="border-t border-slate-100 first:border-t-0 dark:border-divider">
              <button ref={index === 0 ? first : undefined} type="button" onClick={onSelect}
                className={`flex h-[52px] w-full cursor-pointer items-center gap-3.5 px-[18px] text-left text-base font-medium active:bg-slate-50 dark:active:bg-surface-hover focus-ring ${destructive ? "text-error dark:text-red-400" : ""}`}>
                {Icon ? <Icon size={20} strokeWidth={2.2} aria-hidden={true} /> : null}
                {label}
              </button>
            </li>
          ))}
        </ul>}
      </Body>
    </SavedSheet>
  );
}

export function ContentSheet({ title, subtitle, lead, badge, onClose, tall, initialFocusRef, extra, children }: Common & { extra?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <SavedSheet titleId={id} onClose={onClose} initialFocusRef={initialFocusRef} tall={tall}>
      <Header id={id} title={title} subtitle={subtitle} lead={lead} badge={badge}
        right={extra ? <span className="-mr-1 flex shrink-0 items-center gap-1">{extra}</span> : undefined} />
      <Body className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,var(--safe-area-bottom))]">{children}</Body>
    </SavedSheet>
  );
}

export function FormSheet({ title, subtitle, lead, badge, onClose, tall, initialFocusRef, children, secondary, primary, onSubmit }: Common & {
  children?: ReactNode;
  // focus: lands here on open (the safe choice on confirms, "Keep order").
  secondary?: { label: string; onClick: () => void; focus?: boolean };
  // label may be live text (e.g. "Show 42 items").
  primary: { label: ReactNode; onClick?: () => void; destructive?: boolean; disabled?: boolean };
  // Makes the sheet a form: Return in a field and the main button both submit.
  onSubmit?: () => void;
}) {
  const id = useId();
  const close = useRef<HTMLButtonElement>(null);
  const second = useRef<HTMLButtonElement>(null);
  const focusSecond = Boolean(secondary?.focus);
  const Wrap = onSubmit ? "form" : "div";
  return (
    <SavedSheet titleId={id} onClose={onClose} initialFocusRef={initialFocusRef ?? (focusSecond ? second : close)} tall={tall}>
      <Wrap className="flex min-h-0 flex-1 flex-col" {...(onSubmit ? { onSubmit: (event: FormEvent) => { event.preventDefault(); onSubmit(); } } : {})}>
      <Header id={id} title={title} subtitle={subtitle} lead={lead} badge={badge}
        right={(
          <button ref={close} type="button" onClick={onClose} aria-label="Close" className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-200/80 text-slate-900 active:opacity-80 focus-ring dark:bg-surface-hover dark:text-slate-50">
            <X size={15} strokeWidth={3} aria-hidden="true" />
          </button>
        )} />
      {children ? <Body className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</Body> : null}
      <div className={`grid shrink-0 gap-2 border-t border-slate-200/70 px-5 pb-[max(1.25rem,var(--safe-area-bottom))] pt-3 dark:border-divider ${secondary ? "grid-cols-[minmax(96px,auto)_1fr]" : ""}`}>
        {secondary ? <Button ref={second} kind="secondary" onClick={secondary.onClick}>{secondary.label}</Button> : null}
        <Button type={onSubmit ? "submit" : "button"} kind={primary.destructive ? "danger" : "primary"} onClick={primary.onClick} disabled={primary.disabled}><span aria-live="polite">{primary.label}</span></Button>
      </div>
      </Wrap>
    </SavedSheet>
  );
}
