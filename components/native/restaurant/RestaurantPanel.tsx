"use client";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useSectionOpen } from "@/hooks/useSectionOpen";

// One white section on a restaurant page (Featured picks, Build your own,
// Explore the menu). Shared by every restaurant page so spacing stays the same
// everywhere. Tapping the title folds it; `section` names what is remembered.
export default function RestaurantPanel({ id, section, title, children, bleed = false }: {
  id: string;
  section: "picks" | "build" | "explore";
  title: string;
  children: ReactNode;
  // Content runs edge to edge (a carousel), so only the title is inset.
  bleed?: boolean;
}) {
  const [open, toggle] = useSectionOpen(section);
  return (
    <section aria-labelledby={id} className="mx-1.5 rounded-[28px] bg-white dark:bg-surface-card">
      <h2 id={id} className="text-[22px] font-bold leading-7">
        <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={toggle}
          className={`flex w-full cursor-pointer items-center gap-2 rounded-[28px] px-[18px] text-left transition-[padding] duration-300 focus-ring motion-reduce:transition-none ${open ? "pb-3.5 pt-7" : "py-5"}`}>
          <span className="min-w-0 flex-1">{title}</span>
          <ChevronDown size={20} strokeWidth={2.6} aria-hidden="true" className={`shrink-0 text-slate-400 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      {/* Folds with its real height; the clip sits outside the padding so card shadows stay whole. */}
      <div id={`${id}-body`} inert={!open} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.25,0.8,0.3,1)] motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 min-w-0 overflow-hidden">
          <div className={`pb-4 pt-1 ${bleed ? "" : "px-3"}`}>{children}</div>
        </div>
      </div>
    </section>
  );
}
