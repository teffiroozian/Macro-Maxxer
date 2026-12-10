import generatedStarbucks from "@/data/restaurants/starbucks/generated/restaurant.json";
import starbucksCustomizations from "@/data/restaurants/starbucks/generated/customizations.json";
import type {
  GeneratedMenuSourceIdentity,
  IngredientItem,
  MenuItem,
  RestaurantMenu,
  RestaurantCustomizationRules,
} from "@/types/menu";

type GeneratedStarbucksItem = (typeof generatedStarbucks.items)[number];
type GeneratedStarbucksVariant = GeneratedStarbucksItem["variants"][number];
type StarbucksItemCustomization = Pick<
  MenuItem,
  "ingredients" | "ingredientsByVariantId" | "customization" | "customizationByVariantId" | "estimate"
>;

function runtimeSource(source: GeneratedStarbucksItem["source"] | GeneratedStarbucksVariant["source"]) {
  return {
    menu: { tags: [], pins: [] },
    generated: source as GeneratedMenuSourceIdentity,
  };
}

// Drink edits (milk, shots, syrup pumps, mocha, matcha, whipped cream, drizzles) come from
// scripts/analyze/starbucks-customizations.py. Starbucks no longer publishes US numbers for
// them, so every edit is marked Estimated (Starbucks Canada's own 2016 tables).
const customizationByItemId = starbucksCustomizations.items as unknown as Record<string, StarbucksItemCustomization>;

// The generated artifact remains the source of truth. This adapter only
// places its complete Starbucks provenance behind the runtime source envelope
// expected by shared menu/cart/detail consumers; it does not alter identities,
// categories, variants, defaults, images, or nutrition.
export const STARBUCKS_GENERATED_RUNTIME_MENU: RestaurantMenu = {
  items: generatedStarbucks.items.map(
    (item): MenuItem => ({
      ...item,
      ...customizationByItemId[item.id],
      servingType: item.servingType as MenuItem["servingType"],
      source: runtimeSource(item.source),
      variants: item.variants.map((variant) => ({
        ...variant,
        servingType: variant.servingType as MenuItem["servingType"],
        source: runtimeSource(variant.source),
      })),
    }),
  ),
  ingredients: starbucksCustomizations.ingredients as unknown as IngredientItem[],
  customizationRules: {
    ingredientCategories: starbucksCustomizations.categoryRules,
  } as RestaurantCustomizationRules,
};
