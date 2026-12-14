const minus = <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>;
// At one, the minus becomes a trash can: the next tap takes it off.
const trash = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const plus = <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>;

export default function NativeStepper({ name, count, max, min = 0, onDecrement, onIncrement }: {
  name: string; count: number; max: number; min?: number; onDecrement: () => void; onIncrement: () => void;
}) {
  const atMin = count <= min;
  const atMax = count >= max;
  const removes = count === 1 && min === 0;
  return (
    // Picked (one or more): the stepper turns soft green, so chosen rows stand out in a long list.
    <div className={`flex h-[34px] shrink-0 items-center rounded-[17px] transition-colors duration-150 motion-reduce:transition-none ${count > 0 && min === 0 ? "bg-[#e5f2ec] text-accent-strong" : "bg-slate-100 text-slate-900 dark:bg-surface-hover dark:text-slate-50"}`}>
      <button type="button" onClick={onDecrement} disabled={atMin} aria-label={removes ? `Remove ${name}` : `Decrease ${name}`} className="flex h-[34px] w-8 items-center justify-center disabled:opacity-30 focus-ring">{removes ? trash : minus}</button>
      <span aria-live="polite" aria-label={`${name}, ${count}`} className="min-w-3 text-center text-sm font-bold tabular-nums">{count}</span>
      <button type="button" onClick={onIncrement} disabled={atMax} aria-label={`Increase ${name}`} className="flex h-[34px] w-8 items-center justify-center disabled:opacity-30 focus-ring">{plus}</button>
    </div>
  );
}
