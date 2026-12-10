// iOS-style push and pop between screens.
//
// In the app the slide runs in the DOM only, with two layers:
// - the outgoing screen is a frozen, inert copy of the current page's DOM
//   (cloneNode), shown at the old scroll spot, so nothing goes blank while
//   the next page renders underneath it;
// - the incoming screen is the real page (the [data-page-root] wrapper in
//   GlobalNav), held in place as its own scroll box for the length of the
//   slide so its fixed and sticky bars sit where they will end up.
// Forward: the new page comes in from the right over the old one, which
// drifts left and dims. Back: the old one slides off to the right,
// uncovering the one before. Transform and opacity only.
//
// No React state is mounted twice (the copy is plain DOM), and nothing native
// covers the web view, so the UIKit tab bar stays on top throughout.
//
// The swipe-back gesture never comes through here: WKWebView animates that
// one itself. Tab switches don't either, as on iOS. On the web, browsers with
// view transitions get the CSS version in globals.css.

export type SlideDirection = "forward" | "back";

const TIMEOUT_MS = 700;
const STEP_MS = 16;
// The new screen counts as drawn once its layout holds still this long.
const SETTLE_MS = 48;
const DURATION_MS = 380;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const DIM = 0.12;
const SHADOW = "-8px 0 24px rgb(15 23 42 / 0.14)";

type FrameSample = {
  t: number;
  phase: "settle" | "anim" | "done";
  inX: number;
  outX: number;
  inH: number;
  inKids: number;
  outH: number;
  vis: DocumentVisibilityState;
};
type SlideRecord = {
  direction: SlideDirection;
  from: string;
  to: string;
  reduced: boolean;
  animStart: number;
  animEnd: number;
  frames: FrameSample[];
};
declare global {
  interface Window {
    // Set by the debug-shots run (NativeTabBarPlugin.runDebugShots).
    __mmSlideDebug?: boolean;
    __mmSlideLog?: SlideRecord[];
  }
}

// Resolves once the new screen is really there: the URL has changed, no
// route loading skeleton is showing, and the page has stopped changing
// size. Resolves false when the URL never changed.
function afterNavigation(before: string, page: HTMLElement) {
  return new Promise<boolean>((resolve) => {
    const started = Date.now();
    let signature = "";
    let stableSince = 0;
    const check = () => {
      const now = Date.now();
      const moved = window.location.href !== before;
      if (now - started > TIMEOUT_MS) return resolve(moved);
      const loading = page.querySelector("[data-route-loading]") !== null;
      if (moved && !loading) {
        const next = `${page.scrollHeight}:${page.getElementsByTagName("*").length}:${Math.round(window.scrollY)}`;
        if (next !== signature) {
          signature = next;
          stableSince = now;
        } else if (now - stableSince >= SETTLE_MS) {
          return resolve(true);
        }
      }
      window.setTimeout(check, STEP_MS);
    };
    check();
  });
}

function pageColor() {
  for (const el of [document.body, document.documentElement]) {
    const color = getComputedStyle(el).backgroundColor;
    if (color && color !== "transparent" && color !== "rgba(0, 0, 0, 0)") return color;
  }
  return "#fff";
}

function setStyles(el: HTMLElement, styles: Record<string, string>) {
  for (const [key, value] of Object.entries(styles)) el.style.setProperty(key, value);
}

// Two animation frames: the second runs only after the browser has painted
// the first. A timer backs it up, since frames pause while a view transition
// holds the old screen.
function afterPaint() {
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    requestAnimationFrame(() => requestAnimationFrame(finish));
    window.setTimeout(finish, 120);
  });
}

let sliding = false;

