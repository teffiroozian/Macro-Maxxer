"use client";

import { useEffect, useRef, type RefObject } from "react";

// Pull a bottom sheet down to close it, as on iOS: from anywhere on the
// sheet, or from its list once that list is scrolled to the top. A short,
// slow pull springs back. Works on the DOM directly so the sheet follows
// the finger without re-rendering.
export function useSheetDragToClose(panelRef: RefObject<HTMLElement | null>, onClose: () => void, enabled = true) {
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!enabled || !panel) return;

    let startX = 0;
    let startY = 0;
    let scroller: HTMLElement | null = null;
    let tracking = false;
    let dragging = false;
    let offset = 0;
    let lastY = 0;
    let lastAt = 0;
    let velocity = 0;

    const findScroller = (from: EventTarget | null) => {
      let node = from instanceof HTMLElement ? from : null;
      while (node && node !== panel) {
        const { overflowY } = getComputedStyle(node);
        if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
        node = node.parentElement;
      }
      return null;
    };

    const onStart = (event: TouchEvent) => {
      const target = event.target as HTMLElement | null;
      tracking = event.touches.length === 1 && !target?.closest("input, textarea, select, [data-sheet-no-drag]");
      if (!tracking) return;
      startX = event.touches[0].clientX;
      startY = lastY = event.touches[0].clientY;
      lastAt = event.timeStamp;
      velocity = 0;
      scroller = findScroller(target);
      dragging = false;
      offset = 0;
    };

    const onMove = (event: TouchEvent) => {
      if (!tracking) return;
      const x = event.touches[0].clientX;
      const y = event.touches[0].clientY;
      const dy = y - startY;
      if (!dragging) {
        const atTop = !scroller || scroller.scrollTop <= 0;
        if (dy > 6 && atTop && Math.abs(x - startX) < dy) {
          dragging = true;
          startY = y;
          panel.style.transition = "none";
        } else if (Math.abs(dy) > 6 || Math.abs(x - startX) > 6) {
          tracking = false;
          return;
        } else {
          return;
        }
      }
      event.preventDefault();
      offset = Math.max(0, y - startY);
      const dt = event.timeStamp - lastAt;
      // Smoothed, so one jittery frame at release doesn't decide the outcome.
      if (dt > 0) velocity = velocity * 0.4 + ((y - lastY) / dt) * 0.6;
      lastY = y;
      lastAt = event.timeStamp;
      panel.style.transform = `translateY(${offset}px)`;
    };

    const onEnd = () => {
      if (!dragging) { tracking = false; return; }
      tracking = dragging = false;
      const height = panel.getBoundingClientRect().height;
      // Like iOS: the direction the finger was moving when it let go decides.
      // A quick flick down closes; pulled far down and let go closes; but a
      // sheet pulled down and then pushed back up stays open.
      const movingUp = velocity < -0.05;
      const close = velocity > 0.5 || (!movingUp && offset > Math.min(140, height * 0.3));
      panel.style.transition = `transform ${close ? 220 : 320}ms cubic-bezier(.3,.9,.3,1)`;
      if (close) {
        panel.style.transform = `translateY(${height + 24}px)`;
        window.setTimeout(() => { onCloseRef.current(); panel.style.transition = ""; }, 200);
      } else {
        panel.style.transform = "";
        window.setTimeout(() => { panel.style.transition = ""; }, 340);
      }
    };

    panel.addEventListener("touchstart", onStart, { passive: true });
    panel.addEventListener("touchmove", onMove, { passive: false });
    panel.addEventListener("touchend", onEnd);
    panel.addEventListener("touchcancel", onEnd);
    return () => {
      panel.removeEventListener("touchstart", onStart);
      panel.removeEventListener("touchmove", onMove);
      panel.removeEventListener("touchend", onEnd);
      panel.removeEventListener("touchcancel", onEnd);
    };
  }, [panelRef, enabled]);
}
