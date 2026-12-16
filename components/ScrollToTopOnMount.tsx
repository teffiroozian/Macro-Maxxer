"use client";

import { useLayoutEffect } from "react";

export default function ScrollToTopOnMount() {
  useLayoutEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    const scrollToTop = () => {
      // A tab coming back to where it was left (NativeBottomNav) keeps its place.
      if (document.documentElement.classList.contains("native-restoring")) return;
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    };

    scrollToTop();
    requestAnimationFrame(scrollToTop);
    const timeoutId = window.setTimeout(scrollToTop, 0);

    return () => {
      window.clearTimeout(timeoutId);
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  return null;
}
