import type { RestaurantBuilderConfig, RestaurantExperience } from "@/types/builder";
import type { IngredientItem, MenuItem, RestaurantAddonGroups, RestaurantCustomizationRules } from "@/types/menu";

export type MenuSizeSelectorCapability = { enabled: boolean; defaultValue: string; allowedValues?: string[] };

// restaurant overall info
export type RestaurantIndexEntry = {
  id: string;
  name: string;
  logo: string;
  cover: string;
  // Flat cover color for the iOS restaurant page (#RRGGBB), set by the import
  // pipeline from the restaurant's brand section. Falls back to lib/native/brandColors.ts.
  coverColor?: string;
  menuFile: string;
  menuSizeSelector?: MenuSizeSelectorCapability;
  // Computed from normalized browse items, never raw records or ranking rows.
  menuItemCount?: number;
  isMacroFriendly: boolean;
  isComingSoon?: boolean;
  // Short, functional supporting copy shown in the restaurant page header —
  // not marketing copy, just what the page is and why the data is useful.
  description?: string;
  // Official nutrition page URL, shown as a linked credit in the restaurant
  // page header so the numbers feel verifiable. Optional and added per
  // restaurant as real URLs are confirmed.
  nutritionSourceUrl?: string;
  // Short source note shown near the bottom of restaurant pages. This text
  // should only describe a source as official when the active data pipeline
  // actually uses first-party restaurant information.
  nutritionSourceAttribution?: string;
  // ISO 8601 string for when the nutrition data was last updated — either a
  // bare date ("2026-07-18") or, once a future nutrition import system can
  // capture it, a full timestamp ("2026-07-18T14:32:00Z"). The ISO format
  // allows a real timestamp to replace a bare date later without a field/type
  // change — display logic should still only show a time when one is actually
  // present in the value.
  lastUpdated?: string;
};

// entire menu file for a restaurant
export type RestaurantData = RestaurantIndexEntry & {
  hasBuildYourOwn: boolean;
  experience?: RestaurantExperience;
  items: MenuItem[];
  ingredients: IngredientItem[];
  addonGroups: RestaurantAddonGroups;
  customizationRules?: RestaurantCustomizationRules;
  builderConfig?: RestaurantBuilderConfig;
};
