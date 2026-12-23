"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Capacitor, registerPlugin, type Plugin, type PluginListenerHandle } from "@capacitor/core";
import { getTheme, subscribeToTheme } from "@/lib/theme";
import type { NativeDestination } from "@/lib/native/navigation";

type NativeTabBarPlugin = Plugin & {
  isSupported(): Promise<{ supported: boolean }>;
  update(options: {
    visible: boolean;
    active: string;
    badge: number;
    // Holding the bag offers Clear order.
    canClear: boolean;
    dark: boolean;
    x: number;
    y: number;
    width: number;
    height: number;
  }): Promise<void>;
  setRefresh(options: { enabled: boolean }): Promise<void>;
  setAppearance(options: { dark: boolean }): Promise<void>;
  // Page slides run by UIKit (lib/native/pageTransition.ts).
  beginSlide(options: { direction: "forward" | "back" }): Promise<{ ok: boolean }>;
  finishSlide(options: { moved: boolean }): Promise<void>;
  addListener(event: "tap", listener: (data: { id: NativeDestination }) => void): Promise<PluginListenerHandle>;
  addListener(event: "clear", listener: () => void): Promise<PluginListenerHandle>;
  addListener(event: "refresh", listener: () => void): Promise<PluginListenerHandle>;
};

export const NativeTabBar = registerPlugin<NativeTabBarPlugin>("NativeTabBar");

export function nativeTabBarAvailable() {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("NativeTabBar");
}

// Keeps the native area behind the web page (seen when a pull or bounce goes
// past the ends) in the page color for the current theme.
function useNativeAppearance() {
  useEffect(() => {
    if (!nativeTabBarAvailable()) return;
    const sync = () => { NativeTabBar.setAppearance({ dark: getTheme() === "dark" }).catch(() => {}); };
    sync();
    return subscribeToTheme(sync);
  }, []);
}

let supportPromise: Promise<boolean> | null = null;
function nativeGlassSupported() {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("NativeTabBar")) return Promise.resolve(false);
  supportPromise ??= NativeTabBar.isSupported().then((result) => result.supported).catch(() => false);
  return supportPromise;
}

// True when a sheet, dialog or anything else is drawn over the web tab bar:
// the native bar then hides, exactly as the web bar would be covered.
function isCovered(nav: HTMLElement) {
  const rect = nav.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return true;
  const y = rect.top + rect.height / 2;
  return [rect.left + 24, rect.left + rect.width / 2, rect.right - 24].some((x) => {
    const top = document.elementFromPoint(x, y);
    return !top || !nav.contains(top);
  });
}

/**
 * Mirrors the web tab bar into a native Liquid Glass bar on iOS 26+.
 * Returns true while the native bar is in charge, so the web bar can hide.
 */
export function useNativeGlassTabBar({ navRef, active, badge, canClear, keyboardOpen, onTap, onClear }: {
  navRef: RefObject<HTMLElement | null>;
  active: NativeDestination | null;
  badge: number;
  canClear: boolean;
  keyboardOpen: boolean;
  onTap: (id: NativeDestination) => void;
  onClear: () => void;
}) {
  useNativeAppearance();
  const [enabled, setEnabled] = useState(false);
  const onTapRef = useRef(onTap);
  const onClearRef = useRef(onClear);
  useEffect(() => { onTapRef.current = onTap; onClearRef.current = onClear; }, [onTap, onClear]);
  const stateRef = useRef({ active, badge, canClear, keyboardOpen });
  const syncRef = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    nativeGlassSupported().then((supported) => { if (!cancelled) setEnabled(supported); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    let lastSent = "";
    let resting: { x: number; y: number; width: number; height: number } | null = null;
    let restingVisible = false;
    const send = () => {
      frame = 0;
      const nav = navRef.current;
      if (!nav) return;
      const { active: current, badge: count, canClear: clearable, keyboardOpen: typing } = stateRef.current;
      const rect = nav.getBoundingClientRect();
      // A bounce past either end drags fixed elements along with the page.
      // Take that offset back out so the native bar stays put, like a real
      // tab bar, while the page lifts or drops under it.
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const overscroll = window.scrollY - Math.min(Math.max(window.scrollY, 0), maxScroll);
      // While the page is past either end, keep the last resting position
      // instead of chasing the bounce: chasing it arrives a frame late and
      // makes the bar jitter.
      if (overscroll === 0 || !resting) {
        resting = {
          x: Math.round(rect.left * 2) / 2,
          y: Math.round((rect.top + overscroll) * 2) / 2,
          width: Math.round(rect.width * 2) / 2,
          height: Math.round(rect.height * 2) / 2,
        };
      }
      // Past either end the web bar is dragged partly off screen, so the
      // cover check would wrongly hide the native bar. Keep the last answer.
      const sliding = document.documentElement.dataset.nav !== undefined;
      if (overscroll === 0 && !sliding) restingVisible = !typing && !isCovered(nav);
      const options = {
        visible: typing ? false : restingVisible,
        active: current ?? "",
        badge: count,
        canClear: clearable,
        dark: getTheme() === "dark",
        ...resting,
      };
      const key = JSON.stringify(options);
      if (key === lastSent) return;
      lastSent = key;
      NativeTabBar.update(options).catch(() => {});
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(send); };
    syncRef.current = schedule;

    const tap = NativeTabBar.addListener("tap", ({ id }) => onTapRef.current(id));
    const clear = NativeTabBar.addListener("clear", () => onClearRef.current());
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "open", "hidden"] });
    // During a page slide the old screen is a frozen picture, so the cover
    // check can't see the web bar and hides the native one. Nothing in the
    // page changes when the slide ends, so check again then (data-nav goes
    // away), or the bar stays hidden until the next scroll.
    const slideObserver = new MutationObserver(schedule);
    slideObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-nav"] });
    const events = ["resize", "transitionend", "animationend", "scroll"] as const;
    events.forEach((name) => window.addEventListener(name, schedule, { passive: true, capture: true }));
    const unsubscribeTheme = subscribeToTheme(schedule);
    schedule();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      syncRef.current = () => {};
      observer.disconnect();
      slideObserver.disconnect();
      events.forEach((name) => window.removeEventListener(name, schedule, { capture: true }));
      unsubscribeTheme();
      tap.then((handle) => handle.remove()).catch(() => {});
      clear.then((handle) => handle.remove()).catch(() => {});
      NativeTabBar.update({ visible: false, active: "", badge: 0, canClear: false, dark: false, x: 0, y: 0, width: 0, height: 0 }).catch(() => {});
    };
  }, [enabled, navRef]);

  useEffect(() => {
    stateRef.current = { active, badge, canClear, keyboardOpen };
    syncRef.current();
  }, [active, badge, canClear, keyboardOpen]);

  return enabled;
}
