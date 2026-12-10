"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export const CARD_RING = "shadow-[0_0_0_1px_#e9edf2,0_6px_16px_-12px_rgba(15,23,42,0.25)]";
export const CARD_RING_SELECTED = "shadow-[0_0_0_2px_#047857,0_10px_24px_-12px_rgba(4,120,87,0.45)]";
export const ringTransition = "transition-shadow duration-200 motion-reduce:transition-none";

export function Radio({ selected }: { selected: boolean }) {
  return (
    <span aria-hidden="true" className={`flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 bg-white dark:bg-surface-card ${ringTransition} ${selected ? "border-accent-strong" : "border-slate-300"}`}>
      <span className={`size-2.5 rounded-full bg-accent-strong transition-opacity duration-200 motion-reduce:transition-none ${selected ? "opacity-100" : "opacity-0"}`} />
    </span>
  );
}

export function CheckBadge({ selected, size = 24, className = "" }: { selected: boolean; size?: number; className?: string }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={`absolute flex items-center justify-center rounded-full bg-accent-strong transition-opacity duration-200 motion-reduce:transition-none ${selected ? "opacity-100" : "opacity-0"} ${className}`}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none"><path d="M20 6 9 17l-5-5" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}

function scrollParent(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node && !/(auto|scroll)/.test(getComputedStyle(node).overflowY)) node = node.parentElement;
  return node;
}

export default function NativeSectionCard({ step, title, aside, action, sub, children, collapsible = false }: {
  step: number; title: string; aside?: string; action?: ReactNode; sub?: ReactNode; children: ReactNode;
  // Tapping the title row (or the arrow on the right) folds the card down to its title.
  collapsible?: boolean;
}) {
  const [open, setOpen] = useState(true);
  const bodyId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const heading = (
    <>
      <span aria-hidden="true" className="font-heading text-[13px] font-bold text-slate-400">{String(step).padStart(2, "0")}</span>
      <h2 className="text-lg font-bold tracking-[-0.01em] text-slate-900 dark:text-slate-50">{title}</h2>
    </>
  );
  // Stuck: the header is pinned and the card's top has scrolled past it. Then it covers the
  // strip above it (so rows don't show behind the back button) and draws a hairline under it.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const section = sectionRef.current;
    const header = headerRef.current;
    const scroller = section && scrollParent(section);
    if (!section || !header || !scroller) return;
    let frame = 0;
    const check = () => { frame = 0; setStuck(section.getBoundingClientRect().top < header.getBoundingClientRect().top - 1); };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    check();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => { scroller.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);
  if (!collapsible) {
    return (
      <section className="mt-2 flex flex-col gap-4 rounded-[28px] bg-white pb-6 pt-[22px] dark:bg-surface-card">
        <div className={`flex gap-[10px] px-5 ${action ? "items-center" : "items-baseline"}`}>
          {heading}
          {aside ? <span className="ml-auto text-[12.5px] text-slate-500 dark:text-slate-400">{aside}</span> : null}
          {action}
        </div>
        {sub ? <div className="-mt-3 px-5 pl-[48px]">{sub}</div> : null}
        {children}
      </section>
    );
  }
  const toggle = () => {
    // Closing a long card from its stuck header: first line the card's top up with the
    // header's spot, so the card folds up in place instead of the page jumping elsewhere.
    const section = sectionRef.current;
    const header = headerRef.current;
    if (open && section && header) {
      const stuckAt = header.getBoundingClientRect().top;
      const offset = section.getBoundingClientRect().top - stuckAt;
      if (offset < 0) {
        const scroller = scrollParent(section);
        if (scroller) scroller.scrollTop += offset;
        else window.scrollBy(0, offset);
      }
    }
    setOpen((v) => !v);
  };
  return (
    <section ref={sectionRef} className={`mt-2 flex flex-col rounded-[28px] bg-white transition-[padding] duration-300 ease-out motion-reduce:transition-none dark:bg-surface-card ${open ? "pb-0" : "pb-[14px]"}`}>
      {/* The header sticks under the back button while its card scrolls by, so a long card can always be closed. */}
      <div ref={headerRef} className={`sticky top-[calc(var(--safe-area-top)+52px)] z-10 flex min-h-8 items-center gap-2 bg-white px-5 pb-2 pt-[22px] dark:bg-surface-card ${stuck ? "shadow-[0_1px_0_#f1f5f9] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-[calc(var(--safe-area-top)+52px)] before:bg-white" : "rounded-t-[28px]"}`}>
        <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={toggle} className="flex min-h-8 flex-1 cursor-pointer items-center gap-[10px] text-left focus-ring">
          {heading}
          {aside ? <span className="ml-auto text-[12.5px] text-slate-500 dark:text-slate-400">{aside}</span> : null}
        </button>
        {open ? action : null}
        {/* Same toggle as the title; kept out of the tab order so it isn't announced twice. */}
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={toggle} className="-mr-1.5 flex size-8 cursor-pointer items-center justify-center text-slate-400">
          <svg width="14" height="14" viewBox="0 0 12 12" className={`transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}>
            <path d="m2.5 4.5 3.5 3.5 3.5-3.5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {/* Rows 1fr → 0fr animates to the content's real height both ways. */}
      <div id={bodyId} inert={!open} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 overflow-hidden">
          {/* The bottom padding sits inside the clip so selected rings and shadows aren't cut off. */}
          <div className="flex flex-col gap-4 pb-6 pt-2">
            {sub ? <div className="-mt-3 px-5 pl-[48px]">{sub}</div> : null}
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}

export const railClass = "flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 pt-1 [scroll-padding:0_20px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
