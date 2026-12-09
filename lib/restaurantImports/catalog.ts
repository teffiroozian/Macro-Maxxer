import { withRestaurantImages } from "@/lib/restaurantImages";
import type { ImportedCatalog } from "./types";
// next.config.ts points this at the one catalog this build uses (published,
// staged preview or acceptance fixture), so only that file is bundled.
import importCatalog from "import-catalog";
import restaurantLogos from "../../data/restaurant-logos.json";

// The fixture is never reachable in a production build. Its distinct identity,
// visible warnings and separate localhost origin keep it out of real meals.
export const isImportAcceptancePreview = process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW === "1";

// Brand marks are recorded separately from product imagery (see
// data/restaurant-logos.json). An import that still carries the app
// placeholder picks up its restaurant's recorded mark.
const logos: Record<string, {path: string}> = restaurantLogos.logos;
const PLACEHOLDER_LOGO = "/logo.svg";
const withLogo = (restaurants: ImportedCatalog["restaurants"]) => restaurants.map(restaurant => {
  const logo = logos[restaurant.entry.id]?.path;
  return logo && (!restaurant.entry.logo || restaurant.entry.logo === PLACEHOLDER_LOGO)
    ? {...restaurant, entry: {...restaurant.entry, logo}} : restaurant;
});
// Staged imports carry a " — Staged Preview" name suffix; the app shows the
// plain restaurant name.
const plainName = (restaurants: ImportedCatalog["restaurants"]) => restaurants.map(restaurant => {
  const name = restaurant.entry.name.replace(/\s*[—-]\s*Staged Preview$/i, "");
  return name === restaurant.entry.name ? restaurant : {...restaurant, entry: {...restaurant.entry, name}};
});
const catalogs = new Map<unknown, ImportedCatalog["restaurants"]>();
export function getImportedRestaurants(): ImportedCatalog["restaurants"] {
  const source = importCatalog;
  if (!catalogs.has(source)) {
    catalogs.set(source, plainName(withLogo(source.restaurants)).map(restaurant => {
      const menu = withRestaurantImages(restaurant.menu, restaurant.entry.id);
      return menu === restaurant.menu ? restaurant : { ...restaurant, menu };
    }));
  }
  return catalogs.get(source)!;
}
export function getImportedRestaurant(id: string) {
  return getImportedRestaurants().find(({ entry }) => entry.id === id);
}
