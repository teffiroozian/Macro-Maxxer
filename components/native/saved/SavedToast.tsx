"use client";
import { useEffect } from "react";

export type SavedNotice = { id: number; text: string; undo?: () => void };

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
  const { undo } = notice;
  // A small light pill, centered and only as wide as its words.
  return (
    <div className={`pointer-events-none fixed inset-x-4 ${raised ? "bottom-[calc(var(--native-nav-bottom)+138px)]" : "bottom-[calc(var(--native-nav-bottom)+74px)]"} z-[var(--z-nav)] flex justify-center`}>
      <div role="status" className={`native-home-reveal pointer-events-auto flex h-11 max-w-full items-center gap-1 rounded-full border border-black/8 bg-white text-slate-900 shadow-elev-3 ${undo ? "pl-4 pr-1" : "px-4"}`}>
        <p className="min-w-0 truncate text-[14px] font-semibold">{notice.text}</p>
        {undo ? <button type="button" onClick={() => { undo(); onClose(); }} className="h-9 shrink-0 cursor-pointer rounded-full px-3 text-[14px] font-bold text-accent-strong active:bg-slate-100 focus-ring">Undo</button> : null}
      </div>
    </div>
  );
}
