import type { RestaurantMenu } from "@/types/menu";

// Items a restaurant sells that are copies of other menu items in another
// package (boxed-lunch versions of cafe sandwiches, "with drinks" copies of a
// meal, multi-packs of one cookie). They stay in the data, so saved meals and
// bundles still resolve, but leave the browsable menu and search.
const TRIM: Record<string, RegExp[]> = {
  panera: [
    // 73 boxed lunches and breakfasts: a cafe item boxed with a side.
    /\bBoxed (Lunch|Breakfast)$/,
    // Catering meals "with Drinks": the same meal plus a drink, per person.
    /\bwith Drinks \(per person\)$/,
    // Multi-packs and dozens of an item that is also sold on its own.
    /\b\d+-Pack\b|\bDozen\b|\b\d+ Pack$|^Bagel Pack$/,
  ],
};

// Kept even if a pattern matches: Panera's own "You Pick Two" boxed lunch is a pick-your-pair meal.
const KEEP = new Set(["panera-you-pick-two-boxed-lunch"]);

export function trimMenu(restaurantId: string, menu: RestaurantMenu): RestaurantMenu {
  const patterns = TRIM[restaurantId];
  if (!patterns) return menu;
  return { ...menu, items: menu.items.map((item) =>
    !item.sourceOnly && !KEEP.has(item.id) && patterns.some((pattern) => pattern.test(item.name)) ? { ...item, sourceOnly: true } : item) };
}
