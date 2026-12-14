"use client";
import { Bookmark, Download, Trash2 } from "lucide-react";
import { ActionSheet } from "@/components/native/kit/Sheet";

export default function OrderMenu({ onExport, onAddMeal, onClear, onClose }: { onExport: () => void; onAddMeal: () => void; onClear: () => void; onClose: () => void }) {
  return (
    <ActionSheet title="Your Order" onClose={onClose} actions={[
      { label: "Export", icon: Download, onSelect: onExport },
      { label: "Add a saved meal", icon: Bookmark, onSelect: onAddMeal },
      { label: "Clear order", icon: Trash2, destructive: true, onSelect: onClear },
    ]} />
  );
}
