"use client";
import { BackButton } from "@/components/native/kit/Surface";
import { useEffect, useRef } from "react";
import NativeCustomizeGroupList, { type CustomizeHandlers, type FixedPart } from "./NativeCustomizeGroup";
import type { CustomizeGroup } from "./nativeItemModel";

// Full-screen Customize page behind the Ingredients card's Edit button.
export default function NativeCustomizePage({ open, title, groups, handlers, onClose, initialTab, fixed }: {
  open: boolean; title: string; groups: CustomizeGroup[]; handlers: CustomizeHandlers; onClose: () => void;
  // seq changes on every open, so the list starts on the requested tab each time.
  initialTab?: { id: string; seq: number };
  fixed?: FixedPart[];
}) {
  const doneRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    doneRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Customize" aria-hidden={!open} inert={!open}
      className={`absolute inset-0 z-40 flex flex-col bg-white transition-transform duration-[400ms] ease-[cubic-bezier(.3,.9,.3,1)] motion-reduce:transition-none dark:bg-surface-card ${open ? "translate-x-0" : "pointer-events-none translate-x-full"}`}>
      <div className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-[calc(var(--safe-area-top)+8px)]">
        <BackButton onClick={onClose} />
        <span className="min-w-0 flex-1">
          <span className="block font-heading text-lg font-bold leading-tight tracking-[-0.02em] text-slate-900 dark:text-slate-50">Customize</span>
          <span className="block truncate text-[12.5px] text-slate-500 dark:text-slate-400">{title}</span>
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
        <NativeCustomizeGroupList key={initialTab?.seq} groups={groups} handlers={handlers} initialTabId={initialTab?.id} fixed={fixed} />
      </div>
      <div className="shrink-0 px-4 pb-[max(18px,var(--safe-area-bottom))] pt-3">
        <button ref={doneRef} type="button" onClick={onClose} className="h-[52px] w-full rounded-full bg-[#2f7a5a] text-base font-bold text-white focus-ring">Done</button>
      </div>
    </div>
  );
}
