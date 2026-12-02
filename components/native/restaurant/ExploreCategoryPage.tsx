"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronLeft, LayoutList } from "lucide-react";
import ChipotleReadyMadeMenu from "@/components/native/chipotle/ChipotleReadyMadeMenu";
import { getCategoryIcon } from "@/data/menuCategoryIcons";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";

export type ExploreSection = { id: string; label: string; items: MenuItem[] };

const HEADER = 52;

// Explore the menu: one category on its own page, with tabs to move between
// categories and a picker (first tab, it does not scroll) listing them all.
// Shared by every restaurant page, Chipotle and imported builders included.
export default function ExploreCategoryPage({ restaurantId, restaurantName, sections, current, sizePreference, onPick, onBack, inCart, onOpen, onAdd, onRemove }: {
  restaurantId: string;
  restaurantName: string;
  sections: ExploreSection[];
  current: string;
  sizePreference?: string;
  onPick: (id: string) => void;
  onBack: () => void;
  inCart: (row: MenuItem) => CartItem | undefined | null;
  onOpen: (row: MenuItem) => void;
  onAdd: (row: MenuItem, title: string) => void;
  onRemove: (match: CartItem) => void;
}) {
  const section = sections.find((entry) => entry.id === current) ?? sections[0];
  const [picker, setPicker] = useState(false);
  const strip = useRef<HTMLDivElement>(null);

  // Each category starts at its top, with its tab in view.
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [current]);
  useEffect(() => {
    const tab = strip.current?.querySelector<HTMLElement>(`[data-tab="${current}"]`);
    if (!tab || !strip.current) return;
    const left = tab.offsetLeft - strip.current.scrollLeft;
    if (left < 0 || left + tab.offsetWidth > strip.current.clientWidth) strip.current.scrollTo({ left: tab.offsetLeft - 8 });
  }, [current]);
  useEffect(() => {
    if (!picker) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setPicker(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [picker]);

  const pick = (id: string) => { setPicker(false); if (id !== current) onPick(id); };
  if (!section) return null;
  return (
    <>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[var(--z-sticky)] h-[var(--safe-area-top)] bg-slate-50 dark:bg-app-background" />
      <header className="fixed inset-x-0 top-[var(--safe-area-top)] z-[var(--z-sticky)] flex h-[52px] items-center gap-2 bg-slate-50 pl-[max(14px,var(--safe-area-left))] pr-[max(14px,var(--safe-area-right))] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <button type="button" onClick={onBack} aria-label={`Back to ${restaurantName}`} className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full active:bg-slate-200/70 focus-ring"><ChevronLeft size={24} strokeWidth={2.4} className="-ml-0.5" aria-hidden="true" /></button>
        <h1 className="min-w-0 flex-1 truncate font-sans text-[18px] font-semibold tracking-normal">{restaurantName} · {section.label}</h1>
      </header>

      <main className="native-nav-page min-h-[var(--app-viewport-height)] bg-slate-50 pb-6 pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] pt-[calc(var(--safe-area-top)+52px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <nav aria-label="Menu categories" className="sticky z-[var(--z-sticky)] bg-slate-50 px-3.5 pb-3 pt-1 dark:bg-app-background" style={{ top: `calc(var(--safe-area-top) + ${HEADER}px)` }}>
          <div className="flex items-center rounded-full bg-white p-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_6px_16px_-8px_rgb(15_23_42/0.25)] dark:bg-surface-card">
            <button type="button" aria-label="All categories" aria-haspopup="listbox" aria-expanded={picker} onClick={() => setPicker(!picker)}
              className="relative flex h-[38px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-surface-hover dark:text-slate-200 focus-ring">
              <LayoutList size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <span aria-hidden="true" className="mx-1.5 h-6 w-px shrink-0 bg-slate-200 dark:bg-divider" />
            <div ref={strip} className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto rounded-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sections.map((entry) => {
                const on = entry.id === section.id;
                const Icon = getCategoryIcon(entry.id);
                return (
                  <button key={entry.id} type="button" data-tab={entry.id} aria-current={on ? "page" : undefined} onClick={() => pick(entry.id)}
                    className={`flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-bold focus-ring ${on ? "bg-accent-strong text-white" : "text-slate-700 active:bg-slate-100 dark:text-slate-200"}`}>
                    <Icon size={16} strokeWidth={2.1} aria-hidden="true" />{entry.label}
                  </button>
                );
              })}
            </div>
          </div>
          {picker ? (
            <>
              <div aria-hidden="true" className="fixed inset-0 z-[-1]" onClick={() => setPicker(false)} />
              <ul role="listbox" aria-label="All categories" className="absolute left-3.5 top-full z-10 -mt-1 w-[250px] rounded-3xl bg-white p-2 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_24px_48px_-16px_rgb(15_23_42/0.4)] dark:bg-surface-card">
                {sections.map((entry) => {
                  const on = entry.id === section.id;
                  const Icon = getCategoryIcon(entry.id);
                  return (
                    <li key={entry.id}>
                      <button type="button" role="option" aria-selected={on} onClick={() => pick(entry.id)} className={`flex h-[50px] w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 text-left focus-ring ${on ? "bg-accent-soft" : "active:bg-slate-100 dark:active:bg-surface-hover"}`}>
                        <Icon size={18} strokeWidth={2.1} className="shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{entry.label}</span>
                        <span className="text-sm tabular-nums text-slate-500">{entry.items.length}</span>
                        {on ? <Check size={16} strokeWidth={2.8} className="shrink-0 text-accent-strong" aria-hidden="true" /> : <span className="w-4" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </nav>
        <ChipotleReadyMadeMenu key={section.id} restaurantId={restaurantId} items={section.items} sizePreference={sizePreference} stickyTop={HEADER + 58}
          inCart={inCart} onOpen={onOpen} onAdd={onAdd} onRemove={onRemove} />
      </main>
    </>
  );
}
