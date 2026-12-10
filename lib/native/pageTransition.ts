import { NativeTabBar, nativeTabBarAvailable } from "@/hooks/useNativeGlassTabBar";

// iOS-style push and pop between screens, with the View Transitions API.
// The browser snapshots the old screen first, then runs the navigation, then
// slides the new screen in over it (forward) or the old one away (back).
//
// In the app, UIKit runs the slide (NativeTabBarPlugin.beginSlide and
// finishSlide): a live stand-in of the current screen covers the web view
// while the next page renders, then the whole web view slides in. Nothing in
// the page itself moves or changes.
//
// The swipe-back gesture never comes through here: WKWebView animates that
// one itself. Tab switches don't either, as on iOS. Browsers without view
// transitions just navigate.

export type SlideDirection = "forward" | "back";

const TIMEOUT_MS = 700;
const STEP_MS = 16;
// The new screen counts as drawn once its layout holds still this long.
const SETTLE_MS = 64;

// Resolves once the new screen is really there: the URL has changed, no
// route loading skeleton is showing, and the page has stopped changing
// size. Snapshotting any earlier captured a half-built screen (the loading
// skeleton, or the old scroll spot), which then jumped to the real one
// right after the slide. Timers, not animation frames: frames pause while
// the old screen is held.
function afterNavigation(before: string) {
  return new Promise<void>((resolve) => {
    const started = Date.now();
    let signature = "";
    let stableSince = 0;
    const check = () => {
      const now = Date.now();
      if (now - started > TIMEOUT_MS) return resolve();
      const moved = window.location.href !== before;
      const loading = document.querySelector("[data-route-loading]") !== null;
      if (moved && !loading) {
        const next = `${document.documentElement.scrollHeight}:${document.body.getElementsByTagName("*").length}:${Math.round(window.scrollY)}`;
        if (next !== signature) {
          signature = next;
          stableSince = now;
        } else if (now - stableSince >= SETTLE_MS) {
          return afterPaint().then(resolve);
        }
      }
      window.setTimeout(check, STEP_MS);
    };
    check();
  });
}


// Two animation frames: the second runs only after the browser has
// painted the first, so the new screen is on the glass, not just in the DOM.
// A timer backs it up, since frames pause while a view transition holds the
// old screen.
function afterPaint() {
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    requestAnimationFrame(() => requestAnimationFrame(finish));
    window.setTimeout(finish, 120);
  });
}

let sliding = false;

// Images of the new screen within view, decoded before it slides in, so
// none paints blank mid-slide. Capped: never holds the slide long.
function decodeVisibleImages() {
  const images = [...document.querySelectorAll("img")].filter((img) => {
    const rect = img.getBoundingClientRect();
    return rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
  });
  return Promise.race([
    Promise.all(images.map((img) => img.decode().catch(() => {}))),
    new Promise((resolve) => window.setTimeout(resolve, 250)),
  ]);
}

async function nativeSlide(direction: SlideDirection, navigate: () => void) {
  if (sliding) {
    navigate();
    return;
  }
  sliding = true;
  const before = window.location.href;
  let navigated = false;
  const go = () => { if (!navigated) { navigated = true; navigate(); } };
  try {
    const { ok } = await NativeTabBar.beginSlide({ direction });
    go();
    if (ok) {
      await afterNavigation(before);
      await decodeVisibleImages();
      await NativeTabBar.finishSlide({ moved: window.location.href !== before });
    }
  } catch {
    go();
  } finally {
    sliding = false;
  }
}

export function slideTo(direction: SlideDirection, navigate: () => void) {
  if (typeof document === "undefined") {
    navigate();
    return;
  }
  const root = document.documentElement;
  const before = window.location.href;

  if (nativeTabBarAvailable()) {
    void nativeSlide(direction, navigate);
    return;
  }

  if (typeof document.startViewTransition !== "function") {
    navigate();
    return;
  }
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
