import type { Nutrition } from "@/types/nutrition";

// Sodium, sugars and fiber at a glance, styled like the header's macro row; the full label opens from here.
// lineless: the card has no title above the numbers (Order page puts it outside), so no dividing line.
export default function NativeFactsCard({ nutrition, onOpen, lineless = false, link = "Full label", label = "Open the full nutrition label" }: { nutrition: Nutrition; onOpen: () => void; lineless?: boolean; link?: string; label?: string }) {
  const cells = [
    { label: "Sodium", value: nutrition.sodium, unit: "mg" },
    { label: "Sugars", value: nutrition.sugars, unit: "g" },
    { label: "Fiber", value: nutrition.fiber, unit: "g" },
  ].filter((cell): cell is typeof cell & { value: number } => typeof cell.value === "number" && Number.isFinite(cell.value));
  // The whole card opens the label: the numbers, the space between, and "Full label" at the bottom right.
  return (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} aria-label={label} className="flex w-full cursor-pointer flex-col gap-[18px] text-left active:opacity-80 focus-ring">
      {cells.length ? (
        <span className={`mx-5 flex self-stretch ${lineless ? "" : "border-t border-slate-100 pt-[14px]"}`}>
          {cells.map((cell, index) => (
            <span key={cell.label} className={`flex flex-1 flex-col items-center gap-[6px] px-2 ${index ? "border-l border-[#e9edf2]" : ""}`}>
              <span className="font-heading text-[15px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-50">{Math.round(cell.value).toLocaleString("en-US")}{cell.unit}</span>
              <span className="text-[10.5px] font-bold uppercase leading-none tracking-[0.06em] text-slate-500 dark:text-slate-400">{cell.label}</span>
            </span>
          ))}
        </span>
      ) : null}
      <span className="flex items-center gap-1.5 self-end px-5 text-[13px] font-semibold text-slate-500 dark:text-slate-400">
        {link}<svg width="7" height="12" viewBox="0 0 8 14" aria-hidden="true"><path d="m1 1 6 6-6 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
      </span>
    </button>
  );
}
