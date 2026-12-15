"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, type TouchEvent } from "react";

// Side-by-side pages that follow the finger (Saved: Saved | Recents), the way iOS pagers do:
// the next page is visible while you drag, the edges resist, and a release settles with a spring-like ease.
//
// Layout the caller renders:
//   <div ref={frame} className="overflow-x-clip" {...handlers}>
//     <div ref={track} className="flex" style={{ width: `${count * 100}%` }}>
//       <div ref={pane(0)} style={{ width: `${100 / count}%` }}>…</div> …
// Only the current page has height while idle, so the document scrolls by that page alone. During a drag
// the neighbour is given one screen of height, pinned to where the screen is scrolled, and shows its top.
const SETTLE_MS = 340;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export function useSwipePager({ index, count, onIndex, onHeading, disabled = false, mounted = true }: {
  index: number;
  count: number;
  // Called once the slide has settled on a new page. The caller switches its state (and scrolls to the top) here.
  onIndex: (index: number) => void;
  // Called as a slide starts towards a page, so the tab control can switch without waiting for it to land.
  onHeading?: (index: number) => void;
  disabled?: boolean;
  // False until the pages are rendered (the caller waits for storage).
  mounted?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const panes = useRef<(HTMLDivElement | null)[]>([]);
  const drag = useRef<{ x: number; y: number; t: number; locked: boolean; dx: number } | null>(null);
  const settling = useRef<number | null>(null);
  const state = useRef({ index, count, onIndex, onHeading, disabled });
  useEffect(() => { state.current = { index, count, onIndex, onHeading, disabled }; });

  const rest = useCallback((at: number) => {
    const node = track.current;
    if (!node) return;
    node.style.transition = "none";
    node.style.transform = `translate3d(${(-at * 100) / state.current.count}%, 0, 0)`;
    panes.current.forEach((pane, i) => {
      if (!pane) return;
      const on = i === at;
      pane.style.height = on ? "" : "0px";
      pane.style.overflow = on ? "" : "hidden";
      pane.style.transform = "";
      pane.style.visibility = on ? "" : "hidden";
      pane.inert = !on;
    });
  }, []);

  // Before paint, so a page change never shows a frame of the old layout.
  useLayoutEffect(() => { if (settling.current === null) rest(index); }, [index, count, mounted, rest]);
  useEffect(() => () => { if (settling.current !== null) window.clearTimeout(settling.current); }, []);

  // Give the neighbours a screen of height, starting where the screen is scrolled to.
  const reveal = useCallback(() => {
    const top = frame.current ? Math.max(0, -frame.current.getBoundingClientRect().top) : 0;
    panes.current.forEach((pane, i) => {
      if (!pane || i === state.current.index) return;
      pane.style.visibility = "";
      pane.style.height = `${window.innerHeight}px`;
      pane.style.overflow = "hidden";
      pane.style.transform = `translate3d(0, ${top}px, 0)`;
    });
  }, []);

  const settle = useCallback((to: number) => {
    const node = track.current;
    if (!node) return;
    const { index: from, count: total, onIndex: done, onHeading: heading } = state.current;
    heading?.(to);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.style.transition = reduced ? "none" : `transform ${SETTLE_MS}ms ${EASE}`;
    node.style.transform = `translate3d(${(-to * 100) / total}%, 0, 0)`;
    if (settling.current !== null) window.clearTimeout(settling.current);
    settling.current = window.setTimeout(() => {
      settling.current = null;
      if (to !== from) done(to); else rest(from);
    }, reduced ? 0 : SETTLE_MS);
  }, [rest]);

  // A tab tap slides the same way a swipe does.
  const go = useCallback((to: number) => {
    const { index: from, count: total } = state.current;
    if (to === from || to < 0 || to >= total || settling.current !== null) return;
    reveal();
    // Let the revealed page lay out before the slide starts.
    requestAnimationFrame(() => settle(to));
  }, [reveal, settle]);

  const onTouchStart = (event: TouchEvent) => {
    const target = event.target as HTMLElement;
    drag.current = !state.current.disabled && settling.current === null && event.touches.length === 1 && !target.closest("[data-no-tab-swipe], input")
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY, t: event.timeStamp, locked: false, dx: 0 }
      : null;
  };
  const onTouchMove = (event: TouchEvent) => {
    const start = drag.current;
    const node = track.current;
    if (!start || !node) return;
    const dx = event.touches[0].clientX - start.x;
    const dy = event.touches[0].clientY - start.y;
    if (!start.locked) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      // A mostly vertical move is a scroll: leave it to the page.
      if (Math.abs(dx) < Math.abs(dy) * 1.2) { drag.current = null; return; }
      start.locked = true;
      reveal();
    }
    const { index: at, count: total } = state.current;
    const outward = (at === 0 && dx > 0) || (at === total - 1 && dx < 0);
    // Past the first or last page the drag resists, like an iOS list at its end.
    start.dx = outward ? dx * 0.22 : dx;
    node.style.transition = "none";
    node.style.transform = `translate3d(calc(${(-at * 100) / total}% + ${start.dx}px), 0, 0)`;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = drag.current;
    drag.current = null;
    if (!start?.locked) return;
    const { index: at, count: total } = state.current;
    const width = frame.current?.clientWidth ?? window.innerWidth;
    const speed = start.dx / Math.max(1, event.timeStamp - start.t);
    const far = Math.abs(start.dx) > width * 0.3 || Math.abs(speed) > 0.45;
    const to = far ? Math.min(total - 1, Math.max(0, at + (start.dx < 0 ? 1 : -1))) : at;
    settle(to);
  };

  const pane = useCallback((i: number) => (node: HTMLDivElement | null) => { panes.current[i] = node; }, []);
  return { frame, track, pane, go, onTouchStart, onTouchMove, onTouchEnd };
}
