"use client";
import { useId, type ComponentType } from "react";

// The one tab control (audit A2.4), in today's look: slate track, white
// selected cell with green bold text. Two sizes:
//   m  44 tall: switching views (Saved tabs, Search scope, Yours sheet, Menu / Ingredients)
//   s  36 tall: a choice inside a card (portion: Light / Regular / Extra)
// role "tabs" switches panels (arrow keys move between tabs);
// role "choice" picks a value (a radio group).
export type TabOption<T extends string> = { value: T; label: string; count?: number; disabled?: boolean; icon?: ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }> };

export default function Tabs<T extends string>({ options, value, onChange, label, size = "m", role = "tabs", controls, idPrefix, fit = false, className = "" }: {
  options: TabOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  label: string;
  size?: "m" | "s";
  role?: "tabs" | "choice";
  // The panel the tabs switch (aria-controls).
  controls?: string;
  // Stable tab ids (`${idPrefix}-${value}`) for a panel's aria-labelledby.
  idPrefix?: string;
  // Columns as wide as their labels (toolbars, size pickers) instead of equal.
  fit?: boolean;
  className?: string;
}) {
  const generated = useId();
  const base = idPrefix ?? generated;
  const id = (option: T) => `${base}-${option}`;
  const enabled = options.filter((option) => !option.disabled);
  const move = (key: string) => {
    const index = enabled.findIndex((option) => option.value === value);
    const next = key === "Home" ? 0 : key === "End" ? enabled.length - 1 : (index + (key === "ArrowLeft" ? -1 : 1) + enabled.length) % enabled.length;
    onChange(enabled[next].value);
    document.getElementById(id(enabled[next].value))?.focus();
  };
  const tabs = role === "tabs";
  return (
    <div role={tabs ? "tablist" : "radiogroup"} aria-label={label}
      className={`grid rounded-2xl bg-slate-200/70 p-1 dark:bg-surface-card ${size === "m" ? "h-11" : "h-9 rounded-[14px] p-[3px]"} ${fit ? "w-fit" : ""} ${className}`}
      style={{ gridTemplateColumns: fit ? `repeat(${options.length}, auto)` : `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            id={id(option.value)}
            role={tabs ? "tab" : "radio"}
            aria-selected={tabs ? on : undefined}
            aria-checked={tabs ? undefined : on}
            aria-controls={tabs ? controls : undefined}
            tabIndex={on || (value === undefined && option === enabled[0]) ? 0 : -1}
            disabled={option.disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
                event.preventDefault();
                move(event.key);
              }
            }}
            className={`relative flex min-w-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-150 before:absolute before:-inset-y-1 before:inset-x-0 disabled:cursor-default disabled:opacity-40 motion-reduce:transition-none focus-ring ${size === "m" ? "rounded-xl text-[15px]" : "rounded-[11px] text-[13px]"} ${fit ? "px-3" : "px-1"} ${on ? "bg-white font-bold text-accent-strong shadow-[0_1px_3px_rgba(15,23,42,0.12)] dark:bg-control" : "font-semibold text-slate-600 dark:text-slate-300"}`}
          >
            {option.icon ? <option.icon size={size === "m" ? 17 : 15} strokeWidth={2.2} aria-hidden={true} /> : null}
            <span className="truncate">{option.label}</span>
            {option.count !== undefined ? <span className={`font-medium tabular-nums ${on ? "" : "text-slate-500 dark:text-slate-400"}`}>{option.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
