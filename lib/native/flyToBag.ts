import { getCartCount } from "@/stores/cartStore";

// F1 (Tef, 2026-12-15): when something is added to the order, a small photo of it arcs from the
// tapped button into the Order tab's bag, and the bag hops and its count changes as it lands.
// Only when the order really grew (a "Start a new order?" question can stop an add).
const CHECK_AFTER = 60;
export const FLIGHT_MS = 720;
let landsAt = 0;

// How long until a flight in progress lands (0 when none); the bag waits for it.
export const bagLandsIn = () => Math.max(0, landsAt - performance.now());

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The food photo near the button: the card's first picture that is not a logo.
function photoNear(from: Element) {
  const box = from.closest("article, li, [data-fly-source]");
  const images = box ? [...box.querySelectorAll("img")] : [];
  const food = images.find((image) => !/logo|brand/i.test(image.currentSrc || image.src));
  return food?.currentSrc || food?.src || "";
}

// `photo`: the card's own picture. The flight then starts as that picture, where it sits, and
// shrinks on its way down (grid cards; Tef, 2026-12-16), instead of a small dot from the button.
export function flyToBagIfAdded(from: Element | null, image?: string, photo?: Element | null) {
  if (!from || typeof window === "undefined" || calm()) return;
  const bag = document.querySelector<HTMLElement>("[data-order-bag]");
  if (!bag || !bag.getClientRects().length) return;
  const before = getCartCount();
  const start = (photo ?? from).getBoundingClientRect();
  // Held for the bag while we wait to see whether the add went through.
  landsAt = performance.now() + CHECK_AFTER + FLIGHT_MS;
  window.setTimeout(() => {
    if (getCartCount() <= before) { landsAt = 0; return; }
    launch(start, bag.getBoundingClientRect(), image ?? photoNear(from), Boolean(photo));
  }, CHECK_AFTER);
}

function launch(from: DOMRect, to: DOMRect, image: string, whole = false) {
  const p = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
  const b = { x: to.left + to.width / 2, y: to.top + to.height / 2 };
  const c = { x: Math.max(p.x, b.x) + 30, y: Math.min(p.y, b.y) - 56 };
  // Whole-photo flights start at the photo's size and end at the dot's.
  const size = whole ? Math.max(36, Math.min(from.width, from.height)) : 36;
  const end = 36 / size;
  const dot = document.createElement("div");
  dot.setAttribute("aria-hidden", "true");
  dot.style.cssText = `position:fixed;left:0;top:0;width:${size}px;height:${size}px;border-radius:${whole ? "18px" : "9999px"};z-index:2147483000;pointer-events:none;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,.28);background:${image ? (whole ? "#f1f5f9" : "#fff") : "var(--product-accent-strong, #047857)"}`;
  if (image) {
    const img = document.createElement("img");
    img.src = image;
    img.alt = "";
    img.style.cssText = `width:100%;height:100%;object-fit:contain;transform:scale(${whole ? 0.8 : 1.25})`;
    dot.appendChild(img);
  }
  document.body.appendChild(dot);
  const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const frames: Keyframe[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const e = ease(u);
    const a = 1 - e;
    const x = a * a * p.x + 2 * a * e * c.x + e * e * b.x;
    const y = a * a * p.y + 2 * a * e * c.y + e * e * b.y;
    if (whole) {
      // A small lift first, then it shrinks to the dot and drops into the bag.
      const lift = 1 + 0.06 * Math.sin(Math.min(1, u * 5) * Math.PI);
      const scale = (1 + (end - 1) * Math.min(1, e * 1.25)) * lift * (1 - 0.55 * Math.max(0, (u - 0.75) / 0.25));
      const radius = 18 + (size / 2 - 18) * Math.min(1, e * 1.5);
      const opacity = 1 - Math.max(0, (u - 0.9) / 0.1);
      frames.push({ transform: `translate(${x - size / 2}px, ${y - size / 2}px) scale(${scale})`, borderRadius: `${radius}px`, opacity });
      continue;
    }
    const scale = 0.4 + 0.6 * (1 - Math.pow(1 - Math.min(1, u * 4), 3)) - 0.55 * Math.max(0, (u - 0.7) / 0.3);
    const opacity = Math.min(1, u * 8) * (1 - Math.max(0, (u - 0.9) / 0.1));
    frames.push({ transform: `translate(${x - size / 2}px, ${y - size / 2}px) scale(${scale})`, opacity });
  }
  const flight = dot.animate(frames, { duration: FLIGHT_MS, easing: "linear", fill: "forwards" });
  flight.onfinish = () => dot.remove();
  flight.oncancel = () => dot.remove();
}
