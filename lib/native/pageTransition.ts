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
// Each push keeps its frozen copy of the screen it left. The left-edge swipe
// (below) puts that copy under the page and drags the page off it with the
// finger, like UINavigationController; WKWebView's own back swipe is off
// (SceneDelegate), since it had no picture of these screens and showed white.
//
// Images in a copy, and the images coming into view on the incoming page,
// are decoded before they're shown, so logos never paint blank for a frame.
//
// No React state is mounted twice (the copy is plain DOM), and nothing native
// covers the web view, so the UIKit tab bar stays on top throughout. Tab
// switches don't slide, as on iOS. On the web, browsers with view
// transitions get the CSS version in globals.css.

export type SlideDirection = "forward" | "back";

const TIMEOUT_MS = 700;
const STEP_MS = 16;
// The new screen counts as drawn once its layout holds still this long.
const SETTLE_MS = 48;
const DURATION_MS = 380;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const RELEASE_EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const DIM = 0.12;
const SHADOW = "-8px 0 24px rgb(15 23 42 / 0.14)";
const PARALLAX = 0.3;
// Longest wait for images to decode before showing a layer.
const COPY_DECODE_MS = 120;
const PAGE_DECODE_MS = 250;
const EDGE_PX = 24;
const MAX_COPIES = 8;
const SHEET_HISTORY_KEY = "macroMaxxerSheet";

