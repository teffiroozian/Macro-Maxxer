import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import { withRestaurantImages } from "@/lib/restaurantImages";
import published from "./published.json";
import preview from "../../tests/fixtures/first-launch/unverified-cava-preview.json";
import type { ImportedCatalog } from "./types";
import staged from "../../tests/fixtures/first-launch/staged-preview.json";
import restaurantLogos from "../../data/restaurant-logos.json";

// The fixture is never reachable in a production build. Its distinct identity,
// visible warnings and separate localhost origin keep it out of real meals.
export const isImportAcceptancePreview = process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW === "1";
// A device test build (npm run ios:install:staged) may also bundle staged
// restaurants. It only applies to the Capacitor app installed on a test
// phone, never to the website.
const isStagedImportPreview = !isImportAcceptancePreview && (
  (IS_CAPACITOR_BUILD && process.env.NODE_ENV !== "production") ||
  (process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW === "staged" &&
    (process.env.NODE_ENV !== "production" || IS_CAPACITOR_BUILD))
);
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
  const source = (isStagedImportPreview ? staged : isImportAcceptancePreview ? preview : published) as ImportedCatalog;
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
