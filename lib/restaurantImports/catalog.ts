import { withRestaurantImages } from "@/lib/restaurantImages";
import { dropAddOnVersions } from "./addOnVersions";
import { addBundleBuilders } from "./bundleBuilders";
import { addDerivedBuilders } from "./derivedBuilders";
import { trimMenu } from "./menuTrim";
import { moveGroupSizeToShareable } from "./shareableSection";
import { addComboExtras } from "./comboAddOns";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import type { RestaurantMenu } from "@/types/menu";
import type { ImportedCatalogModule } from "./types";
// next.config.ts points this at a split copy of the one catalog this build
// uses (published, staged preview or acceptance fixture): a small restaurant
// list plus one menu per restaurant. The website loads menus on demand; the
// iPhone app and the tests have every menu up front (eagerMenus).
import * as importCatalog from "import-catalog";
import restaurantLogos from "../../data/restaurant-logos.json";

const catalog = importCatalog as ImportedCatalogModule;

// The fixture is never reachable in a production build. Its distinct identity,
// visible warnings and separate localhost origin keep it out of real meals.
export const isImportAcceptancePreview = process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW === "1";

// Brand marks are recorded separately from product imagery (see
// data/restaurant-logos.json). An import that still carries the app
// placeholder picks up its restaurant's recorded mark.
const logos: Record<string, {path: string}> = restaurantLogos.logos;
const PLACEHOLDER_LOGO = "/logo.svg";
// Staged imports carry a " — Staged Preview" name suffix; the app shows the
// plain restaurant name.
function displayEntry(entry: RestaurantIndexEntry): RestaurantIndexEntry {
  const logo = logos[entry.id]?.path;
  const withLogo = logo && (!entry.logo || entry.logo === PLACEHOLDER_LOGO) ? { ...entry, logo } : entry;
  const name = withLogo.name.replace(/\s*[—-]\s*Staged Preview$/i, "");
  return name === withLogo.name ? withLogo : { ...withLogo, name };
}

const entries = catalog.restaurants.map(({ entry }) => displayEntry(entry));
const categoryOrders = new Map(catalog.restaurants.map(({ entry, categoryOrder }) => [entry.id, categoryOrder]));

export function getImportedRestaurantEntries(): RestaurantIndexEntry[] {
  return entries;
}
export function isImportedRestaurant(id: string) {
  return categoryOrders.has(id);
}
export function getImportedCategoryOrder(id: string): string[] | undefined {
  return categoryOrders.get(id);
}

// Menus, with approved images applied, once loaded.
const menus = new Map<string, RestaurantMenu>();
const pending = new Map<string, Promise<RestaurantMenu | undefined>>();
const listeners = new Set<() => void>();
const ready = (id: string, menu: RestaurantMenu) => {
  const shown = moveGroupSizeToShareable(trimMenu(id, addComboExtras(id, addBundleBuilders(id, addDerivedBuilders(id, withRestaurantImages(dropAddOnVersions(menu), id))))));
  menus.set(id, shown);
  return shown;
};
for (const [id, menu] of Object.entries(catalog.eagerMenus)) ready(id, menu);

// The menu if it is already loaded (always, in the app and the tests).
export function getLoadedImportedMenu(id: string): RestaurantMenu | undefined {
  return menus.get(id);
}

export function loadImportedMenu(id: string): Promise<RestaurantMenu | undefined> {
  const loaded = menus.get(id);
  if (loaded) return Promise.resolve(loaded);
  const load = catalog.menuLoaders[id];
  if (!load) return Promise.resolve(undefined);
  if (!pending.has(id)) {
    pending.set(id, load().then((menu) => {
      const shown = ready(id, menu);
      listeners.forEach((listener) => listener());
      return shown;
    }, (error) => {
      pending.delete(id);
      throw error;
    }));
  }
  return pending.get(id)!;
}

// Loads every listed imported menu that isn't loaded yet. Resolves true when
// at least one new menu arrived.
export async function loadImportedMenus(ids: Iterable<string>): Promise<boolean> {
  const missing = [...new Set(ids)].filter((id) => isImportedRestaurant(id) && !menus.has(id));
  if (!missing.length) return false;
  await Promise.all(missing.map((id) => loadImportedMenu(id).catch(() => undefined)));
  return true;
}

export function onImportedMenuLoaded(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Entry and menu together, when the menu is loaded (always in the tests).
export function getImportedRestaurant(id: string): { entry: RestaurantIndexEntry; menu: RestaurantMenu } | undefined {
  const entry = entries.find((candidate) => candidate.id === id);
  const menu = menus.get(id);
  return entry && menu ? { entry, menu } : undefined;
}
