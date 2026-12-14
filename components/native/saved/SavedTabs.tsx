import Tabs from "@/components/native/kit/Tabs";
import type { SavedTab } from "@/lib/native/savedLibrary";

const TABS: { value: SavedTab; label: string }[] = [
  { value: "meals", label: "Meals" },
  { value: "items", label: "Items" },
  { value: "history", label: "History" },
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
