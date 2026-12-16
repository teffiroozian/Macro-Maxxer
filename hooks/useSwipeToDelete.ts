"use client";
import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { hapticLight, hapticWarning } from "@/lib/native/haptics";

// Swipe a card left to show a red Delete behind it; a long swipe deletes straight away (with a haptic
// as it arms), like iOS Mail. The finger moves the card through the DOM, no re-render per frame.
// Same feel as Home's "Your meal" card.
const SWIPE_OPEN = 102;
// White space between the moved card and the red button, so the two never touch (Tef, 2026-12-16).
const GAP = 10;
const FULL_SWIPE = 0.55;
const SPRING = "transform 420ms cubic-bezier(.22,1.2,.36,1)";

export function useSwipeToDelete(onDelete: () => void) {
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; start: number; axis?: "x" | "y"; offset: number; lastX: number; lastT: number; v: number; armed: boolean } | null>(null);
  const moved = useRef(false);

  const paint = (x: number, animate: boolean) => {
    if (card.current) {
      card.current.style.transition = animate ? SPRING : "none";
      card.current.style.transform = x ? `translateX(${x}px)` : "";
    }
    const button = action.current;
    if (button) {
      const reveal = Math.min(1, Math.max(0, -x / SWIPE_OPEN));
      button.style.transition = animate ? "width 420ms cubic-bezier(.22,1.2,.36,1), opacity 200ms" : "none";
      button.style.width = `${Math.max(0, -x - GAP) + 24}px`;
      button.style.opacity = x < -GAP ? "1" : "0";
      const icon = button.firstElementChild as HTMLElement | null;
      if (icon) { icon.style.transition = button.style.transition; icon.style.transform = `scale(${0.6 + 0.4 * reveal})`; icon.style.opacity = String(reveal); }
    }
  };
  const settle = (to: "open" | "shut") => { setOpen(to === "open"); paint(to === "open" ? -SWIPE_OPEN : 0, true); };
  const remove = () => {
    paint(-(card.current?.offsetWidth ?? 340) - 24, true);
    window.setTimeout(() => { setOpen(false); paint(0, false); onDelete(); }, 220);
  };

  const onPointerDown = (e: PointerEvent) => {
    // The card's own controls (the stepper) keep their taps.
    if ((e.target as HTMLElement).closest("[data-no-swipe]")) { drag.current = null; return; }
    const start = open ? -SWIPE_OPEN : 0;
    drag.current = { x: e.clientX, y: e.clientY, start, offset: start, lastX: e.clientX, lastT: e.timeStamp, v: 0, armed: false };
    moved.current = false;
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis && Math.hypot(dx, dy) > 6) d.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
    if (d.axis !== "x") return;
    moved.current = true;
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = 0.8 * ((e.clientX - d.lastX) / dt) + 0.2 * d.v;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    const width = card.current?.offsetWidth ?? 340;
    const next = d.start + dx;
    d.offset = next > 0 ? Math.sqrt(next) * 4 : Math.max(next, -width);
    paint(d.offset, false);
    const armed = -d.offset > width * FULL_SWIPE;
    if (armed !== d.armed) { d.armed = armed; if (armed) hapticWarning(); else hapticLight(); }
  };
  const onPointerEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.axis !== "x") return;
    if (d.armed || (d.v < -1.6 && -d.offset > SWIPE_OPEN)) { remove(); return; }
    if (d.v < -0.4) settle("open");
    else if (d.v > 0.4) settle("shut");
    else settle(d.offset < -SWIPE_OPEN / 2 ? "open" : "shut");
  };
  // A swipe, or a tap while Delete shows, shouldn't also open the item.
  const onClickCapture = (e: MouseEvent) => {
    if (moved.current || open) {
      e.preventDefault();
      e.stopPropagation();
      if (!moved.current) settle("shut");
      moved.current = false;
    }
  };

  return {
    open,
    remove,
    cardRef: card,
    actionRef: action,
    cardProps: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onClickCapture, style: { touchAction: "pan-y" as const } },
  };
}
