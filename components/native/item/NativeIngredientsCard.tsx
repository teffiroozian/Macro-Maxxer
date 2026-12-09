"use client";
import { useState } from "react";
import type { IngredientTile } from "./nativeItemModel";

const PREVIEW = 6;

const SwapIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 3l4 4-4 4" /><path d="M20 7H4" /><path d="M8 21l-4-4 4-4" /><path d="M4 17h16" />
  </svg>
);
const PlusIcon = () => (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" /></svg>
);

const STATUS_LABEL = { swapped: "swapped in", added: "added", removed: "removed" } as const;

function TileBody({ tile }: { tile: IngredientTile }) {
  return (
    <>
      <span className="relative flex size-[78px] items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tile.image} alt="" className="size-[66px] object-contain" />
        {tile.status === "swapped" || tile.status === "added" ? (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex size-6 items-center justify-center rounded-full bg-[#2f7a5a] shadow-[0_0_0_3px_#fff]">
            {tile.status === "swapped" ? <SwapIcon /> : <PlusIcon />}
          </span>
        ) : null}
      </span>
      <span className={`text-[13px] font-semibold leading-[1.2] text-slate-700 dark:text-slate-200 ${tile.status === "removed" ? "line-through" : ""}`}>
        {tile.name}
        {tile.status !== "default" ? <span className="sr-only">, {STATUS_LABEL[tile.status]}</span> : null}
      </span>
    </>
  );
}

// Panera-style grid of what's on the item; three across, first six, then "See all".
// Tiles you can change are buttons that open Customize on their tab; fixed parts are plain.
export function NativeIngredientsGrid({ tiles, onOpenTab }: { tiles: IngredientTile[]; onOpenTab?: (tabId: string) => void }) {
  const [open, setOpen] = useState(false);
  const shown = open ? tiles : tiles.slice(0, PREVIEW);
  return (
    <div className="px-5">
      <ul className="grid grid-cols-3 items-start gap-x-2 gap-y-[18px]">
        {shown.map((tile) => (
          <li key={tile.key} className={tile.status === "removed" ? "opacity-40" : ""}>
            {tile.tabId && onOpenTab ? (
              <button type="button" onClick={() => onOpenTab(tile.tabId!)} aria-label={`${tile.name}${tile.status !== "default" ? `, ${STATUS_LABEL[tile.status]}` : ""}. Change`}
                className="flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl text-center active:opacity-80 focus-ring">
                <TileBody tile={tile} />
              </button>
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-center"><TileBody tile={tile} /></div>
            )}
          </li>
        ))}
      </ul>
      {tiles.length > PREVIEW ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
          className="mx-auto mt-[22px] flex h-9 items-center gap-[5px] px-1.5 text-[13.5px] font-semibold text-slate-700 underline decoration-slate-300 underline-offset-[3px] focus-ring dark:text-slate-200">
          {open ? "Show less" : `See all ${tiles.length} ingredients`}
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className={`transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}>
            <path d="m2.5 4.5 3.5 3.5 3.5-3.5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}

export function NativeEditButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="ml-auto flex h-8 items-center gap-1.5 rounded-full bg-[#f1f5f9] px-[13px] text-[13.5px] font-bold text-slate-900 focus-ring dark:bg-surface-hover dark:text-slate-50">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
      Edit
    </button>
  );
}

// Quiet "Reset to default": tapping reveals a check and an X in the same grey.
export function NativeResetLink({ onReset }: { onReset: () => void }) {
  const [asking, setAsking] = useState(false);
  const icon = "flex size-7 items-center justify-center rounded-full text-slate-400 focus-ring";
  return (
    <div className="flex h-7 items-center text-[12.5px] font-medium text-slate-400">
      <button type="button" aria-expanded={asking} onClick={() => setAsking((v) => !v)} className="focus-ring">Reset to default</button>
      <span className={`flex items-center overflow-hidden transition-[max-width,opacity] duration-200 ease-out motion-reduce:transition-none ${asking ? "max-w-[72px] opacity-100" : "max-w-0 opacity-0"}`}>
        <button type="button" tabIndex={asking ? 0 : -1} aria-label="Confirm reset to default" onClick={() => { setAsking(false); onReset(); }} className={`ml-1 ${icon}`}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6" /></svg>
        </button>
        <button type="button" tabIndex={asking ? 0 : -1} aria-label="Cancel reset" onClick={() => setAsking(false)} className={icon}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </span>
    </div>
  );
}