type ImageStats = { shown: number; notReady: number; minOpacity: number };
type FrameSample = {
  t: number;
  phase: "prep" | "settle" | "drag" | "anim" | "done";
  inX: number;
  outX: number;
  inH: number;
  inKids: number;
  outH: number;
  inImg: ImageStats;
  outImg: ImageStats | null;
  vis: DocumentVisibilityState;
};
type SlideRecord = {
  direction: SlideDirection | "swipe-back";
  result?: "complete" | "cancel";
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

// ---------------------------------------------------------------- helpers

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const decoded = new WeakSet<HTMLImageElement>();

function decodeImages(images: HTMLImageElement[], capMs: number) {
  const all = Promise.all(images.map((img) => {
    if (decoded.has(img)) return undefined;
    return img.decode().then(() => { decoded.add(img); }, () => {});
  }));
  return Promise.race([all, wait(capMs)]);
}

// Images of the page within the screen's height (sideways position aside:
// the page may be sliding in), loaded eagerly and decoded.
function readyVisibleImages(page: HTMLElement, capMs: number) {
  const images = [...page.querySelectorAll("img")].filter((img) => {
    const rect = img.getBoundingClientRect();
    return rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
  });
  images.forEach((img) => { if (img.loading === "lazy") img.loading = "eager"; });
  return decodeImages(images, capMs);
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

const pageTopOf = (page: HTMLElement) => page.getBoundingClientRect().top + window.scrollY;

// A frozen, inert copy of the page. Its images point at exactly the file the
// page already shows (no srcset to pick again), load eagerly and decode
// synchronously at paint.
function copyPage(page: HTMLElement) {
  const copy = page.cloneNode(true) as HTMLElement;
  copy.removeAttribute("data-page-root");
  copy.querySelectorAll("[data-route-loading]").forEach((el) => el.removeAttribute("data-route-loading"));
  const originals = page.querySelectorAll("img");
  const images = [...copy.querySelectorAll("img")];
  images.forEach((img, index) => {
    const source = originals[index]?.currentSrc;
    if (source) {
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
      img.src = source;
    }
    img.loading = "eager";
    img.decoding = "sync";
  });
  return { copy, images };
}

// The layer that shows a copy: the layer is the containing block for the
// copy's fixed bars (it has a transform); the scroller inside keeps sticky
// bars stuck.
function makeLayer(copy: HTMLElement, color: string) {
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
  scroller.appendChild(copy);
  layer.appendChild(scroller);
  return { layer, scroller };
}

function makeDim() {
  const dim = document.createElement("div");
  dim.setAttribute("aria-hidden", "true");
  setStyles(dim, { position: "fixed", inset: "0", background: "#000", opacity: "0", "z-index": "2", "pointer-events": "none" });
  return dim;
}

// Hold the page still as its own scroll box at its scroll spot, so fixed bars
// inside it ride along with a slide. A spacer keeps the document tall, so the
// window scroll (and anything listening to it) doesn't move.
function pinPage(page: HTMLElement, color: string, zIndex: string, scrollTop: number) {
  const spacer = document.createElement("div");
  spacer.setAttribute("aria-hidden", "true");
  setStyles(spacer, {
    position: "absolute", top: "0", left: "0", width: "1px",
    height: `${document.documentElement.scrollHeight}px`, visibility: "hidden", "pointer-events": "none",
  });
  document.body.appendChild(spacer);
  setStyles(page, {
    position: "fixed", inset: "0", overflow: "hidden", background: color,
    "z-index": zIndex, "will-change": "transform",
  });
  page.scrollTop = scrollTop;
  return spacer;
}

// The page as its own stacking layer, so a copy can sit over it (fixed bars
// included) while it renders.
const isolatePage = (page: HTMLElement) => setStyles(page, { position: "relative", "z-index": "1", isolation: "isolate" });

function restoreStyle(el: HTMLElement, saved: string | null) {
  if (saved === null) el.removeAttribute("style");
  else el.setAttribute("style", saved);
}

// Debug only: what the screen shows each frame.
function imageStats(root: Element | null): ImageStats {
  const stats = { shown: 0, notReady: 0, minOpacity: 1 };
  if (!root) return stats;
  for (const img of root.querySelectorAll("img")) {
    const rect = img.getBoundingClientRect();
    if (rect.width === 0 || rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) continue;
    stats.shown += 1;
    if (!img.complete || img.naturalWidth === 0) stats.notReady += 1;
    stats.minOpacity = Math.min(stats.minOpacity, Number(getComputedStyle(img).opacity));
  }
  return stats;
}

function startRecord(record: SlideRecord, page: HTMLElement, layer: () => HTMLElement | null, scroller: () => HTMLElement | null, phase: () => FrameSample["phase"]) {
  (window.__mmSlideLog ??= []).push(record);
  const t0 = performance.now();
  let stopAt = Infinity;
  const sample = (now: number) => {
    const out = layer();
    const connected = Boolean(out?.isConnected);
    record.frames.push({
      t: Math.round((now - t0) * 10) / 10,
      phase: phase(),
      inX: Math.round(page.getBoundingClientRect().left * 10) / 10,
      outX: connected ? Math.round(out!.getBoundingClientRect().left * 10) / 10 : NaN,
      inH: page.scrollHeight,
      inKids: page.childElementCount,
      outH: connected ? scroller()?.scrollHeight ?? 0 : 0,
      inImg: imageStats(page),
      outImg: connected ? imageStats(out) : null,
      vis: document.visibilityState,
    });
    if (phase() === "done" && stopAt === Infinity) stopAt = record.frames.length + 2;
    if (record.frames.length < stopAt && record.frames.length < 400) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}

// ---------------------------------------------------------------- history of copies

type Entry = { from: string; to: string; copy: HTMLElement; images: HTMLImageElement[]; scrollTop: number };
const copies: Entry[] = [];

let sliding = false;

// ---------------------------------------------------------------- push and pop

async function slideInApp(direction: SlideDirection, navigate: () => void, page: HTMLElement) {
  sliding = true;
  const root = document.documentElement;
  const before = window.location.href;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const color = pageColor();
  const pageTop = pageTopOf(page);
  const savedStyle = page.getAttribute("style");
  const forward = direction === "forward";

  // Going back to the screen a copy was kept for: that copy is used up.
  const popped = !forward && copies.at(-1)?.to === before ? copies.pop() : undefined;

  const { copy, images } = copyPage(page);
  const { layer, scroller } = makeLayer(copy, color);
  const dim = makeDim();
  let phase: FrameSample["phase"] = "prep";
  const record: SlideRecord | null = window.__mmSlideDebug
    ? { direction, from: before, to: "", reduced, animStart: 0, animEnd: 0, frames: [] }
    : null;
  if (record) startRecord(record, page, () => layer, () => scroller, () => phase);

  // The copy's images decode before it goes up, so none paints blank.
  await decodeImages(images, COPY_DECODE_MS);
  const scrollTop = Math.max(0, window.scrollY - pageTop);
  isolatePage(page);
  document.body.appendChild(layer);
  scroller.scrollTop = scrollTop;
  root.dataset.nav = direction;
  phase = "settle";

  let spacer: HTMLElement | null = null;
  let target = window.scrollY;
  const cleanup = (keep: boolean) => {
    restoreStyle(page, savedStyle);
    spacer?.remove();
    if (Math.abs(window.scrollY - target) > 1) window.scrollTo(0, target);
    layer.remove();
    dim.remove();
    if (root.dataset.nav === direction) delete root.dataset.nav;
    if (keep) {
      // Kept for the swipe back to this screen.
      copy.remove();
      copies.push({ from: before, to: window.location.href, copy, images, scrollTop });
      if (copies.length > MAX_COPIES) copies.shift();
      installSwipeBack();
    }
    sliding = false;
    phase = "done";
    if (record) record.animEnd = Math.round(performance.now());
  };

  navigate();

  const moved = await afterNavigation(before, page);
  if (record) record.to = window.location.href;
  if (!moved) {
    cleanup(false);
    return;
  }
  // Back lands where that screen was left, as on iOS.
  if (popped) window.scrollTo(0, popped.scrollTop + pageTop);
  target = window.scrollY;
  await readyVisibleImages(page, PAGE_DECODE_MS);

  spacer = pinPage(page, color, forward && !reduced ? "3" : "1", Math.max(0, target - pageTop));
  setStyles(page, {
    transform: reduced ? "none" : `translate3d(${forward ? "100%" : `-${PARALLAX * 100}%`},0,0)`,
    "box-shadow": forward && !reduced ? SHADOW : "none",
  });
  layer.style.zIndex = forward && !reduced ? "1" : "3";
  if (!forward && !reduced) layer.style.boxShadow = SHADOW;
  // Let the pinned page lay out and paint once (still hidden: off to the
  // side, or under the copy) so the slide's first frame is cheap.
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const timing: KeyframeAnimationOptions = { duration: reduced ? 160 : DURATION_MS, easing: reduced ? "ease-out" : EASE, fill: "both" };
  const parallax = `translate3d(-${PARALLAX * 100}%,0,0)`;
  const animations = reduced
    ? [layer.animate([{ opacity: 1 }, { opacity: 0 }], timing)]
    : forward
      ? [
        page.animate([{ transform: "translate3d(100%,0,0)" }, { transform: "translate3d(0,0,0)" }], timing),
        layer.animate([{ transform: "translate3d(0,0,0)" }, { transform: parallax }], timing),
        dim.animate([{ opacity: 0 }, { opacity: DIM }], timing),
      ]
      : [
        page.animate([{ transform: parallax }, { transform: "translate3d(0,0,0)" }], timing),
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
    cleanup(forward);
  };
  Promise.all(animations.map((animation) => animation.finished)).then(finish, finish);
  // Never leave the app stuck mid-slide.
  window.setTimeout(finish, DURATION_MS + 600);
}

// ---------------------------------------------------------------- swipe back

type Swipe = {
  entry: Entry;
  page: HTMLElement;
  startX: number;
  startY: number;
  engaged: boolean;
  samples: { x: number; t: number }[];
  x: number;
  frame: number;
  layer?: HTMLElement;
  scroller?: HTMLElement;
  dim?: HTMLElement;
  spacer?: HTMLElement;
  savedStyle: string | null;
  width: number;
  scroll: number;
  record: SlideRecord | null;
  phase: FrameSample["phase"];
};
let swipe: Swipe | null = null;
let swipeInstalled = false;

function swipeTarget() {
  const entry = copies.at(-1);
  if (!entry || entry.to !== window.location.href) return null;
  // A sheet is open: the back swipe belongs to it.
  if (window.history.state?.[SHEET_HISTORY_KEY] !== undefined) return null;
  return entry;
}

function placeSwipe(s: Swipe) {
  s.frame = 0;
  const progress = Math.min(1, Math.max(0, s.x / s.width));
  s.page.style.transform = `translate3d(${s.x}px,0,0)`;
  if (s.layer) s.layer.style.transform = `translate3d(${-PARALLAX * s.width * (1 - progress)}px,0,0)`;
  if (s.dim) s.dim.style.opacity = String(DIM * (1 - progress));
}

function engageSwipe(s: Swipe) {
  sliding = true;
  s.engaged = true;
  s.phase = "drag";
  const color = pageColor();
  const pageTop = pageTopOf(s.page);
  s.scroll = window.scrollY;
  const { layer, scroller } = makeLayer(s.entry.copy, color);
  layer.style.zIndex = "1";
  s.layer = layer;
  s.scroller = scroller;
  s.dim = makeDim();
  s.spacer = pinPage(s.page, color, "3", Math.max(0, s.scroll - pageTop));
  s.page.style.boxShadow = SHADOW;
  document.body.appendChild(layer);
  document.body.appendChild(s.dim);
  scroller.scrollTop = s.entry.scrollTop;
  document.documentElement.dataset.nav = "back";
  placeSwipe(s);
}

function onTouchStart(event: TouchEvent) {
  if (sliding || swipe || event.touches.length !== 1) return;
  const touch = event.touches[0];
  if (touch.clientX > EDGE_PX) return;
  const page = document.querySelector<HTMLElement>("[data-page-root]");
  const entry = swipeTarget();
  if (!page || !entry) return;
  // Decode the screen underneath now, before it's needed.
  void decodeImages(entry.images, 0);
  swipe = {
    entry, page, startX: touch.clientX, startY: touch.clientY, engaged: false,
    samples: [{ x: 0, t: event.timeStamp }], x: 0, frame: 0,
    savedStyle: page.getAttribute("style"), width: window.innerWidth, scroll: window.scrollY,
    record: null, phase: "drag",
  };
}

function onTouchMove(event: TouchEvent) {
  const s = swipe;
  if (!s) return;
  const touch = event.touches[0];
  if (!touch) return;
  const dx = touch.clientX - s.startX;
  const dy = touch.clientY - s.startY;
  if (!s.engaged) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > dx) { swipe = null; return; }
    if (dx < 10 || dx < Math.abs(dy)) return;
    if (window.__mmSlideDebug) {
      s.record = { direction: "swipe-back", from: window.location.href, to: "", reduced: false, animStart: 0, animEnd: 0, frames: [] };
      startRecord(s.record, s.page, () => s.layer ?? null, () => s.scroller ?? null, () => s.phase);
    }
    engageSwipe(s);
  }
  event.preventDefault();
  s.x = Math.max(0, dx);
  s.samples.push({ x: s.x, t: event.timeStamp });
  if (s.samples.length > 6) s.samples.shift();
  if (!s.frame) s.frame = requestAnimationFrame(() => placeSwipe(s));
}

function onTouchEnd() {
  const s = swipe;
  if (!s) return;
  if (!s.engaged) { swipe = null; return; }
  if (s.frame) cancelAnimationFrame(s.frame);
  placeSwipe(s);
  const first = s.samples[0];
  const last = s.samples[s.samples.length - 1];
  const velocity = last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0; // px per ms
  const complete = velocity > 0.5 || (s.x / s.width > 0.35 && velocity > -0.3);
  const remaining = complete ? s.width - s.x : s.x;
  const duration = Math.round(Math.max(160, Math.min(DURATION_MS, remaining / Math.max(Math.abs(velocity), 1.1))));
  const timing: KeyframeAnimationOptions = { duration, easing: RELEASE_EASE, fill: "both" };
  const pageTo = complete ? s.width : 0;
  const layerFrom = -PARALLAX * s.width * (1 - s.x / s.width);
  const layerTo = complete ? 0 : -PARALLAX * s.width;
  const dimFrom = DIM * (1 - s.x / s.width);
  const animations = [
    s.page.animate([{ transform: `translate3d(${s.x}px,0,0)` }, { transform: `translate3d(${pageTo}px,0,0)` }], timing),
    s.layer!.animate([{ transform: `translate3d(${layerFrom}px,0,0)` }, { transform: `translate3d(${layerTo}px,0,0)` }], timing),
    s.dim!.animate([{ opacity: dimFrom }, { opacity: complete ? 0 : DIM }], timing),
  ];
  s.phase = "anim";
  if (s.record) { s.record.result = complete ? "complete" : "cancel"; s.record.animStart = Math.round(performance.now()); }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (complete) void finishSwipe(s, animations);
    else cancelSwipe(s, animations);
  };
  Promise.all(animations.map((animation) => animation.finished)).then(finish, finish);
  window.setTimeout(finish, duration + 600);
}

