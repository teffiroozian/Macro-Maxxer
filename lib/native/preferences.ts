import { useSyncExternalStore } from "react";
import { SORT_OPTION_VALUES, type SortOption } from "@/lib/menuSections/sortOptions";

// App preferences set on the Profile page, kept on the device.
export type Preferences = { defaultSort: SortOption; showProteinScore: boolean };

const KEY = "macro-maxxer:preferences";
const EVENT = "macro-maxxer:preferences";

export const DEFAULT_PREFERENCES: Preferences = { defaultSort: SORT_OPTION_VALUES.HIGHEST_PROTEIN, showProteinScore: true };

// The sorts a menu can open with, in the order the Profile page lists them.
export const DEFAULT_SORT_CHOICES: { value: SortOption; label: string }[] = [
  { value: SORT_OPTION_VALUES.HIGHEST_PROTEIN, label: "Highest protein" },
  { value: SORT_OPTION_VALUES.HIGHEST_PROTEIN_SCORE, label: "Protein Score" },
  { value: SORT_OPTION_VALUES.LOWEST_CALORIES, label: "Lowest calories" },
  { value: SORT_OPTION_VALUES.LOWEST_CARBS, label: "Lowest carbs" },
  { value: SORT_OPTION_VALUES.LOWEST_FAT, label: "Lowest fat" },
  { value: SORT_OPTION_VALUES.HIGHEST_FIBER, label: "Highest fiber" },
  { value: SORT_OPTION_VALUES.DEFAULT_ORDER, label: "Menu order" },
];

let cache: Preferences | null = null;

function parse(raw: string | null): Preferences {
  try {
    const data = raw ? JSON.parse(raw) : {};
    const sort = DEFAULT_SORT_CHOICES.some((c) => c.value === data?.defaultSort) ? data.defaultSort : DEFAULT_PREFERENCES.defaultSort;
    return { defaultSort: sort, showProteinScore: typeof data?.showProteinScore === "boolean" ? data.showProteinScore : true };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

// Server renders and tests always see the defaults.
export function readPreferences(): Preferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  if (!cache) {
    let raw: string | null = null;
    try { raw = localStorage.getItem(KEY); } catch {}
    cache = parse(raw);
  }
  return cache;
}

export function setPreferences(patch: Partial<Preferences>) {
  cache = { ...readPreferences(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) { cache = null; onChange(); } };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(EVENT, onChange); window.removeEventListener("storage", onStorage); };
}

export function usePreferences() {
  return useSyncExternalStore(subscribe, readPreferences, () => DEFAULT_PREFERENCES);
}
