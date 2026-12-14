"use client";
import type { ReactNode } from "react";
import { FormSheet } from "@/components/native/kit/Sheet";

export const linkButton = "flex h-11 cursor-pointer items-center text-[15px] font-semibold text-accent-strong active:opacity-80 focus-ring";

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
