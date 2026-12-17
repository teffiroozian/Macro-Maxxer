import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import type { CartItem } from "@/types/cart";
import type { RestaurantMenu } from "@/types/menu";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { isUsableImageSource } from "./productImageFallback";

export type ImageRole = "logo" | "product" | "variant" | "builder" | "category" | "ingredient";
export type RestaurantImageAsset = {
  restaurant: string;
  role: ImageRole;
  // Stable runtime ID; variants use parent-id/variant-id. Categories use their navigation ID.
  targetId: string;
  targetName: string;
  path: string;
  sha256: string;
  originalSha256: string;
  width: number;
  height: number;
  bytes: number;
  retrievedAt: string;
  evidencePath: string;
  evidenceSha256: string;
  changes: string;
  matchReason: string;
} & (
  | { generated: true; generator: string }
  | { generated?: false; sourceUrl: string; imageUrl: string; creator: string; license: string; licenseUrl: string }
);
export type RestaurantImageManifest = { version: 1; assets: RestaurantImageAsset[] };

// The iOS build and its live development server use the approved library.
// Web builds use the image-preview manifest when asked, else the released one.
export function getRestaurantImageAssets(): RestaurantImageAsset[] {
  // A require behind the spelled-out flag (not IS_CAPACITOR_BUILD), so the
  // bundler drops this 1.3 MB manifest from the website, which never uses it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (process.env.NEXT_PUBLIC_CAPACITOR_BUILD === "1") return (require("@/data/restaurant-images/ios-approved.json") as RestaurantImageManifest).assets;
  // A require, not an import, so builds without the preview flag leave the
  // review manifest out of the bundle.
  if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_RESTAURANT_IMAGE_PREVIEW === "1") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require("@/data/restaurant-images/review.json") as RestaurantImageManifest).assets;
  }
  // The website shows only images released to it (In-N-Out Design A).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require("@/data/restaurant-images/published.json") as RestaurantImageManifest).assets;
}

export function findRestaurantImage(restaurant: string, role: ImageRole, targetId: string,
  assets = getRestaurantImageAssets()) {
  const matches = assets.filter(asset => asset.restaurant === restaurant && asset.role === role && asset.targetId === targetId);
  // Ambiguity must never depend on order in a JSON file.
  return matches.length === 1 ? matches[0] : undefined;
}

export function withRestaurantLogo<T extends RestaurantIndexEntry>(entry: T, assets = getRestaurantImageAssets()): T {
  const asset = findRestaurantImage(entry.id, "logo", entry.id, assets);
  return asset ? { ...entry, logo: asset.path } : entry;
}

const isRemoteImage = (src?: string) => typeof src === "string" && /^https?:\/\//.test(src);

// An image-only overlay: never reconstruct menus or touch ordering/nutrition.
export function withRestaurantImages(menu: RestaurantMenu, restaurant: string, assets = getRestaurantImageAssets()): RestaurantMenu {
  const image = (role: ImageRole, id: string, original?: string) => findRestaurantImage(restaurant, role, id, assets)?.path ?? original;
  if (!assets.some(asset => asset.restaurant === restaurant)) return menu;
  return { ...menu,
    items: menu.items.map(item => ({ ...item, image: image("product", item.id, item.image)!,
      // A size without its own approved photo uses the item's approved one, never the restaurant's
      // own photo (McDonald's 4 piece Strips carried a "Protein 31g" marketing badge, Tef 2026-12-16).
      ...(item.variants ? { variants: item.variants.map(variant => ({ ...variant, image: image("variant", `${item.id}/${variant.id}`,
        (variant.id === item.defaultVariantId && !isUsableImageSource(variant.image)) || isRemoteImage(variant.image)
          ? image("product", item.id, variant.image) : variant.image) })) } : {}),
    })),
    ...(menu.ingredients ? { ingredients: menu.ingredients.map(ingredient => ({ ...ingredient,
      image: image("ingredient", ingredient.id, ingredient.image),
      ...(findRestaurantImage(restaurant, "ingredient", ingredient.id, assets) ? { ingredientViewImage: image("ingredient", ingredient.id) } : {}),
    })) } : {}),
    ...(menu.builderConfig?.entreeOptions ? { builderConfig: { ...menu.builderConfig,
      entreeOptions: Object.fromEntries(Object.entries(menu.builderConfig.entreeOptions).map(([key, option]) => [key,
        { ...option, image: image("builder", option.id, image("product", option.id, option.image))! }])),
    } } : {}),
  };
}

export function refreshApprovedNativeCartImage(item: CartItem): CartItem {
  if (!IS_CAPACITOR_BUILD) return item;
  const variantId = item.selection.type === "standard"
    ? item.selection.variantId ?? item.variantId : undefined;
  const asset = variantId
    ? findRestaurantImage(item.restaurantId, "variant", `${item.itemId}/${variantId}`)
    : findRestaurantImage(item.restaurantId, "product", item.itemId);
  return asset && asset.path !== item.image ? { ...item, image: asset.path } : item;
}

export function getRestaurantImageCredit(src?: string, assets = getRestaurantImageAssets()) {
  return assets.find(asset => asset.path === src);
}
