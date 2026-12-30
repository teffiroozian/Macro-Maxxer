// Every screen comes back where it was left (Tef, 2026-12-17): going back (back button, edge
// swipe, browser back) or returning to a tab. Screens remember their scroll when you tap to leave
// them; on the way back the page stays hidden until it sits at that spot again, so it never shows
// at the top and then jumps (html.native-restoring, see globals.css; pages that scroll themselves
// to the top on mount skip it while that class is on).

const positions = new Map<string, number>();
const here = () => `${window.location.pathname}${window.location.search}`;
let shown = "";
let restoring = 0;

export const isRestoringScroll = () => typeof document !== "undefined" && document.documentElement.classList.contains("native-restoring");

export function rememberScroll() {
  if (typeof window === "undefined" || isRestoringScroll()) return;
  positions.set(here(), window.scrollY);
}

// Hidden until the page for `url` is drawn and sits at `y` (two frames in a row), or a short wait.
export function restoreScroll(url: string, y: number) {
  const started = Date.now();
  const root = document.documentElement;
  const token = ++restoring;
  if (y > 0) root.classList.add("native-restoring");
  const reveal = () => { if (token === restoring) root.classList.remove("native-restoring"); };
  let held = 0;
  const settle = () => {
    if (token !== restoring) return;
    window.scrollTo({ top: y, behavior: "instant" });
    held = Math.abs(window.scrollY - y) < 2 ? held + 1 : 0;
    // A few frames at least: the old screen can still be up for a frame after the URL changes.
    if ((held >= 2 && Date.now() - started > 120) || Date.now() - started > 900) { reveal(); return; }
    requestAnimationFrame(settle);
  };
  const tick = () => {
    if (token !== restoring) return;
    if (here() === url) {
      settle();
      // Once more after the page has drawn its content.
      window.setTimeout(() => { if (Math.abs(window.scrollY - y) > 2 && !isRestoringScroll()) window.scrollTo({ top: y, behavior: "instant" }); }, 160);
      return;
    }
    if (Date.now() - started < 1500) window.setTimeout(tick, 16);
    else reveal();
  };
  tick();
}

if (typeof window !== "undefined" && !(window as { __mmScrollMemory?: boolean }).__mmScrollMemory) {
  (window as { __mmScrollMemory?: boolean }).__mmScrollMemory = true;
  window.history.scrollRestoration = "manual";
  shown = here();
  // A tap is how a screen is left (cards, links, back buttons): note where it was first.
  window.addEventListener("pointerdown", rememberScroll, { capture: true, passive: true });
  window.addEventListener("click", rememberScroll, { capture: true, passive: true });
  for (const name of ["pushState", "replaceState"] as const) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args: Parameters<History["pushState"]>) => {
      const before = here();
      if (name === "pushState" && !positions.has(before)) positions.set(before, window.scrollY);
      original(...args);
      shown = here();
    };
  }
  window.addEventListener("popstate", () => {
    const url = here();
    // A sheet closing pops its own entry on the same page: nothing to restore.
    if (url === shown) return;
    shown = url;
    restoreScroll(url, positions.get(url) ?? 0);
  });
}
