import { hasListedCalories } from "@/lib/nutrition";
// DATA LOADER FILE

import { getCanonicalMenuItemCount } from "@/lib/restaurantMenuCount";
import restaurants from "@/data/restaurants/index.json";
import type { MenuItem, RestaurantMenu } from "@/types/menu";
import type { RestaurantData, RestaurantIndexEntry } from "@/types/restaurant";
import { getImportedRestaurantEntries, loadImportedMenu } from "@/lib/restaurantImports/catalog";
import { withRestaurantExperience } from "@/lib/restaurantExperience";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import { withRestaurantImages } from "@/lib/restaurantImages";

// gives restaurant data the RestaurantIndexEntry shape
const restaurantIndex = restaurants as RestaurantIndexEntry[];

// Keep every runtime import explicit. A template import rooted at
// data/restaurants causes Next/Turbopack to scan raw collector inputs and
// review artifacts (CSV, PDF, Markdown, etc.) as potential application
// modules. Only production menu JSON and generated runtime adapters belong
// in this graph.
const runtimeMenuLoaders: Record<string, () => Promise<RestaurantMenu>> = {
  chickfila: async () => {
    const { CHICKFILA_GENERATED_RUNTIME_MENU } =
      await import("@/lib/restaurantBuilders/chickfila/generatedRuntimeAdapter");
    return IS_CAPACITOR_BUILD
      ? withRestaurantImages(CHICKFILA_GENERATED_RUNTIME_MENU, "chickfila")
      : CHICKFILA_GENERATED_RUNTIME_MENU;
  },
  chipotle: async () => {
    const { CHIPOTLE_GENERATED_RUNTIME_MENU } =
      await import("@/lib/restaurantBuilders/chipotle/generatedRuntimeAdapter");
    return IS_CAPACITOR_BUILD
      ? withRestaurantImages(CHIPOTLE_GENERATED_RUNTIME_MENU, "chipotle")
      : CHIPOTLE_GENERATED_RUNTIME_MENU;
  },
  mcdonalds: async () => {
    const { MCDONALDS_GENERATED_RUNTIME_MENU } =
      await import("@/lib/restaurantBuilders/mcdonalds/generatedRuntimeAdapter");
    return IS_CAPACITOR_BUILD
      ? withRestaurantImages(MCDONALDS_GENERATED_RUNTIME_MENU, "mcdonalds")
      : MCDONALDS_GENERATED_RUNTIME_MENU;
  },
  panda: async () => (await import("@/data/restaurants/panda.json")).default as RestaurantMenu,
  starbucks: async () => {
    const { STARBUCKS_GENERATED_RUNTIME_MENU } =
      await import("@/lib/restaurantBuilders/starbucks/generatedRuntimeAdapter");
    return IS_CAPACITOR_BUILD
      ? withRestaurantImages(STARBUCKS_GENERATED_RUNTIME_MENU, "starbucks")
      : STARBUCKS_GENERATED_RUNTIME_MENU;
  },
};

// gives other files access to the restaurant list
// Imported restaurants (CAVA, In-N-Out, future pipeline imports) come from
// lib/restaurantImports/catalog. Outside development only the published
// catalog is used; staged previews never reach a production build.
// Existing restaurants keep their own loaders and are never replaced.
export function getAllRestaurants(): RestaurantIndexEntry[] {
  const imported = getImportedRestaurantEntries();
  const live = (id: string) => restaurantIndex.some(entry => entry.id === id && !entry.isComingSoon);
  // A built-in restaurant that has moved onto the import engine (Starbucks)
  // takes its published entry (date, attribution) over the built-in one.
  const importedById = new Map(imported.map(entry => [entry.id, entry]));
  return [
    ...restaurantIndex
      .filter(entry => !entry.isComingSoon || !importedById.has(entry.id))
      .map(entry => (!entry.isComingSoon && importedById.has(entry.id) ? { ...entry, ...importedById.get(entry.id) } : entry)),
    ...imported.filter(entry => !live(entry.id)),
  ];
}

// turns a string into a URL-safe slug
function toSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// takes a menu item and turns it into a URL-safe slug
export function toItemSlug(item: Pick<MenuItem, "id" | "name">) {
  return toSlug(item.id ?? item.name);
}

