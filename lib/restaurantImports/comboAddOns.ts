import type { BundleSlot, RestaurantMenu } from "@/types/menu";

// Extras a restaurant's own ordering site offers on its combos that the
// imported data leaves out. Each becomes an optional add-on slot (starts at
// 0) on every combo that already comes with that part, at the restaurant's
// own number for one more.
//
// Cane's: every combo's ordering page has "Extra Cane's Sauce"
// (staging/canes/evidence/order-products.json, 190 cal = one Cane's Sauce).
const EXTRAS: Record<string, Array<{ itemId: string; label: string }>> = {
  canes: [{ itemId: "canes-cane-s-sauce", label: "Extra Cane's Sauce" }],
};

export function addComboExtras(restaurantId: string, menu: RestaurantMenu): RestaurantMenu {
  const extras = EXTRAS[restaurantId];
  if (!extras) return menu;
  return {
    ...menu,
    items: menu.items.map((item) => {
      const slots = item.bundle?.slots;
      if (!slots) return item;
      const added: BundleSlot[] = extras
        .filter((extra) => slots.some((slot) => slot.kind === "fixed" && slot.options.some((option) => option.itemId === extra.itemId)))
        .filter((extra) => !slots.some((slot) => slot.kind === "addon" && slot.options.some((option) => option.itemId === extra.itemId)))
        .map((extra, index) => ({ id: `extra-${index + 1}`, label: extra.label, kind: "addon", options: [{ itemId: extra.itemId }] }));
      return added.length ? { ...item, bundle: { ...item.bundle!, slots: [...slots, ...added] } } : item;
    }),
  };
}