function slideInApp(direction: SlideDirection, navigate: () => void, page: HTMLElement) {
  const root = document.documentElement;
  const before = window.location.href;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const color = pageColor();
  const pageTop = page.getBoundingClientRect().top + window.scrollY;
  const savedStyle = page.getAttribute("style");

  // Outgoing layer: a frozen copy of the current screen at its scroll spot.
  // The layer is the containing block for the copy's fixed bars (it has a
  // transform); the scroller inside it keeps sticky bars stuck.
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.dataset.slideLayer = "out";
  setStyles(layer, {
    position: "fixed", inset: "0", overflow: "hidden", background: color,
    "z-index": "3", transform: "translate3d(0,0,0)", "will-change": "transform",
  });
  const scroller = document.createElement("div");
  setStyles(scroller, { position: "absolute", inset: "0", overflow: "hidden", background: color });
  const copy = page.cloneNode(true) as HTMLElement;
  copy.removeAttribute("data-page-root");
  copy.querySelectorAll("[data-route-loading]").forEach((el) => el.removeAttribute("data-route-loading"));
  scroller.appendChild(copy);
  layer.appendChild(scroller);

  const dim = document.createElement("div");
  dim.setAttribute("aria-hidden", "true");
  setStyles(dim, { position: "fixed", inset: "0", background: "#000", opacity: "0", "z-index": "2", "pointer-events": "none" });

  // The page gets its own stacking layer for the whole slide, so the copy
  // can sit over it (fixed bars included) while it renders.
  setStyles(page, { position: "relative", "z-index": "1", isolation: "isolate" });
  document.body.appendChild(layer);
  scroller.scrollTop = Math.max(0, window.scrollY - pageTop);
  root.dataset.nav = direction;
  sliding = true;

  const record: SlideRecord | null = window.__mmSlideDebug
    ? { direction, from: before, to: "", reduced, animStart: 0, animEnd: 0, frames: [] }
    : null;
  let phase: FrameSample["phase"] = "settle";
  let sampling = Boolean(record);
  if (record) {
    (window.__mmSlideLog ??= []).push(record);
    const t0 = performance.now();
    const sample = (now: number) => {
      record.frames.push({
        t: Math.round((now - t0) * 10) / 10,
        phase,
        inX: Math.round(page.getBoundingClientRect().left * 10) / 10,
        outX: layer.isConnected ? Math.round(layer.getBoundingClientRect().left * 10) / 10 : NaN,
        inH: page.scrollHeight,
        inKids: page.childElementCount,
        outH: layer.isConnected ? scroller.scrollHeight : 0,
        vis: document.visibilityState,
      });
      if (sampling) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }

  let spacer: HTMLElement | null = null;
  let target = 0;
  const cleanup = () => {
    if (savedStyle === null) page.removeAttribute("style");
    else page.setAttribute("style", savedStyle);
    spacer?.remove();
    if (Math.abs(window.scrollY - target) > 1) window.scrollTo(0, target);
    layer.remove();
    dim.remove();
    if (root.dataset.nav === direction) delete root.dataset.nav;
    sliding = false;
    phase = "done";
    if (record) {
      record.animEnd = Math.round(performance.now());
      // Two more frames, to show the settled page after the layers go.
      requestAnimationFrame(() => requestAnimationFrame(() => { sampling = false; }));
    }
  };

  navigate();

  afterNavigation(before, page).then((moved) => {
    if (record) record.to = window.location.href;
    target = window.scrollY;
    if (!moved) {
      cleanup();
      return;
    }

    // Hold the incoming page still as its own scroll box at its final scroll
    // spot, so fixed bars inside it ride along with the slide. A spacer keeps
    // the document tall, so the window scroll (and anything listening to it)
    // doesn't move.
    spacer = document.createElement("div");
    spacer.setAttribute("aria-hidden", "true");
    setStyles(spacer, {
      position: "absolute", top: "0", left: "0", width: "1px",
      height: `${document.documentElement.scrollHeight}px`, visibility: "hidden", "pointer-events": "none",
    });
    document.body.appendChild(spacer);
    const forward = direction === "forward";
    setStyles(page, {
      position: "fixed", inset: "0", overflow: "hidden", background: color,
      "z-index": forward && !reduced ? "3" : "1", "will-change": "transform",
      transform: reduced ? "none" : `translate3d(${forward ? "100%" : "-30%"},0,0)`,
      "box-shadow": forward && !reduced ? SHADOW : "none",
    });
    page.scrollTop = Math.max(0, target - pageTop);
    layer.style.zIndex = forward && !reduced ? "1" : "3";
    if (!forward && !reduced) layer.style.boxShadow = SHADOW;

    const timing: KeyframeAnimationOptions = { duration: reduced ? 160 : DURATION_MS, easing: reduced ? "ease-out" : EASE, fill: "both" };
    const animations = reduced
      ? [layer.animate([{ opacity: 1 }, { opacity: 0 }], timing)]
      : forward
        ? [
          page.animate([{ transform: "translate3d(100%,0,0)" }, { transform: "translate3d(0,0,0)" }], timing),
          layer.animate([{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(-30%,0,0)" }], timing),
          dim.animate([{ opacity: 0 }, { opacity: DIM }], timing),
        ]
        : [
          page.animate([{ transform: "translate3d(-30%,0,0)" }, { transform: "translate3d(0,0,0)" }], timing),
          layer.animate([{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(100%,0,0)" }], timing),
          dim.animate([{ opacity: DIM }, { opacity: 0 }], timing),
        ];
    if (!reduced) document.body.appendChild(dim);
    phase = "anim";
    if (record) record.animStart = Math.round(performance.now());
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      animations.forEach((animation) => animation.cancel());
      cleanup();
    };
    Promise.all(animations.map((animation) => animation.finished)).then(finish, finish);
    // Never leave the app stuck mid-slide.
    window.setTimeout(finish, DURATION_MS + 600);
  });
}

export function slideTo(direction: SlideDirection, navigate: () => void) {
  if (typeof document === "undefined") {
    navigate();
    return;
  }
  const root = document.documentElement;
  const before = window.location.href;

  // The app: DOM slide over the real page wrapper.
  const page = document.querySelector<HTMLElement>("[data-page-root]");
  if (page) {
    if (sliding) navigate();
    else slideInApp(direction, navigate, page);
    return;
  }

  if (typeof document.startViewTransition !== "function") {
    navigate();
    return;
  }
  root.dataset.nav = direction;
  const transition = document.startViewTransition(() => {
    navigate();
    return afterNavigation(before, document.body).then(afterPaint);
  });
  transition.finished.finally(() => {
    if (root.dataset.nav === direction) delete root.dataset.nav;
  });
}

export const slideForward = (navigate: () => void) => slideTo("forward", navigate);
export const slideBack = (navigate: () => void) => slideTo("back", navigate);
