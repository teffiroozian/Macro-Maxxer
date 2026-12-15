"use client";
import { useEffect, useRef } from "react";
import { getOrderCountDigit } from "@/lib/native/navigation";

// The Order tab's bag. When the order grows the bag hops and the count pops (Tef, 2026-12-15),
// so every add in the app is seen landing in the order.
export default function OrderBagIcon({ count }: { count: number }) {
  const digit = getOrderCountDigit(count);
  const bag = useRef<HTMLSpanElement>(null);
  const before = useRef(count);
  const mounted = useRef(0);
  useEffect(() => { mounted.current = performance.now(); }, []);
  useEffect(() => {
    const grew = count > before.current;
    before.current = count;
    // The saved order loading in at launch is not an add.
    if (!grew || performance.now() - mounted.current < 800 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    bag.current?.animate(
      [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-5px) scale(1.18)", offset: 0.35 }, { transform: "translateY(1px) scale(0.94)", offset: 0.7 }, { transform: "translateY(0) scale(1)" }],
      { duration: 460, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" },
    );
  }, [count]);
  return (
    <span ref={bag} className="relative block size-[23px]" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-full">
        <path d="M4.5 7.5h15l-1 13h-13l-1-13Z M9 7.5V6a3 3 0 0 1 6 0v1.5" />
      </svg>
      {digit ? (
        <span key={count} className={`native-order-count absolute inset-x-0 top-[9px] text-center font-heading font-bold leading-none ${count >= 10 ? "text-[8px]" : "text-[9.5px]"}`}>
          {digit}
        </span>
      ) : null}
    </span>
  );
}
