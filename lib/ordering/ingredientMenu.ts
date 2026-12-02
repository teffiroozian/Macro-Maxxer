import { getBuilderPortionOptions } from "@/lib/ordering/builderInteractions";
import { isBuilderPresentationGroup } from "@/lib/ordering/presentation";
import { findRestaurantImage } from "@/lib/restaurantImages";
import type { MenuItem } from "@/types/menu";
import type { OrderingGroup, OrderingOption } from "@/types/ordering";

// Every ingredient a builder restaurant offers, as menu rows for the full
// menu's Ingredients view. Values are the standard (Regular) serving from the
// imported ordering plans; nothing is estimated. Each ingredient appears once,
// under the builder step it belongs to (Greens, Mains, Toppings...).
export function orderingIngredientItems(restaurantId: string, builders: MenuItem[]): MenuItem[] {
  const byName = new Map<string, MenuItem>();
  const visit = (options: OrderingOption[], category: string) => {
    for (const option of options) {
      const nested = (option.groups ?? []).filter((group) => group.id !== "serving");
      if (nested.length) nested.forEach((group) => visit(group.options, category));
      const serving = option.groups?.find((group) => group.id === "serving");
      const regular = serving ? getBuilderPortionOptions(serving).find((portion) => portion.label === "Regular") : undefined;
      const effect = regular?.effect ?? option.effect;
      if (effect.kind === "none" || !option.itemId || byName.has(option.label.toLowerCase())) continue;
      const image = findRestaurantImage(restaurantId, "ingredient", option.itemId) ?? findRestaurantImage(restaurantId, "product", option.itemId);
      byName.set(option.label.toLowerCase(), {
        id: `ingredient:${option.itemId}`,
        name: option.label,
        image: image?.path ?? "",
        category,
        categories: [category],
        servingType: "single",
        nutrition: effect.nutrition,
      } as MenuItem);
    }
  };
  for (const builder of builders) {
    const groups: OrderingGroup[] = (builder.orderingPlan?.groups ?? []).filter(isBuilderPresentationGroup);
    for (const group of groups) visit(group.options, group.label);
  }
  return [...byName.values()];
}
