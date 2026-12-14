"use client";
import { FormSheet } from "@/components/native/kit/Sheet";
import { soft } from "./savedStyles";

export default function SavedDeleteSheet({ name, onDelete, onClose }: { name: string; onDelete: () => void; onClose: () => void }) {
  return (
    <FormSheet title={`Delete “${name}”?`} onClose={onClose}
      secondary={{ label: "Keep meal", onClick: onClose, focus: true }}
      primary={{ label: "Delete meal", onClick: onDelete, destructive: true }}>
      <p className={`text-base leading-[22px] ${soft}`}>This removes the saved meal. Past orders stay in History.</p>
    </FormSheet>
  );
}
