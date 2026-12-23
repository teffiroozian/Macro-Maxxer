"use client";
import { BackButton } from "@/components/native/kit/Surface";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, LayoutList } from "lucide-react";
import { useNoScrollBehind, useRubberBand } from "@/hooks/useRubberBand";
import ChipotleReadyMadeMenu from "@/components/native/chipotle/ChipotleReadyMadeMenu";
import { getCategoryIcon } from "@/data/menuCategoryIcons";
import { getPrimaryMenuCategory } from "@/lib/menuSections/memberships";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";

export type ExploreSection = { id: string; label: string; items: MenuItem[] };

const HEADER = 52;

// Explore the menu: the whole menu as one long list, opened at the chosen
// category. The tabs and the picker (first tab, it does not scroll) are
// shortcuts: tapping one jumps there, and scrolling moves the active tab.
// Shared by every restaurant page, Chipotle and imported builders included.
export default function ExploreCategoryPage({ restaurantId, restaurantName, restaurantLogo, sections, current, sizePreference, onBack, inCart, onOpen, onAdd, onRemove }: {
  restaurantId: string;
  restaurantName: string;
  restaurantLogo?: string;
  sections: ExploreSection[];
  current: string;
  sizePreference?: string;
  // Kept for callers; tabs now scroll within the one long menu.
  onPick?: (id: string) => void;
  onBack: () => void;
  inCart: (row: MenuItem) => CartItem | undefined | null;
  onOpen: (row: MenuItem) => void;
  onAdd: (row: MenuItem, title: string) => void;
  onRemove: (match: CartItem) => void;
}) {
  const [active, setActive] = useState(current);
  const section = sections.find((entry) => entry.id === active) ?? sections[0];
  const [picker, setPicker] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  // The open list bounces instead of scrolling the page behind it.
  const list = useRef<HTMLUListElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  useRubberBand(list, picker);
  useNoScrollBehind(behind, picker);
  // While a tap's jump is running, scrolling must not move the active tab.
  const jumping = useRef(0);
  const allItems = useMemo(() => sections.flatMap((entry) => entry.items), [sections]);
  // The long menu is grouped by menu category. A tab can hold several of them
  // (Chipotle's Chips & Sides: Chips & Dips, Single Sides...), so each group
  // knows the tab it belongs to.
  const tabOfGroup = useMemo(() => {
    const map = new Map<string, string>();
    sections.forEach((entry) => entry.items.forEach((item) => {
      const group = getPrimaryMenuCategory(item);
      if (group && !map.has(group)) map.set(group, entry.id);
    }));
    return map;
  }, [sections]);
  const tabOf = (group: string) => tabOfGroup.get(group) ?? group;
  const groupsOf = (id: string) => [...document.querySelectorAll<HTMLElement>("main [data-menu-group]")].filter((group) => group.offsetParent && tabOf(group.dataset.menuGroup ?? "") === id);

  // Where content starts below the header, tabs and sticky controls.
  const stickyBottom = () => document.querySelector("[data-menu-controls]")?.getBoundingClientRect().bottom ?? HEADER + 110;
  const jumpTo = (id: string, smooth: boolean) => {
    const group = groupsOf(id)[0];
    if (!group) return;
    window.clearTimeout(jumping.current);
    jumping.current = window.setTimeout(() => { jumping.current = 0; }, smooth ? 700 : 50);
    window.scrollTo({ top: Math.max(0, group.getBoundingClientRect().top + window.scrollY - stickyBottom()), behavior: smooth ? "smooth" : "instant" });
  };

  // Opens at the category that was tapped. Navigation can reset the scroll
  // just after mount, so the jump is repeated until the page settles.
  useLayoutEffect(() => {
    jumpTo(current, false);
    const frame = requestAnimationFrame(() => jumpTo(current, false));
    const late = window.setTimeout(() => jumpTo(current, false), 250);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(late); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The active tab follows the scroll: the last category whose top has passed under the controls.
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (jumping.current) return;
        const line = stickyBottom() + 8;
        let next = sections[0]?.id;
        document.querySelectorAll<HTMLElement>("main [data-menu-group]").forEach((group) => {
          if (group.offsetParent && group.getBoundingClientRect().top <= line) next = tabOf(group.dataset.menuGroup ?? "") || next;
        });
        if (next) setActive(next);
      });
    };
    window.addEventListener("scroll", follow, { passive: true });
    return () => { window.removeEventListener("scroll", follow); cancelAnimationFrame(frame); };
  }, [sections, tabOfGroup]); // eslint-disable-line react-hooks/exhaustive-deps

  // The tab strip keeps up with the active category. The URL keeps the
  // category that was opened: rewriting it re-renders the whole page.
  useEffect(() => {
    const tab = strip.current?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(active)}"]`);
    if (!tab || !strip.current) return;
    const left = tab.offsetLeft - strip.current.scrollLeft;
    if (left < 0 || left + tab.offsetWidth > strip.current.clientWidth) strip.current.scrollTo({ left: tab.offsetLeft - 8, behavior: jumping.current ? "instant" : "smooth" }); // Two smooth scrolls at once cancel each other in Chrome/WebKit.
  }, [active]);
  useEffect(() => {
    if (!picker) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setPicker(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [picker]);

  // Jumps are instant: a long smooth scroll over a big menu is slow and is
  // cancelled by the tab strip's own scroll.
  const pick = (id: string) => { setPicker(false); setActive(id); jumpTo(id, false); };
  if (!section) return null;
  return (
    <>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[var(--z-sticky)] h-[var(--safe-area-top)] bg-slate-50 dark:bg-app-background" />
      <header className="fixed inset-x-0 top-[var(--safe-area-top)] z-[var(--z-sticky)] flex h-[52px] items-center gap-2 bg-slate-50 pl-[max(14px,var(--safe-area-left))] pr-[max(14px,var(--safe-area-right))] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <BackButton onClick={onBack} aria-label={`Back to ${restaurantName}`} />
        <div className="flex min-w-0 flex-1 items-center gap-[9px]">
          {restaurantLogo ? <NativeRestaurantLogo src={restaurantLogo} size={32} /> : null}
          {/* The name swaps with a quick slide as the active category changes. */}
          <h1 aria-label={`${restaurantName} · ${section.label}`} className="min-w-0 overflow-hidden text-[15px] font-bold">
            <span key={section.id} className="native-title-swap block truncate">{section.label}</span>
          </h1>
        </div>
      </header>

      <main className="native-nav-page min-h-[var(--app-viewport-height)] bg-slate-50 pb-6 pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] pt-[calc(var(--safe-area-top)+52px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <nav aria-label="Menu categories" className={`sticky ${picker ? "z-[calc(var(--z-nav)+1)]" : "z-[var(--z-sticky)]"} bg-slate-50 px-3.5 pb-3 pt-1 dark:bg-app-background`} style={{ top: `calc(var(--safe-area-top) + ${HEADER}px)` }}>
          <div className="flex items-center rounded-full bg-white p-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_6px_16px_-8px_rgb(15_23_42/0.25)] dark:bg-surface-card">
            <div ref={strip} className="relative flex min-w-0 flex-1 gap-0.5 overflow-x-auto rounded-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sections.map((entry) => {
                const on = entry.id === section.id;
                const Icon = getCategoryIcon(entry.id);
                return (
                  <button key={entry.id} type="button" data-tab={entry.id} aria-current={on ? "page" : undefined} onClick={() => pick(entry.id)}
                    className={`flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-bold focus-ring ${on ? "bg-accent-strong text-white" : "text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-surface-hover"}`}>
                    <Icon size={16} strokeWidth={2.1} aria-hidden="true" />{entry.label}
                  </button>
                );
              })}
            </div>
            <span aria-hidden="true" className="mx-1.5 h-6 w-px shrink-0 bg-slate-200 dark:bg-divider" />
            {/* All categories: on the right, no fill, just the divider and the icon (Tef, 2026-12-14). */}
            <button type="button" aria-label="All categories" aria-haspopup="listbox" aria-expanded={picker} onClick={() => setPicker(!picker)}
              className={`relative flex h-[38px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full active:opacity-70 focus-ring ${picker ? "text-accent-strong" : "text-slate-700 dark:text-slate-200"}`}>
              <LayoutList size={19} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
          {picker ? (
            <>
              <div ref={behind} aria-hidden="true" className="fixed inset-0 z-[-1]" onClick={() => setPicker(false)} />
              <ul ref={list} role="listbox" aria-label="All categories" className="native-menu-pop native-menu-pop-right absolute right-3.5 top-full z-10 -mt-1 max-h-[calc(var(--app-viewport-height)-var(--safe-area-top)-var(--safe-area-bottom)-140px)] w-[250px] overflow-y-auto overscroll-contain rounded-3xl bg-white p-2 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_24px_48px_-16px_rgb(15_23_42/0.4)] dark:bg-surface-card">
                {sections.map((entry) => {
                  const on = entry.id === section.id;
                  const Icon = getCategoryIcon(entry.id);
                  return (
                    <li key={entry.id}>
                      <button type="button" role="option" aria-selected={on} onClick={() => pick(entry.id)} className={`flex h-[50px] w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 text-left focus-ring ${on ? "bg-slate-100 dark:bg-surface-hover" : "active:bg-slate-100 dark:active:bg-surface-hover"}`}>
                        <Icon size={18} strokeWidth={2.1} className="shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{entry.label}</span>
                        <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">{entry.items.length}</span>
                        {on ? <Check size={16} strokeWidth={2.8} className="shrink-0 text-accent-strong" aria-hidden="true" /> : <span className="w-4" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </nav>
        <ChipotleReadyMadeMenu restaurantId={restaurantId} items={allItems} sizePreference={sizePreference} stickyTop={HEADER + 58} anchored
          inCart={inCart} onOpen={onOpen} onAdd={onAdd} onRemove={onRemove} />
      </main>
    </>
  );
}
