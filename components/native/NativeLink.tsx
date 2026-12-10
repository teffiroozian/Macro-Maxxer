"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";
import { slideForward } from "@/lib/native/pageTransition";

// Tab roots switch in place, as tab bars do on iOS. Everything else pushes.
const TAB_ROOTS = new Set(["/", "/search", "/restaurants", "/saved", "/profile", "/cart"]);

/** next/link that slides the next screen in from the right, like a navigation push. */
export default function NativeLink({ onClick, ...props }: ComponentProps<typeof Link>) {
  const router = useRouter();
  const href = typeof props.href === "string" ? props.href : null;
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || !href || props.target) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    if (TAB_ROOTS.has(href.split(/[?#]/)[0])) return;
    event.preventDefault();
    slideForward(() => router.push(href, { scroll: props.scroll ?? true }));
  };
  return <Link {...props} onClick={handleClick} />;
}
