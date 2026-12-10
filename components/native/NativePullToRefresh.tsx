"use client";

import { useEffect, useState, type ReactNode } from "react";
import { NativeTabBar, nativeTabBarAvailable } from "@/hooks/useNativeGlassTabBar";

/**
 * Pull-to-refresh for the tab pages. The pull, the macro ring and the hold
 * are drawn by UIKit on the web view's own scroll view, so they track the
 * finger frame for frame. When a refresh lands, the page remounts and reads
 * what's saved on the device again.
 */
export default function NativePullToRefresh({ children }: { children: ReactNode }) {
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    if (!nativeTabBarAvailable()) return;
    let removed = false;
    let remove: (() => void) | null = null;
    NativeTabBar.setRefresh({ enabled: true }).catch(() => {});
    NativeTabBar.addListener("refresh", () => setGeneration((value) => value + 1))
      .then((handle) => {
        if (removed) handle.remove();
        else remove = () => { handle.remove(); };
      })
      .catch(() => {});
    return () => {
      removed = true;
      remove?.();
      NativeTabBar.setRefresh({ enabled: false }).catch(() => {});
    };
  }, []);

  return <div key={generation} className="contents">{children}</div>;
}
