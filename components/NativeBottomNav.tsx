"use client";

import { Bookmark, CircleUserRound, Home, Store, Trash2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
// Registers the edge swipe-back handler on every screen.
import "@/lib/native/pageTransition";
import { restoreScroll } from "@/lib/native/scrollMemory";
import { useBuildInProgressGuard } from "@/components/BuildInProgressGuardContext";
import { useCart } from "@/stores/cartStore";
import { hapticSelection } from "@/lib/native/haptics";
import { requestSavedTab } from "@/lib/native/savedTabRequest";
import { requestSearchReset } from "@/lib/native/searchReset";
import OrderBagIcon from "@/components/icons/OrderBagIcon";
import { ActionSheet } from "@/components/native/kit/Sheet";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import { useLongPress } from "@/hooks/useLongPress";
import { useMealEditActions } from "@/hooks/useMealEditActions";
import { restoreOrder } from "@/lib/native/orderWorkspace";
import { useNativeSearchKeyboard } from "@/hooks/useNativeSearchKeyboard";
import { useNativeGlassTabBar } from "@/hooks/useNativeGlassTabBar";
import { getActiveNativeDestination, getOrderCountLabel, type NativeDestination } from "@/lib/native/navigation";

const NATIVE_HREFS: Record<NativeDestination, string> = {
  home: "/",
  search: "/search",
  saved: "/saved",
  profile: "/profile",
  order: "/cart",
};

// The last tab root visited: a restaurant page opened from it stays under that tab.
let openedFrom: NativeDestination | null = null;
// Where each tab was left (page and scroll), like an iOS tab bar: coming back
// to a tab returns there, and tapping the tab you are on goes to its top page.
const leftAt: Partial<Record<NativeDestination, { url: string; y: number }>> = {};

function NativeTab({ label, active, onClick, children }: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={`native-floating-tab group flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-[26px] px-0.5 transition-colors duration-200 ease-out focus-ring ${
        active ? "text-accent-strong dark:text-accent" : "text-slate-700 dark:text-slate-300"
      }`}
    >
      {/* Only the icon is highlighted, so a long label never changes the tab's shape. */}
      <span className={`flex h-[30px] w-[52px] items-center justify-center rounded-full transition-colors duration-200 ease-out ${
        active ? "bg-accent text-white dark:text-white" : "group-active:bg-slate-900/[.06] dark:group-active:bg-surface-hover"
      }`}>
        {children}
      </span>
      <span className={`max-w-full truncate text-[10px] leading-none ${active ? "font-bold" : "font-semibold"}`}>{label}</span>
    </button>
  );
}

