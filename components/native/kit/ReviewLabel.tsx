import { ChevronDown, ChevronUp } from "lucide-react";

// The green "Review ⌃" / "Hide ⌄" on every floating island (Order bar, builders, item page
// changes). One word and one color everywhere (Tef, 2026-12-16). `text` swaps the closed word
// where the island says something else (the Order bar while editing a meal shows its count).
export default function ReviewLabel({ open, text, className = "" }: { open: boolean; text?: string; className?: string }) {
  const Icon = open ? ChevronDown : ChevronUp;
  return (
    <span className={`flex shrink-0 items-center gap-[3px] text-sm font-extrabold text-accent-strong ${className}`}>
      {open ? "Hide" : text ?? "Review"}<Icon size={16} strokeWidth={2.8} aria-hidden="true" />
    </span>
  );
}
