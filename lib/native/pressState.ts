// Touch feedback that behaves like iOS instead of the web's :active.
//
// In the web view :active turns on the instant a finger lands, so starting a
// scroll on a card flashes it. iOS waits a beat before highlighting, and drops
// the highlight as soon as the finger moves. This marks the touched element
// and its ancestors with data-pressed on that timing; the `active:` variant
// in globals.css reads data-pressed in the native app.

const PRESS_DELAY_MS = 90; // a finger resting this long is pressing, not scrolling
const TAP_FLASH_MS = 110; // a quick tap still gets a short, visible press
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
      // Lifted before the delay: show a brief press so the tap is felt.
      window.clearTimeout(timer);
      press();
    }
    target = null;
    start = null;
    releaseTimer = window.setTimeout(clear, TAP_FLASH_MS);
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