// takes the restaurant id from the URL and loads its full menu data
export async function getRestaurantData(id: string): Promise<RestaurantData | null> {
  // searches in index json file for restaurant
  const restaurant = getAllRestaurants().find((entry) => entry.id === id);
  if (!restaurant) return null;

  // dynamically loads the menu content for the selected restaurant.
  // data/restaurants/index.json owns restaurant identity/metadata; individual menu JSON files own menu content only.
  // The loader merges both sources into the full RestaurantData object consumed by the app.
  //
  // Chick-fil-A, Chipotle, McDonald's, and Starbucks are promoted from their generated datasets.
  // Chipotle passes through its runtime/presentation adapter so generated
  // provenance and canonical ids remain intact while the existing UI gets
  // its curated browse/navigation shape. The old hand-authored JSON remains
  // in the repository as a temporary reference, but is no longer loaded.
  // Chick-fil-A's menu content comes
  // from the generated dataset (data/restaurants/chick-fil-a/generated/restaurant.json)
  // rather than the old hand-authored data/restaurants/chickfila.json. The
  // old file is kept in place as a fallback/reference until runtime QA on
  // the generated data is complete — remove this branch once it's promoted
  // and chickfila.json is retired.
  // A published import wins over a built-in loader, so a restaurant can move
  // onto the import engine (Starbucks) without the old adapter being deleted
  // first; the built-in loader is the fallback until it is published.
  const importedMenu = await loadImportedMenu(id);
  const loadMenu = importedMenu ? undefined : runtimeMenuLoaders[restaurant.id] as (() => Promise<RestaurantMenu>) | undefined;
  if (!loadMenu && !importedMenu) return null;
  const menu = importedMenu
    ? withRestaurantExperience(importedMenu)
    : await loadMenu!();

  // pulling important pieces out of the menu
  // Items without listed calories are hidden entirely: calories are required to show an item.
  // Meal containers (sourceOnly + comboConfig) have no calories of their own but must stay in
  // the list: they're how an entrée finds its official sides and drinks (resolveLinkedComboConfig).
  const items = (menu.items ?? []).filter((item) => item.addonEligible || (item.sourceOnly && item.comboConfig) || hasListedCalories(item.nutrition) || (item.variants ?? []).some((variant) => hasListedCalories(variant.nutrition))).map((item) => ({ ...item, category: item.category ?? item.categories?.[0], variants: item.variants?.map((variant) => ({ ...variant, category: variant.category ?? variant.categories?.[0] ?? item.category ?? item.categories?.[0] })) }));
  const ingredients = menu.ingredients ?? [];
  const addonGroups = menu.addonGroups ?? {};
  const hasBuildYourOwn = menu.hasBuildYourOwn ?? false;

  // return one clean restaurant object that merges index.json + [restaurant].json
  return {
    // restaurant index file data
    id: restaurant.id,
    name: restaurant.name,
    logo: restaurant.logo,
    cover: restaurant.cover,
    coverColor: restaurant.coverColor,
    menuFile: restaurant.menuFile,
    menuSizeSelector: restaurant.menuSizeSelector,
    isMacroFriendly: restaurant.isMacroFriendly,
    isComingSoon: restaurant.isComingSoon,
    description: restaurant.description,
    nutritionSourceUrl: restaurant.nutritionSourceUrl,
    nutritionSourceAttribution: restaurant.nutritionSourceAttribution,
    lastUpdated: restaurant.lastUpdated,
    // menu file data
    hasBuildYourOwn,
    experience: menu.experience,
    items,
    menuItemCount: getCanonicalMenuItemCount(items),
    ingredients,
    addonGroups,
    customizationRules: menu.customizationRules,
    builderConfig: menu.builderConfig,
  };
}

// finds a menu item based on the URL slug from the list
export function getItemBySlug(items: MenuItem[], slug: string) {
  return items.find((item) => toItemSlug(item) === slug &&
    (!item.importClassification?.availability.endsAt || Date.parse(item.importClassification.availability.endsAt) > Date.now()));
}

// Lightweight shared metadata for selectors and restaurant search. Menu
// contents stay server-side; only canonical counts accompany index identity.
export async function getAllRestaurantsWithMenuCounts(): Promise<RestaurantIndexEntry[]> {
  return Promise.all(getAllRestaurants().map(async (entry) => {
    if (entry.isComingSoon) return entry;
    const restaurant = await getRestaurantData(entry.id);
    return { ...entry, menuItemCount: restaurant?.menuItemCount ?? 0 };
  }));
}
