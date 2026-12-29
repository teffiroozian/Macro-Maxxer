import { getPrimaryMenuCategory } from "@/lib/menuSections/memberships";
import { isCateringCategory, isGroupSizeItem } from "@/lib/menuSections/sectionRoles";
import type { RestaurantMenu } from "@/types/menu";

// Universal rule (Tef, 2026-12-14): an item sized for a group (13+ pieces, party packs, meals for 2...)
// belongs in the restaurant's own sharing section when it has one ("Wing Group Packs"), not among the
// one-person items it was filed with ("20 Boneless Wings" under "Wings by the Piece"). Restaurants with no
// such section keep the item where it was; it still never shows in the main menu or featured picks.
export function moveGroupSizeToShareable(menu: RestaurantMenu): RestaurantMenu {
  const sections = new Map<string, string>();
  for (const item of menu.items) {
    const label = item.category ?? item.categories?.[0];
    if (label && !sections.has(getPrimaryMenuCategory(item))) sections.set(getPrimaryMenuCategory(item), label);
  }
  const share = [...sections.entries()].find(([id]) => isCateringCategory(id));
  if (!share) return menu;
  const [shareId, shareLabel] = share;
  let moved = false;
  const items = menu.items.map((item) => {
    if (!isGroupSizeItem(item.name) || getPrimaryMenuCategory(item) === shareId) return item;
    moved = true;
    return { ...item, category: shareLabel, categories: [shareLabel, ...(item.categories ?? []).filter((c) => c !== item.category && c !== shareLabel)] };
  });
  return moved ? { ...menu, items } : menu;
}
