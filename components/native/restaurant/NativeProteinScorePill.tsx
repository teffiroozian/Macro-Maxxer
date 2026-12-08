"use client";
import { usePreferences } from "@/lib/native/preferences";
import { formatScore, getScoreTier, PILL_TIERS } from "@/lib/native/fullMenu";

export function BoltIcon({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
  );
}

// The web's Protein Score chip: tier-tinted pill, bolt in a tier circle.
// `short` drops "protein" for narrow grid cards.
export default function NativeProteinScorePill({ score, short = false, className = "" }: { score: number | undefined; short?: boolean; className?: string }) {
  const { showProteinScore } = usePreferences();
  const t = PILL_TIERS[getScoreTier(score)];
  // Profile can turn the pill off.
  if (!showProteinScore) return null;
  return (
    <span className={`inline-flex w-fit max-w-full items-center gap-1.5 whitespace-nowrap rounded-full py-[3px] pl-[3px] pr-2 text-[11.5px] leading-none ${className}`} style={{ background: t.chip }} aria-hidden="true">
      <span className="flex size-4 items-center justify-center rounded-full" style={{ background: t.icon }}><BoltIcon size={10} color={t.iconFg} /></span>
      <span style={{ color: t.suffix }}>
        <b className="font-bold" style={{ color: t.value }}>{formatScore(score)}g{short ? "" : " protein"}</b>
        <span className="ml-0.5">/ 100 cal</span>
      </span>
    </span>
  );
}
