"use client";
import { useCallback, useState, type UIEvent } from "react";
import type { ItemImagePresentation } from "@/types/menu";
import NativeImageWell from "./NativeImageWell";

// Past this point the hero's name has gone under the bar.
const SHOW_AT = 300;

// The item page's scroll state for its top bar. Reset when another item opens.
export function useItemTopBar() {
  const [condensed, setCondensed] = useState(false);
  const onScroll = useCallback((event: UIEvent<HTMLElement>) => {
    const next = event.currentTarget.scrollTop > SHOW_AT;
    setCondensed((current) => (current === next ? current : next));
  }, []);
  return { condensed, onScroll };
}

// One top row on every item page: the back button always, and once the hero
// scrolls away, a white bar with a small photo and the item's name.
export default function NativeItemTopBar({ onBack, title, image, presentation, condensed }: {
  onBack: () => void; title: string; image?: string; presentation?: ItemImagePresentation; condensed: boolean;
}) {
  return (
    <div className="absolute inset-x-0 top-0 z-30">
      <div aria-hidden="true" className={`absolute inset-0 bg-white shadow-[0_1px_0_#e2e8f0] transition-opacity duration-200 motion-reduce:transition-none dark:bg-surface-card ${condensed ? "opacity-100" : "opacity-0"}`} />
      <div className="relative flex items-center gap-2.5 px-4 pb-2 pt-[calc(var(--safe-area-top)+4px)]">
        <button type="button" onClick={onBack} aria-label="Back" className={`flex size-10 shrink-0 items-center justify-center rounded-full text-slate-900 transition-[background-color,box-shadow] duration-200 focus-ring dark:text-slate-50 ${condensed ? "bg-slate-100 dark:bg-surface-hover" : "bg-white shadow-[0_2px_10px_rgba(15,23,42,0.12)] dark:bg-surface-card"}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div aria-hidden={!condensed} className={`flex min-w-0 flex-1 items-center gap-2.5 transition-[opacity,transform] duration-200 motion-reduce:transition-none ${condensed ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-1 opacity-0"}`}>
          {image ? <NativeImageWell src={image} presentation={presentation} className="size-9 shrink-0 rounded-[11px] bg-surface-well p-0.5 dark:bg-app-background" /> : null}
          <span className="min-w-0 truncate font-heading text-[15px] font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-50">{title}</span>
        </div>
      </div>
    </div>
  );
}
