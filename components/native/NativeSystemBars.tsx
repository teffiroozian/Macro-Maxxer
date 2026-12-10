"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import { StatusBar, Style } from "@capacitor/status-bar";
import { getTheme, subscribeToTheme } from "@/lib/theme";
import { installPressState } from "@/lib/native/pressState";

// Keeps the iOS status bar text readable on the app's own theme (not the
// phone's), and hides the keyboard's Previous/Next/Done bar like native apps.
export default function NativeSystemBars() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const syncStatusBar = () => {
      StatusBar.setStyle({ style: getTheme() === "dark" ? Style.Dark : Style.Light }).catch(() => {});
    };
    syncStatusBar();
    Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => {});
    const unsubscribe = subscribeToTheme(syncStatusBar);
    const removePressState = installPressState();
    return () => { unsubscribe(); removePressState(); };
  }, []);
  return null;
}
