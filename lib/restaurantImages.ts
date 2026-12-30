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

// What the app needs to show a photo. The full review record stays in ios-approved.json.
export type RestaurantImageRef = Pick<RestaurantImageAsset, "restaurant" | "role" | "targetId" | "targetName" | "path">;
type RuntimeIndex = { version: 1; roles: ImageRole[]; restaurants: Record<string, [number, string, string, string][]> };

let iosAssets: RestaurantImageRef[] | undefined;
function expandRuntimeIndex(index: RuntimeIndex): RestaurantImageRef[] {
  const out: RestaurantImageRef[] = [];
  for (const [restaurant, rows] of Object.entries(index.restaurants)) {
    for (const [role, targetId, targetName, ref] of rows) {
      out.push({ restaurant, role: index.roles[role], targetId, targetName,
        path: ref.startsWith("/") ? ref : `/restaurants/${restaurant}/imported/${ref}.webp` });
    }
  }
  return out;
}

// The iOS build and its live development server use the approved library.
// Web builds use the image-preview manifest when asked, else the released one.
export function getRestaurantImageAssets(): RestaurantImageRef[] {
  // A require behind the spelled-out flag (not IS_CAPACITOR_BUILD), so the bundler drops
  // this index from the website, which never uses it. The app ships the slim index
  // (ios-runtime.json, built by `npm run images:index`), not the 10 MB review record.
  if (process.env.NEXT_PUBLIC_CAPACITOR_BUILD === "1") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return iosAssets ??= expandRuntimeIndex(require("@/data/restaurant-images/ios-runtime.json") as RuntimeIndex);
  }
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

// Lookups by restaurant, role and id, built once per asset list (10,000+ photos).
const lookups = new WeakMap<RestaurantImageRef[], Map<string, RestaurantImageRef | null>>();
function lookupFor(assets: RestaurantImageRef[]) {
  let map = lookups.get(assets);
  if (!map) {
    map = new Map();
    for (const asset of assets) {
      const key = `${asset.restaurant}\u0000${asset.role}\u0000${asset.targetId}`;
      // Ambiguity must never depend on order in a JSON file: two photos for one target = none.
      map.set(key, map.has(key) ? null : asset);
    }
    lookups.set(assets, map);
  }
  return map;
}

export function findRestaurantImage(restaurant: string, role: ImageRole, targetId: string,
  assets: RestaurantImageRef[] = getRestaurantImageAssets()) {
  return lookupFor(assets).get(`${restaurant}\u0000${role}\u0000${targetId}`) ?? undefined;
}

export function withRestaurantLogo<T extends RestaurantIndexEntry>(entry: T, assets: RestaurantImageRef[] = getRestaurantImageAssets()): T {
  const asset = findRestaurantImage(entry.id, "logo", entry.id, assets);
  return asset ? { ...entry, logo: asset.path } : entry;
}

const isRemoteImage = (src?: string) => typeof src === "string" && /^https?:\/\//.test(src);

// An image-only overlay: never reconstruct menus or touch ordering/nutrition.
export function withRestaurantImages(menu: RestaurantMenu, restaurant: string, assets: RestaurantImageRef[] = getRestaurantImageAssets()): RestaurantMenu {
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

export function getRestaurantImageCredit(src?: string, assets: RestaurantImageRef[] = getRestaurantImageAssets()) {
  return assets.find(asset => asset.path === src);
}
