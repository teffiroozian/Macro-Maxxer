"use client";
import { createPortal } from "react-dom";
import NutritionSheet from "@/components/native/order/NutritionSheet";
import { partsAsItems, type NutritionPart } from "@/lib/native/partItems";

// Full nutrition for ingredients (Tef, 2026-12-16): press and hold an ingredient for its label,
// or open a whole build's label and breakdown from its review. Drawn on the page itself, so a
// moving panel (customize swipe, review rows) can't carry the sheet with it.
export default function PartFacts({ parts, onClose }: { parts: NutritionPart[]; onClose: () => void }) {
  if (typeof document === "undefined") return null;
  // React passes a portal's events up to the row that opened it; stop them here, so a drag in the
  // sheet doesn't also swipe the panel or the row behind it.
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();
  return createPortal(
    <div onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onClick={stop}>
      <NutritionSheet items={partsAsItems(parts)} onClose={onClose} />
    </div>,
    document.body,
  );
}