function endSwipe(s: Swipe) {
  s.layer?.remove();
  s.dim?.remove();
  s.entry.copy.remove();
  if (document.documentElement.dataset.nav === "back") delete document.documentElement.dataset.nav;
  sliding = false;
  swipe = null;
  s.phase = "done";
  if (s.record) { s.record.to = window.location.href; s.record.animEnd = Math.round(performance.now()); }
}

function cancelSwipe(s: Swipe, animations: Animation[]) {
  animations.forEach((animation) => animation.cancel());
  restoreStyle(s.page, s.savedStyle);
  s.spacer?.remove();
  if (Math.abs(window.scrollY - s.scroll) > 1) window.scrollTo(0, s.scroll);
  endSwipe(s);
}

// The page is off to the right and the copy of the screen before is in
// place. The copy stays up, on top, while the app goes back and that screen
// renders underneath it at the same scroll spot; then the copy goes.
async function finishSwipe(s: Swipe, animations: Animation[]) {
  const layer = s.layer!;
  layer.style.zIndex = "3";
  layer.style.transform = "translate3d(0,0,0)";
  s.dim!.style.opacity = "0";
  animations.forEach((animation) => animation.cancel());
  restoreStyle(s.page, s.savedStyle);
  isolatePage(s.page);
  s.spacer?.remove();
  s.phase = "settle";
  const before = window.location.href;
  copies.pop();
  window.history.back();
  await afterNavigation(before, s.page);
  window.scrollTo(0, s.entry.scrollTop + pageTopOf(s.page));
  await readyVisibleImages(s.page, PAGE_DECODE_MS);
  restoreStyle(s.page, s.savedStyle);
  endSwipe(s);
}

function installSwipeBack() {
  if (swipeInstalled) return;
  swipeInstalled = true;
  document.addEventListener("touchstart", onTouchStart, { passive: true });
  document.addEventListener("touchmove", onTouchMove, { passive: false });
  document.addEventListener("touchend", onTouchEnd, { passive: true });
  document.addEventListener("touchcancel", onTouchEnd, { passive: true });
}

// ---------------------------------------------------------------- entry point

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
    else void slideInApp(direction, navigate, page);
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
