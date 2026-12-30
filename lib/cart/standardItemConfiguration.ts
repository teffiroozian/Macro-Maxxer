import type { CartCustomization, CartSelectionOption, CartSlicePortion, StandardCartSelection } from "@/types/cart";
import type { ItemVariant, MenuItem, ResolvedAddonGroups } from "@/types/menu";
import type { CoreMacros, Nutrition } from "@/types/nutrition";
import type { ResolvedPanelIngredient } from "@/lib/itemDetails/types";
import { buildStructuredOptionSelections } from "@/lib/menuItemCard/cartLabelUtils";
import { formatIngredientCountCustomizationLabel } from "@/lib/menuItemCard/ingredientCountCustomization";
import {
  calculateAddonTotals,
  calculateComboNutritionTotals,
  calculateFullComboNutritionTotals,
  calculateIngredientCountTotals,
} from "@/lib/menuItemCard/totals";
import { getDefaultIngredientCounts, sumNutritionWithFallback } from "@/lib/menuItemCalculations";
import { normalizeNutrition, resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { addonGroupUsesQuantitySelection } from "@/lib/addonGroups";

export type ComboType = "just-item" | "combo-meal";

export function resolveStandardItemVariant({
  variants,
  selectedVariantId,
  defaultVariantId,
}: {
  variants?: ItemVariant[] | null;
  selectedVariantId?: string;
  defaultVariantId?: string;
}): ItemVariant | undefined {
  if (!variants || variants.length === 0) return undefined;
  return (
    variants.find((variant) => variant.id === selectedVariantId) ??
    variants.find((variant) => variant.id === defaultVariantId) ??
    variants[0]
  );
}

export function resolveStandardIngredientCounts({
  resolvedIngredients,
  selectedIngredientCounts,
}: {
  resolvedIngredients: ResolvedPanelIngredient[];
  selectedIngredientCounts: Record<string, number>;
}): Record<string, number> {
  const defaults = getDefaultIngredientCounts(resolvedIngredients);
  return Object.keys(defaults).reduce<Record<string, number>>((acc, ingredientId) => {
    acc[ingredientId] = ingredientId in selectedIngredientCounts
      ? selectedIngredientCounts[ingredientId]
      : defaults[ingredientId];
    return acc;
  }, {});
}

export function resolveSelectedSauceOptions({
  addons,
  selectedSauceCounts,
}: {
  addons?: ResolvedAddonGroups;
  selectedSauceCounts: Record<string, number>;
}): MenuItem[] {
  // selectedSauceCounts holds every quantity-mode addon selection, not just
  // one restaurant's literal "sauces" group (see addonGroupUsesQuantitySelection)
  // — search every quantity-mode group so nutrition totals and cart items
  // include selections like a salad's dressing or Chick-fil-A's tertiary
  // sauce/condiment picks, not just Chipotle's own sauces.
  const seen = new Set<string>();
  const quantityOptions: MenuItem[] = [];
  for (const [ref, group] of Object.entries(addons ?? {})) {
    if (!addonGroupUsesQuantitySelection(ref)) continue;
    for (const addon of group.items) {
      const key = addon.id ?? addon.name;
      if (seen.has(key)) continue;
      seen.add(key);
      quantityOptions.push(addon);
    }
  }
  return quantityOptions.flatMap((addon) => Array.from({ length: selectedSauceCounts[addon.name] ?? 0 }, () => addon));
}

export function resolveActiveAddons({
  selectedAddons,
  selectedSauceOptions,
}: {
  selectedAddons: Partial<Record<string, MenuItem>>;
  selectedSauceOptions: MenuItem[];
}): MenuItem[] {
  return [
    ...Object.values(selectedAddons).filter((addon): addon is MenuItem => Boolean(addon && addon.name !== "None")),
    ...selectedSauceOptions,
  ];
}

export function resolveStandardComboSelection({
  comboBundles,
  comboSides,
  comboDrinks,
  selectedComboSideId,
  selectedComboDrinkId,
  selectedComboSideVariantId,
  selectedComboDrinkVariantId,
  selectedComboBundleId,
}: {
  comboBundles?: MenuItem[];
  comboSides: MenuItem[];
  comboDrinks: MenuItem[];
  selectedComboSideId?: string;
  selectedComboDrinkId?: string;
  selectedComboSideVariantId?: string;
  selectedComboDrinkVariantId?: string;
  selectedComboBundleId?: string;
}) {
  const selectedComboBundle = comboBundles?.find((bundle) => bundle.id === selectedComboBundleId);
  const selectedComboSide = comboSides.find((side) => (side.id ?? side.name) === selectedComboSideId);
  const selectedComboDrink = comboDrinks.find((drink) => (drink.id ?? drink.name) === selectedComboDrinkId);
  return {
    selectedComboSide,
    selectedComboDrink,
    selectedComboSideVariant: selectedComboSide?.variants?.find((variant) => variant.id === selectedComboSideVariantId),
    selectedComboDrinkVariant: selectedComboDrink?.variants?.find((variant) => variant.id === selectedComboDrinkVariantId),
    selectedComboBundle,
  };
}

export function buildIngredientCustomizationLabels({
  resolvedIngredients,
  ingredientCounts,
  suppressRemovedIngredientCustomizationsInCart = false,
}: {
  resolvedIngredients: ResolvedPanelIngredient[];
  ingredientCounts: Record<string, number>;
  suppressRemovedIngredientCustomizationsInCart?: boolean;
}): string[] {
  return resolvedIngredients
    .filter((ingredient) => !ingredient.isNoneOption && (ingredientCounts[ingredient.id] ?? ingredient.defaultCount) !== ingredient.defaultCount)
    .flatMap((ingredient) => {
      const ingredientCount = ingredientCounts[ingredient.id] ?? ingredient.defaultCount;
      if (suppressRemovedIngredientCustomizationsInCart && ingredientCount <= 0) return [];
      return [formatIngredientCountCustomizationLabel(ingredient.label, ingredientCount, ingredient.id, Boolean(ingredient.nutritionDeltaByCount?.[0.5]))];
    });
}

export function buildIngredientCustomizations({
  resolvedIngredients,
  ingredientCounts,
  suppressRemovedIngredientCustomizationsInCart = false,
}: {
  resolvedIngredients: ResolvedPanelIngredient[];
  ingredientCounts: Record<string, number>;
  suppressRemovedIngredientCustomizationsInCart?: boolean;
}): CartCustomization[] {
  return resolvedIngredients.flatMap((ingredient) => {
    if (ingredient.isNoneOption) return [];
    const count = ingredientCounts[ingredient.id] ?? ingredient.defaultCount;
    if (count === ingredient.defaultCount) return [];
    if (suppressRemovedIngredientCustomizationsInCart && count <= 0) return [];
    const orderingOptionId = ingredient.orderingOptionIdByCount?.[count];
    const orderingGroupId = ingredient.orderingGroupIdByCount?.[count];
    return [{
      action: count < ingredient.defaultCount ? "remove" : ingredient.defaultCount > 0 ? "extra" : "add",
      kind: "ingredient",
      ingredientId: ingredient.id,
      ingredientLabel: ingredient.label,
      quantity: count,
      ...(ingredient.nutritionDeltaByCount?.[0.5] ? { portion: true } : {}),
      orderingGroupId,
      orderingOptionId,
    } satisfies CartCustomization];
  });
}

export function buildComboCustomizationLabels({
  isComboEligibleCategory,
  comboType,
  selectedComboSide,
  selectedComboSideVariant,
  selectedComboDrink,
  selectedComboDrinkVariant,
}: Parameters<typeof calculateComboNutritionTotals>[0]): string[] {
  return isComboEligibleCategory && comboType === "combo-meal"
    ? [
        "Combo Meal",
        selectedComboSide ? `Side: ${selectedComboSide.name}${selectedComboSideVariant ? ` (${selectedComboSideVariant.label})` : ""}` : undefined,
        selectedComboDrink ? `Drink: ${selectedComboDrink.name}${selectedComboDrinkVariant ? ` (${selectedComboDrinkVariant.label})` : ""}` : undefined,
      ].filter((entry): entry is string => Boolean(entry))
    : [];
}

// Structured counterpart to buildComboCustomizationLabels: carries the
// selected side/drink's real itemId/variantId straight through instead of
// stringifying to a display label and re-parsing it later (customizationFromLabel).
// That round-trip is lossy for any catalog item whose own name contains
// parentheses (e.g. Chick-fil-A's "Sunjoy® (1/2 Sweet Tea, 1/2 Lemonade)"),
// which silently breaks the cart Preview modal's image/nutrition resolution
// (see resolveCartItemDetails) for exactly those items. Building the
// customization directly from the already-resolved MenuItem/ItemVariant
// keeps the id lookup reliable for every item, not just ones with
// paren-free names.
export function buildComboCustomizations({
  isComboEligibleCategory,
  comboType,
  selectedComboSide,
  selectedComboSideVariant,
  selectedComboDrink,
  selectedComboDrinkVariant,
  selectedComboBundle,
}: Parameters<typeof calculateComboNutritionTotals>[0]): CartCustomization[] {
  if (!isComboEligibleCategory || comboType !== "combo-meal") return [];

  const entries: CartCustomization[] = [{ action: "add", kind: "combo", comboRole: "meal" }];

  if (selectedComboBundle) {
    const generatedMenu = selectedComboBundle.source?.generated?.menu;
    const bundleComponents: Array<{
      itemId: string;
      variantId?: string;
      role: Exclude<NonNullable<CartCustomization["comboRole"]>, "meal" | "size" | "side" | "drink">;
      label?: string;
    }> = Array.isArray(generatedMenu?.bundleComponents)
      ? generatedMenu.bundleComponents.flatMap((value) => {
          if (!value || typeof value !== "object" || Array.isArray(value)) return [];
          const component = value as Record<string, unknown>;
          if (typeof component.itemId !== "string" || typeof component.role !== "string") return [];
          return [{
            itemId: component.itemId,
            variantId: typeof component.variantId === "string" ? component.variantId : undefined,
            role: component.role as Exclude<NonNullable<CartCustomization["comboRole"]>, "meal" | "size" | "side" | "drink">,
            label: typeof component.label === "string" ? component.label : undefined,
          }];
        })
      : [];
    bundleComponents.forEach((component) => entries.push({
        action: "add",
        kind: "combo",
        comboRole: component.role,
        bundleId: selectedComboBundle.id,
        itemId: component.itemId,
        itemLabel: component.label ?? selectedComboBundle.name,
        variantId: component.variantId,
      }));
  }

  const selectedMealSizeOrderingOptionId = selectedComboSideVariant
    ? selectedComboSide?.comboOrdering?.mealSizeOptionIdByVariantId?.[selectedComboSideVariant.id]
    : undefined;
  if (selectedMealSizeOrderingOptionId && selectedComboSide?.comboOrdering?.mealSizeGroupId) {
    entries.push({
      action: "add",
      kind: "combo",
      comboRole: "size",
      orderingGroupId: selectedComboSide.comboOrdering.mealSizeGroupId,
      orderingOptionId: selectedMealSizeOrderingOptionId,
      itemLabel: selectedComboSideVariant?.label,
    });
  }

  if (selectedComboSide) {
    entries.push({
      action: "add",
      kind: "combo",
      comboRole: "side",
      itemId: selectedComboSide.id,
      itemLabel: selectedComboSide.name,
      variantId: selectedComboSideVariant?.id,
      variantLabel: selectedComboSideVariant?.label,
      orderingGroupId: selectedComboSide.comboOrdering?.groupId,
      orderingOptionId: selectedComboSide.comboOrdering?.optionId,
    });
  }

  if (selectedComboDrink) {
    entries.push({
      action: "add",
      kind: "combo",
      comboRole: "drink",
      itemId: selectedComboDrink.id,
      itemLabel: selectedComboDrink.name,
      variantId: selectedComboDrinkVariant?.id,
      variantLabel: selectedComboDrinkVariant?.label,
      orderingGroupId: selectedComboDrink.comboOrdering?.groupId,
      orderingOptionId: selectedComboDrink.comboOrdering?.optionId,
    });
  }

  return entries;
}

export function calculateStandardItemNutrition({
  baseNutrition,
  addonTotals,
  ingredientCountTotals,
  comboNutritionTotals,
}: {
  baseNutrition: Nutrition;
  addonTotals: Nutrition;
  ingredientCountTotals: CoreMacros;
  comboNutritionTotals: CoreMacros & Partial<Nutrition>;
}): Nutrition {
  return normalizeNutrition({
    ...baseNutrition,
    calories: sumNutritionWithFallback(baseNutrition.calories, addonTotals.calories + ingredientCountTotals.calories + comboNutritionTotals.calories) ?? 0,
    protein: sumNutritionWithFallback(baseNutrition.protein, addonTotals.protein + ingredientCountTotals.protein + comboNutritionTotals.protein) ?? 0,
    carbs: sumNutritionWithFallback(baseNutrition.carbs, addonTotals.carbs + ingredientCountTotals.carbs + comboNutritionTotals.carbs) ?? 0,
    totalFat: sumNutritionWithFallback(baseNutrition.totalFat, addonTotals.totalFat + ingredientCountTotals.totalFat + comboNutritionTotals.totalFat) ?? 0,
    satFat: sumNutritionWithFallback(baseNutrition.satFat, (addonTotals.satFat ?? 0) + (comboNutritionTotals.satFat ?? 0)),
    transFat: sumNutritionWithFallback(baseNutrition.transFat, (addonTotals.transFat ?? 0) + (comboNutritionTotals.transFat ?? 0)),
    cholesterol: sumNutritionWithFallback(baseNutrition.cholesterol, (addonTotals.cholesterol ?? 0) + (comboNutritionTotals.cholesterol ?? 0)),
    sodium: sumNutritionWithFallback(baseNutrition.sodium, (addonTotals.sodium ?? 0) + (comboNutritionTotals.sodium ?? 0)),
    fiber: sumNutritionWithFallback(baseNutrition.fiber, (addonTotals.fiber ?? 0) + (comboNutritionTotals.fiber ?? 0)),
    sugars: sumNutritionWithFallback(baseNutrition.sugars, (addonTotals.sugars ?? 0) + (comboNutritionTotals.sugars ?? 0)),
  });
}

export function buildStandardCartItemPayload({
  item,
  selectedVariant,
  quantity,
  nutritionPerItem,
  customizations,
  optionSelections,
  portion,
}: {
  item: MenuItem;
  selectedVariant?: ItemVariant;
  quantity: number;
  nutritionPerItem: Nutrition;
  customizations?: CartCustomization[];
  optionSelections?: CartSelectionOption[];
  // Slices of a pizza; nutritionPerItem is already that share of it.
  portion?: CartSlicePortion;
}) {
  return {
    name: item.name,
    image: selectedVariant?.image ?? item.image,
    imagePresentation: item.imagePresentation,
    variantId: selectedVariant?.id,
    customizations,
    quantity,
    macrosPerItem: {
      calories: nutritionPerItem.calories ?? 0,
      protein: nutritionPerItem.protein ?? 0,
      carbs: nutritionPerItem.carbs ?? 0,
      totalFat: nutritionPerItem.totalFat ?? 0,
    },
    nutritionPerItem,
    selection: { type: "standard" as const, variantId: selectedVariant?.id, optionSelections, ...(portion ? { portion } : {}) } satisfies StandardCartSelection,
  };
}

export function resolveStandardItemConfiguration({
  item,
  variants,
  selectedVariantId,
  defaultVariantId,
  resolvedIngredients,
  selectedIngredientCounts,
  selectedAddons,
  selectedSauceCounts,
  addons,
  comboSides,
  comboDrinks,
  comboBundles = [],
  isComboEligibleCategory,
  comboType,
  selectedComboSideId,
  selectedComboDrinkId,
  selectedComboSideVariantId,
  selectedComboDrinkVariantId,
  selectedComboBundleId,
  suppressRemovedIngredientCustomizationsInCart,
}: {
  item: MenuItem;
  variants?: ItemVariant[] | null;
  selectedVariantId?: string;
  defaultVariantId?: string;
  resolvedIngredients: ResolvedPanelIngredient[];
  selectedIngredientCounts: Record<string, number>;
  selectedAddons: Partial<Record<string, MenuItem>>;
  selectedSauceCounts: Record<string, number>;
  addons?: ResolvedAddonGroups;
  comboSides: MenuItem[];
  comboDrinks: MenuItem[];
  comboBundles?: MenuItem[];
  isComboEligibleCategory: boolean;
  comboType: ComboType;
  selectedComboSideId?: string;
  selectedComboDrinkId?: string;
  selectedComboSideVariantId?: string;
  selectedComboDrinkVariantId?: string;
  selectedComboBundleId?: string;
  suppressRemovedIngredientCustomizationsInCart?: boolean;
}) {
  const selectedVariant = resolveStandardItemVariant({ variants, selectedVariantId, defaultVariantId });
  const baseNutrition = resolveMenuItemVariantNutrition(item, selectedVariant);
  const ingredientCounts = resolveStandardIngredientCounts({ resolvedIngredients, selectedIngredientCounts });
  const selectedSauceOptions = resolveSelectedSauceOptions({ addons, selectedSauceCounts });
  const activeAddons = resolveActiveAddons({ selectedAddons, selectedSauceOptions });
  const addonTotals = calculateAddonTotals(activeAddons);
  const ingredientCountTotals = calculateIngredientCountTotals(ingredientCounts, resolvedIngredients);
  const comboSelection = resolveStandardComboSelection({ comboBundles, comboSides, comboDrinks, selectedComboBundleId, selectedComboSideId, selectedComboDrinkId, selectedComboSideVariantId, selectedComboDrinkVariantId });
  const comboNutritionTotals = calculateFullComboNutritionTotals({ isComboEligibleCategory, comboType, ...comboSelection });
  const nutrition = calculateStandardItemNutrition({ baseNutrition, addonTotals, ingredientCountTotals, comboNutritionTotals });
  const ingredientCustomizationLabels = buildIngredientCustomizationLabels({ resolvedIngredients, ingredientCounts, suppressRemovedIngredientCustomizationsInCart });
  const comboCustomizationLabels = buildComboCustomizationLabels({ isComboEligibleCategory, comboType, ...comboSelection });
  const customizationLabels = [...ingredientCustomizationLabels, ...comboCustomizationLabels];
  // Combo customizations are built directly from the resolved side/drink
  // MenuItem/ItemVariant (buildComboCustomizations) rather than round-tripped
  // through comboCustomizationLabels + customizationFromLabel — see
  // buildComboCustomizations for why that round-trip is lossy.
  const comboCustomizations = buildComboCustomizations({ isComboEligibleCategory, comboType, ...comboSelection });
  const ingredientCustomizations = buildIngredientCustomizations({ resolvedIngredients, ingredientCounts, suppressRemovedIngredientCustomizationsInCart });
  const customizations = [...ingredientCustomizations, ...comboCustomizations];
  const optionSelections = buildStructuredOptionSelections(selectedAddons, selectedSauceCounts, addons);

  return {
    selectedVariant,
    baseNutrition,
    ingredientCounts,
    selectedSauceOptions,
    activeAddons,
    addonTotals,
    ingredientCountTotals,
    comboNutritionTotals,
    ...comboSelection,
    ingredientCustomizationLabels,
    comboCustomizationLabels,
    customizationLabels,
    customizations: customizations.length > 0 ? customizations : undefined,
    optionSelections,
    nutrition,
    macrosPerItem: {
      calories: nutrition.calories ?? 0,
      protein: nutrition.protein ?? 0,
      carbs: nutrition.carbs ?? 0,
      totalFat: nutrition.totalFat ?? 0,
    },
  };
}
