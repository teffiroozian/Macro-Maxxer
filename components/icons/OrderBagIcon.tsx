"use client";
import { useLayoutEffect, useRef } from "react";
import { getOrderCountDigit } from "@/lib/native/navigation";
import { bagLandsIn } from "@/lib/native/flyToBag";

const HOP: Keyframe[] = [
  { transform: "translateY(0) scale(1)" },
  { transform: "translateY(-6px) scale(1.2)", offset: 0.3 },
  { transform: "translateY(1.5px) scale(0.93)", offset: 0.62 },
  { transform: "translateY(-1px) scale(1.03)", offset: 0.82 },
  { transform: "translateY(0) scale(1)" },
];

// The Order tab's bag. When the order grows the bag hops and the count pops (Tef, 2026-12-15),
// so every add in the app is seen landing in the order. When a photo is flying in (F1,
// lib/native/flyToBag.ts) the old count stays until it lands, then the hop and the new count.
export default function OrderBagIcon({ count }: { count: number }) {
  const digit = getOrderCountDigit(count);
  const bag = useRef<HTMLSpanElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const before = useRef(count);
  const mounted = useRef(0);
  useLayoutEffect(() => { mounted.current = performance.now(); }, []);
  useLayoutEffect(() => {
    const previous = before.current;
    const grew = count > previous;
    before.current = count;
    // The saved order loading in at launch is not an add.
    if (!grew || performance.now() - mounted.current < 800 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const hop = () => bag.current?.animate(HOP, { duration: 520, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" });
    const wait = bagLandsIn();
    if (!wait) { hop(); return; }
    // Hold the old count (the new one would pop before the photo arrives).
    const el = number.current;
    const next = el?.textContent ?? "";
    const old = getOrderCountDigit(previous);
    if (el && old) { el.getAnimations().forEach((animation) => animation.cancel()); el.textContent = old; }
    const timer = window.setTimeout(() => {
      hop();
      if (el && el.isConnected) {
        el.textContent = next;
        el.animate([{ transform: "translateY(5px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
      }
    }, wait - 40);
    return () => window.clearTimeout(timer);
  }, [count]);
  return (
    <span ref={bag} data-order-bag="" className="relative block size-[23px]" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-full">
        <path d="M4.5 7.5h15l-1 13h-13l-1-13Z M9 7.5V6a3 3 0 0 1 6 0v1.5" />
      </svg>
      {digit ? (
        <span ref={number} key={count} className={`native-order-count absolute inset-x-0 top-[9px] text-center font-heading font-bold leading-none ${count >= 10 ? "text-[8px]" : "text-[9.5px]"}`}>
          {digit}
        </span>
      ) : null}
    </span>
  );
}
