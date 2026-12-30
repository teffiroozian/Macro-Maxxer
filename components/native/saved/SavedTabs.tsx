import { Bookmark, History } from "lucide-react";
import Tabs from "@/components/native/kit/Tabs";
import type { SavedTab } from "@/lib/native/savedLibrary";

const TABS = [
  { value: "meals" as const, label: "Saved", icon: Bookmark },
  { value: "history" as const, label: "Recents", icon: History },
];

export default function SavedTabs({ tab, counts, onChange }: {
  tab: SavedTab;
  // Shown while searching, so matches on the other tabs aren't missed.
  counts?: Record<SavedTab, number>;
  onChange: (tab: SavedTab) => void;
}) {
  return (
    <Tabs label="Saved" idPrefix="saved-tab" controls="saved-panel" value={tab} onChange={onChange}
      options={TABS.map((option) => ({ ...option, count: counts?.[option.value] }))} />
  );
}
