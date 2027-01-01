import { cartItemPortion } from "@/lib/pizzaPortions";
import { useMemo, useState } from "react";
import { resolvePanelIngredients } from "@/components/ItemDetailsPanel";
import type { CartItem } from "@/types/cart";
import type { IngredientItem, MenuItem, ResolvedAddonGroups, RestaurantCustomizationRules } from "@/types/menu";
import { parseComboCustomization } from "@/lib/menuItemCard/comboCustomizationParser";
import {
  getSelectedAddonsFromSelection,
  getSelectedSauceCountsFromSelection,
} from "@/lib/menuItemCard/cartLabelUtils";
import { getSelectedIngredientCountsFromCustomizations } from "@/lib/menuItemCard/ingredientCountCustomization";
import { getCustomizationLabels } from "@/lib/cart/customizationLabels";
import { getCartItemVariantId } from "@/lib/cart/itemAccessors";
import type { ComboMealConfig } from "@/types/menu";
import { NO_DRINK_OPTION, NO_SIDE_OPTION } from "@/lib/comboMeals";
import { getDefaultVariantId } from "@/lib/menuItemCalculations";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";

// Lowest-calorie real choice (never "No side"/"No drink"), so a combo starts with a full picture.
function lightestId(options: MenuItem[], noneId: string): string | undefined {
  const calories = (option: MenuItem) =>
    resolveMenuItemVariantNutrition(option, option.variants?.find((v) => v.id === getDefaultVariantId(option))).calories;
  const lightest = options
    .filter((option) => (option.id ?? option.name) !== noneId && typeof calories(option) === "number")
    .sort((a, b) => (calories(a) ?? 0) - (calories(b) ?? 0))[0];
  return lightest ? (lightest.id ?? lightest.name) : undefined;
}

type UseItemCustomizationStateParams = {
  item: MenuItem;
  addons?: ResolvedAddonGroups;
  ingredients?: IngredientItem[];
  menuItems?: MenuItem[];
  customizationRules?: RestaurantCustomizationRules;
  editingCartItem: CartItem | null;
  comboConfig?: ComboMealConfig;
  comboSides: MenuItem[];
  comboDrinks: MenuItem[];
  comboBundles?: MenuItem[];
  initialVariantId?: string;
  // iOS app: with no restaurant default side or drink, start on the lowest-calorie one.
  defaultToLightestSide?: boolean;
};

