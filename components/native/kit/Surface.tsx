import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

// Back button, card corners and section titles (audit A2.6).

// One back button: a 44 circle, same chevron everywhere. Glass on a photo or
// a cover, light slate on plain pages.
export const BackButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "plain" | "glass" }>(
  function BackButton({ tone = "plain", className = "", "aria-label": label = "Back", type = "button", ...props }, ref) {
    return (
      <button ref={ref} type={type} aria-label={label} {...props}
        className={`flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform duration-[120ms] active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring ${tone === "glass" ? "bg-slate-900/40 text-white backdrop-blur-md" : "bg-slate-200/70 text-slate-900 dark:bg-surface-hover dark:text-slate-50"} ${className}`}>
        <ChevronLeft size={24} strokeWidth={2.4} className="-ml-0.5" aria-hidden="true" />
      </button>
    );
  },
);

// Two card corners: 28 for big cards and panels, 24 (rounded-3xl) for every
// other card, tile and row. Pills keep half their height.
// Pictures inside a card use 14.
export const cardCorners = { big: "rounded-[28px]", list: "rounded-3xl", image: "rounded-[14px]" } as const;
export const cardSurface = "border border-black/8 bg-surface-card shadow-elev-2 dark:border-hairline";

export function Card({ size = "list", className = "", ...props }: HTMLAttributes<HTMLDivElement> & { size?: "big" | "list" }) {
  return <div className={`${cardSurface} ${cardCorners[size]} ${className}`} {...props} />;
}

// Two section titles: page sections in the heading font, 20 bold; settings
// groups in 13 grey capitals. An optional link sits on the right.
export function SectionTitle({ id, kind = "page", action, children }: { id?: string; kind?: "page" | "group"; action?: ReactNode; children: ReactNode }) {
  if (kind === "group") {
    return <h3 id={id} className="px-1 pb-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">{children}</h3>;
  }
  return (
    <div className="flex items-center justify-between gap-3 px-1 pb-2.5">
      <h2 id={id} className="min-w-0 font-heading text-xl font-bold leading-7 tracking-[-0.02em]">{children}</h2>
      {action}
    </div>
  );
}
