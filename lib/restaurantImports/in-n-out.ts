import imageManifest from "@/data/restaurant-images/published.json";
import type { RestaurantMenu } from "@/types/menu";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import catalog from "./published.json";

const release = catalog.restaurants.find(({ entry }) => entry.id === "in-n-out")!;
const approvedImages = new Map(
  imageManifest.assets
    .filter(({ restaurant, role }) => restaurant === "in-n-out" && role === "product")
    .map(({ targetId, path }) => [targetId, path]),
);

export const inNOutEntry: RestaurantIndexEntry = release.entry;

const reviewedMenu = release.menu as RestaurantMenu;

export const inNOutMenu: RestaurantMenu = {
  ...reviewedMenu,
  items: reviewedMenu.items.map((item) => {
    const image = approvedImages.get(item.id);
    if (!image) return item;
    return {
      ...item,
      image,
      ...(item.variants ? {
        variants: item.variants.map((variant) =>
          variant.id === item.defaultVariantId && (!variant.image || variant.image === "/logo.svg")
            ? { ...variant, image }
            : variant),
      } : {}),
    };
  }),
};
