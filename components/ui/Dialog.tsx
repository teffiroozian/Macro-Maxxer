"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useSheetDragToClose } from "@/hooks/useSheetDragToClose";

type DialogProps = {
  onClose: () => void;
  titleId: string;
  descriptionId?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  // Widens the panel past the confirm-dialog default (420px) for dialogs
  // that need more room (e.g. a longer options list) without giving up the
  // shared overlay/panel chrome and open/close behavior.
  panelClassName?: string;
  presentation?: "responsive" | "bottom-sheet";
};

// Canonical small/centered dialog shell (Design System PDF "Dialog"):
// fixed overlay-scrim backdrop, bottom sheet on mobile / centered on sm+,
// a rounded white panel, and the shared open/close a11y behavior from
// useDialogA11y. This is the exact structure previously duplicated across
// CartClearConfirmationDialog, CrossRestaurantCartDialog, and
// InProgressBuildDialog — use this instead of re-authoring that scaffold.
// For a full-height/custom-layout sheet (e.g. ExportOrderDialog) or a
// slide-in drawer (e.g. MobileNavDrawer, CartPreviewDrawer), keep the
// bespoke markup but still use useDialogA11y directly for the behavior.
export default function Dialog({
  onClose,
  titleId,
  descriptionId,
  initialFocusRef,
  children,
  panelClassName = "",
  presentation = "responsive",
}: DialogProps) {
  useDialogA11y({ isOpen: true, onClose, initialFocusRef });
  // Bottom sheets close with a pull down, like iOS sheets.
  const panelRef = useRef<HTMLDivElement>(null);
  useSheetDragToClose(panelRef, onClose, presentation === "bottom-sheet");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className={presentation === "bottom-sheet"
        ? "fixed inset-0 z-[var(--z-dialog)] flex h-[var(--app-viewport-height)] items-end justify-center bg-overlay-scrim pt-[max(0.75rem,var(--safe-area-top))]"
        : "fixed inset-0 z-[var(--z-dialog)] flex h-[var(--app-viewport-height)] items-end justify-center bg-overlay-scrim px-3 pb-[max(0.75rem,var(--safe-area-bottom))] pt-[max(0.75rem,var(--safe-area-top))] sm:items-center sm:p-4"}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className={`${presentation === "bottom-sheet"
          ? "relative w-full rounded-t-[24px] bg-white px-5 pb-[max(1.25rem,var(--safe-area-bottom))] pt-5 shadow-elev-modal"
          : "relative w-full max-w-[420px] rounded-[24px] bg-white p-5 shadow-elev-modal"} ${panelClassName}`.trim()}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
