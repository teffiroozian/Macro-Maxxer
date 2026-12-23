// The size an item stands for ("8 ct", "Large"), under its name wherever it stands on its own:
// split Full menu cards, featured picks, search (L2, Tef 2026-12-15).
export default function SizePill({ label, className = "" }: { label: string; className?: string }) {
  return <span className={`inline-flex w-fit items-center rounded-full bg-slate-100 px-2 py-[3px] text-[11.5px] font-semibold leading-none text-slate-600 dark:bg-surface-hover dark:text-slate-300 ${className}`}>{label}</span>;
}
