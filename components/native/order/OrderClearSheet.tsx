"use client";
import { FormSheet } from "@/components/native/kit/Sheet";
import { soft } from "@/components/native/saved/savedStyles";
import { countLabel } from "@/lib/native/savedLibrary";

export default function OrderClearSheet({ count, onClear, onClose }: { count: number; onClear: () => void; onClose: () => void }) {
  return (
    <FormSheet title="Clear your order?" onClose={onClose}
      secondary={{ label: "Keep order", onClick: onClose, focus: true }}
      primary={{ label: "Clear order", onClick: onClear, destructive: true }}>
      <p className={`text-base leading-[22px] ${soft}`}>This removes {countLabel(count)} without adding {count === 1 ? "it" : "them"} to Recents.</p>
    </FormSheet>
  );
}
