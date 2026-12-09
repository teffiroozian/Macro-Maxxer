// iOS-style push and pop between screens, with the View Transitions API.
// The browser snapshots the old screen first, then runs the navigation, then
// slides the new screen in over it (forward) or the old one away (back).
//
// The swipe-back gesture never comes through here: WKWebView animates that
// one itself. Tab switches don't either, as on iOS. Browsers without view
// transitions just navigate.

export type SlideDirection = "forward" | "back";

const TIMEOUT_MS = 900;

// Resolves once the URL has changed, plus a beat for React to commit the new
// screen. Timers, not animation frames: frames pause while the old screen is held.
function afterNavigation(before: string) {
  return new Promise<void>((resolve) => {
    const started = Date.now();
    const check = () => {
      if (window.location.href !== before) {
        window.setTimeout(resolve, 32);
      } else if (Date.now() - started > TIMEOUT_MS) {
        resolve();
      } else {
        window.setTimeout(check, 16);
      }
    };
    check();
  });
}

export function slideTo(direction: SlideDirection, navigate: () => void) {
  if (typeof document === "undefined" || typeof document.startViewTransition !== "function") {
    navigate();
    return;
  }
  const root = document.documentElement;
  const before = window.location.href;
  root.dataset.nav = direction;
  const transition = document.startViewTransition(() => {
    navigate();
    return afterNavigation(before);
  });
  transition.finished.finally(() => {
    if (root.dataset.nav === direction) delete root.dataset.nav;
  });
}

export const slideForward = (navigate: () => void) => slideTo("forward", navigate);
export const slideBack = (navigate: () => void) => slideTo("back", navigate);
