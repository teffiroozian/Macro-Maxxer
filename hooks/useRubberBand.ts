"use client";
import { useEffect, type RefObject } from "react";

// A dropdown that looks like a list invites a scroll. When the list has nothing more to show, dragging it
// must not scroll the page behind; instead it gives a little and springs back, like the end of an iOS list.
// Lists that do scroll keep their own scrolling and only resist once they reach an end.
const GIVE = 0.28;
const LIMIT = 44;

// inner: a list inside this one that handles its own drags (a panel around its item list).
export function useRubberBand(ref: RefObject<HTMLElement | null>, active = true, inner?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return;
    let startX = 0;
    let startY = 0;
    let sideways: boolean | null = null;
    let pulling = false;
    let skip = false;
    const start = (event: TouchEvent) => {
      skip = Boolean(inner?.current && event.target instanceof Node && inner.current.contains(event.target));
      if (skip) return;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      sideways = null;
      pulling = false;
      node.style.transition = "none";
    };
    const move = (event: TouchEvent) => {
      if (skip) return;
      const dx = event.touches[0].clientX - startX;
      const dy = event.touches[0].clientY - startY;
      // A sideways drag belongs to a row inside that scrolls across (nutrient chips): leave it alone.
      if (sideways === null) sideways = Math.abs(dx) > Math.abs(dy);
      if (sideways) return;
      const room = node.scrollHeight - node.clientHeight;
      const atTop = node.scrollTop <= 0;
      const atEnd = node.scrollTop >= room - 1;
      // Scrolling within the list: leave it alone.
      if (!pulling && room > 1 && !((atTop && dy > 0) || (atEnd && dy < 0))) return;
      pulling = true;
      if (event.cancelable) event.preventDefault();
      const give = Math.max(-LIMIT, Math.min(LIMIT, dy * GIVE));
      node.style.transform = `translate3d(0, ${give}px, 0)`;
    };
    const end = () => {
      if (!pulling) return;
      pulling = false;
      node.style.transition = "transform 420ms cubic-bezier(0.22, 1.2, 0.36, 1)";
      node.style.transform = "";
    };
    node.addEventListener("touchstart", start, { passive: true });
    // Not passive: stopping the page from scrolling needs preventDefault.
    node.addEventListener("touchmove", move, { passive: false });
    node.addEventListener("touchend", end);
    node.addEventListener("touchcancel", end);
    return () => {
      node.removeEventListener("touchstart", start);
      node.removeEventListener("touchmove", move);
      node.removeEventListener("touchend", end);
      node.removeEventListener("touchcancel", end);
      node.style.transform = "";
      node.style.transition = "";
    };
  }, [ref, active, inner]);
}

// The clear layer behind an open dropdown: a drag on it must not scroll the page either.
export function useNoScrollBehind(ref: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return;
    const stop = (event: TouchEvent) => { if (event.cancelable) event.preventDefault(); };
    node.addEventListener("touchmove", stop, { passive: false });
    return () => node.removeEventListener("touchmove", stop);
  }, [ref, active]);
}
