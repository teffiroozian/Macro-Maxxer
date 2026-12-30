"use client";
import { useEffect, useLayoutEffect, useState } from "react";

// action: one follow-up in place of Undo, such as "Add to order" after a meal is updated.
export type SavedNotice = { id: number; text: string; undo?: () => void; action?: { label: string; run: () => void } };

export default function SavedToast({ notice, onClose, raised = false }: {
  notice: SavedNotice;
  onClose: () => void;
  // Clears the Order page's buttons above the navigation.
  raised?: boolean;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 4500);
    return () => window.clearTimeout(timer);
  }, [notice.id, onClose]);
  // Sits just above whatever floats at the bottom of the screen (the order
  // bar, a builder's macro island, the Order page's buttons), never on it.
  const [above, setAbove] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const tops = [...document.querySelectorAll<HTMLElement>("[data-floating-island]")]
        .map((element) => element.getBoundingClientRect())
        .filter((rect) => rect.height > 0 && rect.top < window.innerHeight)
        .map((rect) => rect.top);
      setAbove(tops.length ? window.innerHeight - Math.min(...tops) + 10 : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    document.querySelectorAll("[data-floating-island]").forEach((element) => observer.observe(element));
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [notice.id]);
  const { action } = notice;
  const undo = action?.run ?? notice.undo;
  // A small light pill, centered and only as wide as its words.
  return (
    <div style={above !== null ? { bottom: above } : undefined} className={`pointer-events-none fixed inset-x-4 ${above !== null ? "" : raised ? "bottom-[calc(var(--native-nav-bottom)+138px)]" : "bottom-[calc(var(--native-nav-bottom)+74px)]"} z-[var(--z-nav)] flex justify-center`}>
      <div role="status" className={`native-home-reveal pointer-events-auto flex h-11 max-w-full items-center gap-1 rounded-full border border-black/8 bg-white text-slate-900 shadow-elev-3 ${undo ? "pl-4 pr-1" : "px-4"}`}>
        <p className="min-w-0 truncate text-[14px] font-semibold">{notice.text}</p>
        {undo ? <button type="button" onClick={() => { undo(); onClose(); }} className="h-9 shrink-0 cursor-pointer rounded-full px-3 text-[14px] font-bold text-accent-strong active:bg-slate-100 focus-ring">{action?.label ?? "Undo"}</button> : null}
      </div>
    </div>
  );
}
