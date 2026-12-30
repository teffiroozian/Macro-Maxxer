"use client";
import { useSyncExternalStore } from "react";

// Which restaurant page sections are folded, remembered on the phone. One choice per section for every
// restaurant: someone who never uses Featured picks folds it once (Tef, 2026-12-23).
const KEY = "native-closed-sections";
const listeners = new Set<() => void>();
let closed: Set<string> | null = null;

function read() {
  if (closed) return closed;
  try { closed = new Set<string>(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { closed = new Set(); }
  return closed;
}

export function useSectionOpen(section: string): [boolean, () => void] {
  const open = useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => !read().has(section),
    () => true,
  );
  const toggle = () => {
    const next = new Set(read());
    if (!next.delete(section)) next.add(section);
    closed = next;
    try { localStorage.setItem(KEY, JSON.stringify([...next])); } catch { /* storage unavailable */ }
    listeners.forEach((listener) => listener());
  };
  return [open, toggle];
}
