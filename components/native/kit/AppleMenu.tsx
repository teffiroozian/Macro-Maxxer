"use client";

export type AppleMenuChoice = { id: string; label: string; disabled?: boolean };

// Apple's own menu for picking one thing (Tef's P1, 2026-12-23): an invisible <select> laid over
// whatever shows the current choice, so iOS opens its real menu with the checkmark. The parent must be
// `relative`. Every dropdown in the app uses this; don't draw a custom one.
export default function AppleMenu({ label, options, selected, onSelect, className = "inset-0 size-full" }: {
  label: string; options: AppleMenuChoice[]; selected?: string; onSelect: (id: string) => void;
  // Position, to reach past a small pill for a 44px tap area.
  className?: string;
}) {
  const known = options.some((option) => option.id === selected);
  return (
    // 16px type keeps iOS from zooming in.
    <select data-no-swipe="" aria-label={label} value={known ? selected : ""} onChange={(event) => onSelect(event.target.value)}
      className={`absolute cursor-pointer appearance-none text-base opacity-0 ${className}`}>
      {known ? null : <option value="" disabled hidden />}
      {options.map((option) => <option key={option.id} value={option.id} disabled={option.disabled}>{option.label}</option>)}
    </select>
  );
}
