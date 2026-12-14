import Tabs from "@/components/native/kit/Tabs";
import type { NativeSearchScope } from "@/lib/native/searchResults";

const OPTIONS: { value: NativeSearchScope; label: string }[] = [
  { value: "all", label: "All" },
  { value: "restaurants", label: "Restaurants" },
  { value: "menu-items", label: "Items" },
];

// Counts sit beside the labels once results are in, so the two kinds read apart.
export default function NativeSearchScopeTabs({ scope, counts, onChange }: {
  scope: NativeSearchScope;
  counts?: Partial<Record<NativeSearchScope, number>>;
  onChange: (scope: NativeSearchScope) => void;
}) {
  return (
    <Tabs label="Search scope" idPrefix="native-scope" controls="native-search-results" value={scope} onChange={onChange}
      options={OPTIONS.map((option) => ({ ...option, count: counts?.[option.value] }))} />
  );
}
