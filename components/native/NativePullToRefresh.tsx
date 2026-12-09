"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { hapticLight, hapticSelection } from "@/lib/native/haptics";

// How far past the top (in points) a pull must go before release refreshes.
const THRESHOLD = 84;
// Space held open above the page while the ring spins.
const HOLD = 72;
// Long enough to read as a refresh. The data is on the device, so it is instant.
const SPIN_MS = 650;

// One lap of the ring (r = 18) is about 113. Each macro arc grows with the pull.
const ARCS = [
  { className: "stroke-[#c2410c] dark:stroke-[#f96306]", length: 36, offset: 0 },
  { className: "stroke-[#ca8a04] dark:stroke-[#f9c406]", length: 30, offset: -42 },
  { className: "stroke-[#2563eb] dark:stroke-[#336dfa]", length: 22, offset: -78 },
];

/**
 * Pull-to-refresh for the tab pages: pull past the top and a protein, carbs
 * and fat ring fills in; let go once it's full and the page reloads what's
 * saved on the device. It rides the web view's own rubber band, so the
 * page moves exactly as any iOS scroll view does.
 */
export default function NativePullToRefresh({ children }: { children: ReactNode }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [generation, setGeneration] = useState(0);
  const touching = useRef(false);
  const armed = useRef(false);
  const refreshingRef = useRef(false);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      if (refreshingRef.current) return;
      const distance = Math.max(0, -window.scrollY);
      setPull(distance);
      const ready = touching.current && distance >= THRESHOLD;
      if (ready !== armed.current) {
        armed.current = ready;
        if (ready) hapticSelection();
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(read); };
    const start = () => { touching.current = true; };
    const end = () => {
      touching.current = false;
      if (!armed.current || refreshingRef.current) return;
      armed.current = false;
      refreshingRef.current = true;
      setRefreshing(true);
      setPull(HOLD);
      window.setTimeout(() => {
        setGeneration((value) => value + 1);
        hapticLight();
        refreshingRef.current = false;
        setRefreshing(false);
        setPull(0);
      }, SPIN_MS);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchend", end, { passive: true });
    window.addEventListener("touchcancel", end, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
    };
  }, []);

  const progress = refreshing ? 1 : Math.min(1, pull / THRESHOLD);
  const visible = refreshing || pull > 4;
  const label = refreshing ? "Refreshing" : progress >= 1 ? "Release to refresh" : "Pull to refresh";

  return (
    <>
      <div
        aria-hidden={!visible}
        role="status"
        className="pointer-events-none fixed inset-x-0 top-0 z-[var(--z-nav)] flex flex-col items-center gap-1.5"
        style={{
          paddingTop: "calc(var(--safe-area-top) + 8px)",
          opacity: visible ? Math.min(1, 0.25 + progress) : 0,
          // Slides down out from under the status bar as the page is pulled.
          transform: `translateY(${Math.min(pull, HOLD) - HOLD}px)`,
          transition: refreshing || pull === 0 ? "opacity 180ms ease-out, transform 260ms cubic-bezier(.2,.8,.2,1)" : undefined,
        }}
      >
        <svg
          width="38"
          height="38"
          viewBox="0 0 46 46"
          className={refreshing ? "motion-safe:animate-spin" : undefined}
          style={{ transform: refreshing ? undefined : `rotate(${progress * 150}deg)` }}
          aria-hidden="true"
        >
          <circle cx="23" cy="23" r="18" fill="none" strokeWidth="5" className="stroke-slate-200 dark:stroke-slate-700" />
          {ARCS.map((arc) => (
            <circle
              key={arc.offset}
              cx="23"
              cy="23"
              r="18"
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
              className={arc.className}
              strokeDasharray={`${Math.max(0.01, arc.length * progress)} 113`}
              strokeDashoffset={arc.offset}
              transform="rotate(-90 23 23)"
            />
          ))}
        </svg>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{visible ? label : ""}</span>
      </div>
      {/* Holds the page down under the spinning ring, then lets it settle back. */}
      <div
        aria-hidden="true"
        style={{ height: refreshing ? HOLD : 0, transition: "height 260ms cubic-bezier(.2,.8,.2,1)" }}
      />
      <div key={generation} className="contents">{children}</div>
    </>
  );
}
