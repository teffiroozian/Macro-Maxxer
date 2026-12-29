// Sauces, drinks, syrups, jams and other small add-ons show the restaurant's AI photo
// when one exists: the add-on's own photo, or a menu item of the same name ("Ketchup"
// on a burger uses the Ketchup packet's photo). Everything else, and these parts
// without a photo yet, use the shared drawn icons.
import { ingredientIcon, matchFoodIcon, normalizeFoodName } from "@/lib/foodIcons";
import { getRestaurantImageAssets } from "@/lib/restaurantImages";

const PHOTO_FAMILIES = /^(sauce|soda|syrup|shake|milk|jam|juice|coffee|iced-tea|water|creamer|sweetener|sugar-packet|salt-pepper|butter|crackers|croutons|nuts)(-|$)/;
const isApproved = (src?: string): src is string => !!src && src.startsWith("/restaurants/");
// One photo per part: pump counts, "(add-on)", "(on the side)", "Extra" and packet counts
// are versions of the same sauce or syrup.
export const partNameKey = (name: string) => normalizeFoodName(name.replace(/\([^)]*\)/g, " "))
  .replace(/^(extra|\d+) /, "")
  .replace(/ (dipping )?(sauces?|cups?|packets?)$/, "");
const nameKey = partNameKey;

export function isPhotoPart(name: string): boolean {
  const icon = matchFoodIcon(name);
  return !!icon && PHOTO_FAMILIES.test(icon.replace("/icons/food/", "").replace(".svg", ""));
}

const byRestaurant = new Map<string, Map<string, string>>();
function photosByName(restaurantId: string) {
  let map = byRestaurant.get(restaurantId);
  if (map) return map;
  // A part's own ingredient photo wins over a menu item of the same name.
  const byRole = (role: "ingredient" | "product") => {
    const paths = new Map<string, Set<string>>();
    for (const a of getRestaurantImageAssets()) {
      if (a.restaurant !== restaurantId || a.role !== role || !isApproved(a.path)) continue;
      const key = nameKey(a.targetName);
      if (!paths.has(key)) paths.set(key, new Set());
      paths.get(key)!.add(a.path);
    }
    // A name with two different photos is ambiguous: leave it to the icon.
    return [...paths].filter(([, set]) => set.size === 1).map(([key, set]) => [key, [...set][0]] as const);
  };
  map = new Map([...byRole("product"), ...byRole("ingredient")]);
  byRestaurant.set(restaurantId, map);
  return map;
}

// An ingredient-style part (row, tile, meal adjustment).
export function partImage(name: string, restaurantId?: string): string {
  if (restaurantId && isPhotoPart(name)) {
    const photo = photosByName(restaurantId).get(nameKey(name));
    if (photo) return photo;
  }
  return ingredientIcon(name);
}

// An add-on that is a menu item (sauce packet, dipping cup): its own photo first.
export function addonImage(addon: { name: string; image?: string }, restaurantId?: string): string {
  return isApproved(addon.image) ? addon.image : partImage(addon.name, restaurantId);
}