export function useItemCustomizationState({
  item,
  addons,
  ingredients,
  menuItems,
  customizationRules,
  editingCartItem,
  comboConfig,
  comboSides,
  comboDrinks,
  comboBundles = [],
  initialVariantId,
  defaultToLightestSide = false,
}: UseItemCustomizationStateParams) {
  const variants = item.variants?.length ? item.variants : null;
  const defaultVariantId = useMemo(() => {
    if (!variants) return "";
    if (item.defaultVariantId && variants.some((variant) => variant.id === item.defaultVariantId)) {
      return item.defaultVariantId;
    }
    return variants[0]?.id ?? "";
  }, [item.defaultVariantId, variants]);

  const parsedInitialComboCustomization = useMemo(
    () => parseComboCustomization(getCustomizationLabels(editingCartItem?.customizations)),
    [editingCartItem?.customizations]
  );
  const structuredComboSelections = useMemo(() => ({
    meal: editingCartItem?.customizations?.find((entry) => entry.kind === "combo" && entry.comboRole === "meal"),
    side: editingCartItem?.customizations?.find((entry) => entry.kind === "combo" && entry.comboRole === "side"),
    drink: editingCartItem?.customizations?.find((entry) => entry.kind === "combo" && entry.comboRole === "drink"),
    bundle: editingCartItem?.customizations?.find((entry) => entry.kind === "combo" && Boolean(entry.bundleId)),
  }), [editingCartItem?.customizations]);

  const [selectedVariantId, setSelectedVariantId] = useState(
    editingCartItem
      ? getCartItemVariantId(editingCartItem) ?? defaultVariantId
      : variants?.some((variant) => variant.id === initialVariantId)
        ? initialVariantId ?? defaultVariantId
        : defaultVariantId
  );
  const [quantity, setQuantity] = useState(editingCartItem && !cartItemPortion(editingCartItem) ? editingCartItem.quantity : 1);
  const [selectedAddons, setSelectedAddons] = useState<Partial<Record<string, MenuItem>>>(() =>
    getSelectedAddonsFromSelection(item, addons, editingCartItem?.selection)
  );
  const [selectedSauceCounts, setSelectedSauceCounts] = useState<Record<string, number>>(() =>
    getSelectedSauceCountsFromSelection(item, addons, editingCartItem?.selection)
  );

  const resolvedIngredients = useMemo(
    () => resolvePanelIngredients(item, ingredients, addons, menuItems ?? [], variants, selectedVariantId, customizationRules),
    [addons, customizationRules, ingredients, item, menuItems, selectedVariantId, variants]
  );

  const [selectedIngredientCounts, setSelectedIngredientCounts] = useState<Record<string, number>>(() =>
    getSelectedIngredientCountsFromCustomizations(
      resolvedIngredients,
      getCustomizationLabels(editingCartItem?.customizations),
      editingCartItem?.customizations,
    )
  );

  const [comboType, setComboType] = useState<"just-item" | "combo-meal">(
    structuredComboSelections.meal ? "combo-meal" : parsedInitialComboCustomization.comboType,
  );
  const [selectedComboSideId, setSelectedComboSideId] = useState<string | undefined>(() => {
    const side = comboSides.find((option) =>
      option.id === structuredComboSelections.side?.itemId || option.name === parsedInitialComboCustomization.sideName
    );
    if (side) return side.id ?? side.name;
    return comboConfig?.defaultSideId ?? (defaultToLightestSide && !editingCartItem ? lightestId(comboSides, NO_SIDE_OPTION.id) : undefined);
  });
  const [selectedComboDrinkId, setSelectedComboDrinkId] = useState<string | undefined>(() => {
    const drink = comboDrinks.find((option) =>
      option.id === structuredComboSelections.drink?.itemId || option.name === parsedInitialComboCustomization.drinkName
    );
    if (drink) return drink.id ?? drink.name;
    return comboConfig?.defaultDrinkId ?? (defaultToLightestSide && !editingCartItem ? lightestId(comboDrinks, NO_DRINK_OPTION.id) : undefined);
  });
  const [selectedComboSideVariantId, setSelectedComboSideVariantId] = useState<string | undefined>(() => {
    const side = comboSides.find((option) =>
      option.id === structuredComboSelections.side?.itemId || option.name === parsedInitialComboCustomization.sideName
    );
    return side?.variants?.find((variant) =>
      variant.id === structuredComboSelections.side?.variantId || variant.label === parsedInitialComboCustomization.sideVariantLabel
    )?.id;
  });
  const [selectedComboDrinkVariantId, setSelectedComboDrinkVariantId] = useState<string | undefined>(() => {
    const drink = comboDrinks.find((option) =>
      option.id === structuredComboSelections.drink?.itemId || option.name === parsedInitialComboCustomization.drinkName
    );
    return drink?.variants?.find((variant) =>
      variant.id === structuredComboSelections.drink?.variantId || variant.label === parsedInitialComboCustomization.drinkVariantLabel
    )?.id;
  });
  const [selectedComboBundleId, setSelectedComboBundleId] = useState<string | undefined>(() =>
    comboBundles.some((bundle) => bundle.id === structuredComboSelections.bundle?.bundleId)
      ? structuredComboSelections.bundle?.bundleId
      : comboConfig?.defaultBundleId
  );

  return {
    variants,
    defaultVariantId,
    parsedInitialComboCustomization,
    selectedVariantId,
    setSelectedVariantId,
    quantity,
    setQuantity,
    selectedAddons,
    setSelectedAddons,
    selectedSauceCounts,
    setSelectedSauceCounts,
    resolvedIngredients,
    selectedIngredientCounts,
    setSelectedIngredientCounts,
    comboType,
    setComboType,
    selectedComboSideId,
    setSelectedComboSideId,
    selectedComboDrinkId,
    setSelectedComboDrinkId,
    selectedComboSideVariantId,
    setSelectedComboSideVariantId,
    selectedComboDrinkVariantId,
    setSelectedComboDrinkVariantId,
    selectedComboBundleId,
    setSelectedComboBundleId,
  };
}
