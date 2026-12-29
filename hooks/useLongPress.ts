"use client";
import { useRef, type MouseEvent, type PointerEvent } from "react";
import { hapticLight } from "@/lib/native/haptics";

const HOLD_MS = 450;
const SLOP = 8;

// Press and hold (iOS-style) to run `onHold`; the tap that ends the hold doesn't also count as a tap.
// A scroll or drag cancels it. Spread the result on the element.
export function useLongPress(onHold: (() => void) | undefined) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const cancel = () => { if (timer.current !== null) window.clearTimeout(timer.current); timer.current = null; start.current = null; };
  if (!onHold) return {};
  return {
    onPointerDown: (event: PointerEvent) => {
      fired.current = false;
      start.current = { x: event.clientX, y: event.clientY };
      timer.current = window.setTimeout(() => { fired.current = true; timer.current = null; hapticLight(); onHold(); }, HOLD_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      const s = start.current;
      if (s && Math.hypot(event.clientX - s.x, event.clientY - s.y) > SLOP) cancel();
    },
    // The hold's own release can be followed by a click; any later click is a real one.
    onPointerUp: () => { cancel(); if (fired.current) window.setTimeout(() => { fired.current = false; }, 350); },
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onClickCapture: (event: MouseEvent) => { if (fired.current) { event.preventDefault(); event.stopPropagation(); fired.current = false; } },
  };
}
