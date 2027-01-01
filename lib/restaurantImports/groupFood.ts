import { getPrimaryMenuCategory } from "@/lib/menuSections/memberships";
import { isCateringCategory, isGroupSizeItem } from "@/lib/menuSections/sectionRoles";
import type { RestaurantMenu } from "@/types/menu";

// One person, one meal (Tef, 2026-12-31): food made for two or more people (catering, group and party
// packs, meals for 2+, tailgates) and multi-meal promo deals leave the menus and search. They stay in the
// data, so saved meals, past orders and bundles that use them still resolve.

// Deals for more than one meal that nothing in their name or section gives away.
const PROMOS: Record<string, RegExp> = {
  wingstop: /^Boneless Meal Deal$/,
  tacobell: /^Taco & Burrito Cravings Pack$/,
  "daves-hot-chicken": /^2 for \$\d+ Bundle$/,
  bk: /^(Single|Double) Mix n' Match$/,
};

// One-person food a restaurant files with its group food, and the section it belongs in.
const ONE_PERSON: Record<string, string> = {
  "daves-hot-chicken-10-pc-cauli-tender-bites": "NOT Chicken (Cauli)",
  "daves-hot-chicken-10-pc-cauli-tender-bites-w-fries": "NOT Chicken (Cauli)",
  "panera-ham-and-cheddar-sandwich": "Sandwiches",
  "panera-asian-sesame-salad": "Salads",
  "panera-fuji-apple-salad": "Salads",
  "panera-bottled-panera-iced-green-tea": "Drinks",
};

export function dropGroupFood(restaurantId: string, menu: RestaurantMenu): RestaurantMenu {
  return { ...menu, items: menu.items.map((item) => {
    if (item.sourceOnly) return item;
    const section = ONE_PERSON[item.id];
    if (section) return { ...item, category: section, categories: [section] };
    const group = isGroupSizeItem(item.name) || isCateringCategory(getPrimaryMenuCategory(item)) || PROMOS[restaurantId]?.test(item.name);
    return group ? { ...item, sourceOnly: true } : item;
  }) };
}
