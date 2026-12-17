import { normalizeNutrition } from "@/lib/nutrition";
import type { CartItem } from "@/types/cart";
import type { Nutrition } from "@/types/nutrition";

export type NutritionPart = { key: string; name: string; image?: string; nutrition?: Partial<Nutrition> | null; quantity?: number };

// Ingredients shown in NutritionSheet, which reads order lines: each part becomes a one-off line
// (never stored), so a build's or an item's parts get the same label and breakdown as an order.
export function partsAsItems(parts: NutritionPart[], restaurantId = ""): CartItem[] {
  return parts.map((part) => {
    const nutrition = normalizeNutrition(part.nutrition, NaN);
    return {
      id: part.key,
      restaurantId,
      itemId: part.key,
      name: part.name,
      image: part.image ?? "",
      quantity: part.quantity ?? 1,
      macrosPerItem: { calories: nutrition.calories, protein: nutrition.protein, carbs: nutrition.carbs, totalFat: nutrition.totalFat },
      nutritionPerItem: nutrition,
      selection: { type: "standard" },
    };
  });
}
