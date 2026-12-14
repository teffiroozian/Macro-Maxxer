"use client";
import type { ReactNode } from "react";
import { FormSheet } from "@/components/native/kit/Sheet";

export const linkButton = "flex h-11 cursor-pointer items-center text-[15px] font-semibold text-accent-strong active:opacity-80 focus-ring";
export const segments = "grid auto-cols-fr grid-flow-col rounded-2xl bg-slate-200/80 p-1 dark:bg-surface-card";
export const segment = (on: boolean) => `flex h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-1 text-[14.5px] focus-ring ${on ? "bg-white font-bold text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.14)] dark:bg-control dark:text-slate-50" : "font-semibold text-slate-600 dark:text-slate-300"}`;

// Form sheet from the kit (A2.2): round X, Reset (slate) + live main button.
// onClose must be stable, see SavedSheet.
export default function MenuSheet({ title, badge, action, disabled = false, onReset, onClose, children }: {
  title: string;
  badge?: number;
  action: string;
  disabled?: boolean;
  onReset: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <FormSheet title={title} badge={badge} onClose={onClose}
      secondary={{ label: "Reset", onClick: onReset }}
      primary={{ label: action, onClick: onClose, disabled }}>
      {children}
    </FormSheet>
  );
}
