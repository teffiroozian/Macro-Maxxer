import type { ReactNode } from "react";

// One white section on a restaurant page (Featured picks, Build your own,
// Explore the menu, Full menu). Shared by every restaurant page so spacing
// stays the same everywhere.
export default function RestaurantPanel({ id, title, children, bleed = false, aside, className = "" }: {
  id: string;
  title: string;
  children: ReactNode;
  // Content runs edge to edge (a carousel), so only the title is inset.
  bleed?: boolean;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={`mx-1.5 rounded-[28px] bg-white pb-4 pt-7 dark:bg-surface-card ${bleed ? "" : "px-3"} ${className}`}>
      <div className={`flex items-center gap-2 pb-[18px] ${bleed ? "px-[18px]" : "px-1.5"}`}>
        <h2 id={id} className="min-w-0 flex-1 text-[22px] font-bold leading-7">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