export default function NativeBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { items, clearCart, changeItems } = useCart();
  const { guardNavigation } = useBuildInProgressGuard();
  const cartCount = useMemo(() => items.reduce((total, item) => total + item.quantity, 0), [items]);
  const root = getActiveNativeDestination(pathname);
  if (root && !pathname.startsWith("/restaurant/")) openedFrom = root;
  const destination = getActiveNativeDestination(pathname, openedFrom);
  const keyboardOpen = useNativeSearchKeyboard(destination === "search" || pathname === "/restaurants" || pathname === "/saved" || pathname.startsWith("/restaurant/"));

  const navigate = (href: string, tab: NativeDestination) => {
    hapticSelection();
    if (pathname === href) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (href === "/search") window.dispatchEvent(new Event("native-nav-reselect"));
      if (href === "/saved") window.dispatchEvent(new Event("native-nav-reselect-saved"));
      return;
    }
    const here = `${window.location.pathname}${window.location.search}`;
    if (destination) leftAt[destination] = { url: here, y: window.scrollY };
    // Tapping the tab you're already in (from a page inside it) goes to its top page.
    const back = tab !== destination ? leftAt[tab] : undefined;
    if (tab === destination) delete leftAt[tab];
    if (tab === destination && tab === "saved") requestSavedTab("meals");
    if (tab === destination && tab === "search") requestSearchReset();
    if (back && back.url !== href) {
      guardNavigation(() => { openedFrom = tab; router.replace(back.url, { scroll: false }); restoreScroll(back.url, back.y); });
      return;
    }
    guardNavigation(() => router.replace(href));
  };

  // iOS 26+: a real Liquid Glass bar is drawn natively over this one. This
  // bar stays in place, invisible, so the native one can copy its position.
  const navRef = useRef<HTMLElement>(null);
  // Hold the bag to clear the order, with Undo instead of a question first (Tef, 2026-12-23).
  // Not while a saved meal is being edited: its items stand in for the order then.
  const { edit } = useMealEditActions();
  const canClear = cartCount > 0 && !edit;
  const [clearing, setClearing] = useState(false);
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const closeClearing = useCallback(() => setClearing(false), []);
  const closeNotice = useCallback(() => setNotice(null), []);
  const clearOrder = () => {
    setClearing(false);
    if (!canClear) return;
    const previous = items;
    clearCart();
    setNotice({ id: Date.now(), text: "Order cleared", undo: () => changeItems((current) => restoreOrder(current, previous)) });
  };
  const holdBag = useLongPress(canClear ? () => setClearing(true) : undefined);
  const nativeGlass = useNativeGlassTabBar({
    navRef,
    active: destination,
    badge: cartCount,
    canClear,
    keyboardOpen,
    onClear: clearOrder,
    onTap: (id) => navigate(NATIVE_HREFS[id], id),
  });

  return (
    <>
    <nav
      ref={navRef}
      aria-label="Primary navigation"
      aria-hidden={keyboardOpen || nativeGlass ? true : undefined}
      inert={keyboardOpen}
      className={`native-bottom-nav ${nativeGlass ? "native-glass-host" : ""} fixed z-[var(--z-nav)] flex h-[62px] gap-2.5 transition-opacity duration-150 ${keyboardOpen ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <div className="glass-surface grid min-w-0 flex-1 grid-cols-4 gap-0.5 rounded-[31px] p-[5px]">
        <NativeTab label="Home" active={destination === "home"} onClick={() => navigate("/", "home")}>
          <Home size={21} strokeWidth={2} aria-hidden="true" />
        </NativeTab>
        <NativeTab label="Menus" active={destination === "search"} onClick={() => navigate("/search", "search")}>
          <Store size={21} strokeWidth={2} aria-hidden="true" />
        </NativeTab>
        <NativeTab label="Saved" active={destination === "saved"} onClick={() => navigate("/saved", "saved")}>
          <Bookmark size={21} strokeWidth={2} aria-hidden="true" />
        </NativeTab>
        <NativeTab label="Profile" active={destination === "profile"} onClick={() => navigate("/profile", "profile")}>
          <CircleUserRound size={21} strokeWidth={2} aria-hidden="true" />
        </NativeTab>
      </div>
      <button
        type="button"
        aria-label={getOrderCountLabel(cartCount)}
        aria-current={destination === "order" ? "page" : undefined}
        onClick={() => navigate("/cart", "order")}
        {...holdBag}
        className={`glass-surface native-order-tab flex size-[62px] flex-none cursor-pointer items-center justify-center rounded-full transition-colors duration-200 ease-out focus-ring ${
          destination === "order" ? "native-order-active text-white dark:text-slate-950" : "text-slate-700 dark:text-slate-300 active:bg-slate-900/[.06] dark:active:bg-surface-hover"
        }`}
      >
        <OrderBagIcon count={cartCount} />
      </button>
    </nav>
    {/* iOS 26 shows its own menu above the bag; the web bar asks with a sheet. */}
    {clearing ? <ActionSheet title="Your order" onClose={closeClearing} actions={[{ label: "Clear order", icon: Trash2, destructive: true, onSelect: clearOrder }]} /> : null}
    <div aria-live="polite">{notice ? <SavedToast key={notice.id} notice={notice} onClose={closeNotice} /> : null}</div>
    </>
  );
}
