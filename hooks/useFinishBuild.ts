"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { slideBack } from "@/lib/native/pageTransition";

// A finished build goes back to the restaurant page (Tef, 2026-12-23). When the build was opened from
// somewhere else (search, an item), there is no restaurant page behind it, so it takes the build's place.
export function useFinishBuild(building: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const pageBehind = useRef(false);
  useEffect(() => { if (!building) pageBehind.current = true; }, [building]);
  return () => slideBack(() => {
    if (pageBehind.current && window.history.length > 1) router.back();
    else router.replace(pathname, { scroll: false });
  });
}
