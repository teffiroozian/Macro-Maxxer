import { flushSync } from "react-dom";

// Switching a menu between list and grid changes every card's height (and remounts the cards), so the same
// scroll offset lands on a different item, or past the end of the page. This keeps the first card under the
// sticky bars where it was on screen: note it by its label, apply the change, find it again and scroll by
// however far it moved.
const UNDER_BARS = 150;
const KEY = "aria-label";

export function keepScrollPlace(change: () => void, selector = "main article, main [data-menu-card]") {
  if (typeof window === "undefined") { change(); return; }
  const bars = document.querySelector("[data-menu-controls]")?.getBoundingClientRect().bottom ?? UNDER_BARS;
  const cards = () => Array.from(document.querySelectorAll<HTMLElement>(selector)).filter((card) => card.getBoundingClientRect().height > 0);
  const keyOf = (card: HTMLElement) => card.getAttribute(KEY) ?? card.querySelector(`[${KEY}]`)?.getAttribute(KEY) ?? null;
  const shown = cards();
  // The first card that starts under the bars; failing that, the one they cut through.
  const anchor = shown.find((card) => card.getBoundingClientRect().top >= bars - 1) ?? shown.find((card) => card.getBoundingClientRect().bottom > bars);
  const key = anchor ? keyOf(anchor) : null;
  const before = anchor ? anchor.getBoundingClientRect().top : null;
  flushSync(change);
  // Above the menu, or nothing to hold on to.
  if (!anchor || key === null || before === null || before > window.innerHeight) return;
  const hold = () => {
    const again = anchor.isConnected ? anchor : cards().find((card) => keyOf(card) === key);
    if (!again) return;
    const moved = again.getBoundingClientRect().top - before;
    if (Math.abs(moved) > 0.5) window.scrollTo({ top: Math.max(0, window.scrollY + moved), behavior: "instant" });
  };
  hold();
  // Once more after the frame: effects that run after the change (sticky bars re-measuring) can nudge it.
  requestAnimationFrame(hold);
}
