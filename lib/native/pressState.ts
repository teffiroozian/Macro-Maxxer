// Touch feedback that behaves like iOS instead of the web's :active.
//
// In the web view :active turns on the instant a finger lands, so starting a
// scroll on a card flashes it. iOS waits a beat before highlighting, and drops
// the highlight as soon as the finger moves. This marks the touched element
// and its ancestors with data-pressed on that timing; the `active:` variant
// in globals.css reads data-pressed in the native app.

const PRESS_DELAY_MS = 90; // a finger resting this long is pressing, not scrolling
const RELEASE_MS = 110; // a held press lets go after the finger lifts
const MOVE_SLOP_PX = 8;

let pressed: Element[] = [];
let timer = 0;
let releaseTimer = 0;
let start: { x: number; y: number } | null = null;
let target: Element | null = null;

function clear() {
  window.clearTimeout(timer);
  timer = 0;
  pressed.forEach((el) => el.removeAttribute("data-pressed"));
  pressed = [];
}

function press() {
  timer = 0;
  if (!target) return;
  const chain: Element[] = [];
  for (let el: Element | null = target; el && el !== document.documentElement; el = el.parentElement) {
    el.setAttribute("data-pressed", "");
    chain.push(el);
  }
  pressed = chain;
}

// Drops any press at once. A tap that opens another screen calls this before
// the old screen is pictured for the slide, so the picture never shows the
// tapped logo or card pressed (lib/native/pageTransition.ts).
export function clearPressState() {
  window.clearTimeout(releaseTimer);
  target = null;
  start = null;
  clear();
}

export function installPressState() {
  const onStart = (event: TouchEvent) => {
    window.clearTimeout(releaseTimer);
    clear();
    if (event.touches.length !== 1) { target = null; return; }
    const touch = event.touches[0];
    start = { x: touch.clientX, y: touch.clientY };
    target = event.target instanceof Element ? event.target : null;
    timer = window.setTimeout(press, PRESS_DELAY_MS);
  };
  const cancel = () => { target = null; start = null; clear(); };
  const onMove = (event: TouchEvent) => {
    if (!start || !target) return;
    const touch = event.touches[0];
    if (!touch) return;
    if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > MOVE_SLOP_PX) cancel();
  };
  const onEnd = () => {
    if (!target) return;
    if (timer) {
      // Lifted before the delay: a quick tap shows no press at all. A brief
      // pressed look here was the flash on a tapped logo or card, which then
      // showed again in the picture of the old screen during the page slide.
      window.clearTimeout(timer);
      timer = 0;
    }
    target = null;
    start = null;
    releaseTimer = window.setTimeout(clear, RELEASE_MS);
  };
  const options = { passive: true, capture: true } as const;
  document.addEventListener("touchstart", onStart, options);
  document.addEventListener("touchmove", onMove, options);
  document.addEventListener("touchend", onEnd, options);
  document.addEventListener("touchcancel", cancel, options);
  window.addEventListener("scroll", cancel, options);
  return () => {
    document.removeEventListener("touchstart", onStart, options);
    document.removeEventListener("touchmove", onMove, options);
    document.removeEventListener("touchend", onEnd, options);
    document.removeEventListener("touchcancel", cancel, options);
    window.removeEventListener("scroll", cancel, options);
    clear();
  };
}
