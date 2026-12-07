import type { CoreMacros, Nutrition } from "@/types/nutrition";
import type { SavedOrdering } from "@/types/ordering";
import type { ItemImagePresentation } from "@/types/menu";

export type CartMacros = CoreMacros;

export type CartComboRole =
  | "meal"
  | "included-entree"
  | "included-side"
  | "included-drink"
  | "included-dessert"
  | "non-nutrition"
  | "size"
  | "side"
  | "drink";

// common portion values we expect
export type CartBuildIngredientPortion = "light" | "normal" | "extra";

// one ingredient selected inside a build-your-own cart item
export type CartBuildIngredient = {
  id: string;
  quantity: number;
  portion?: CartBuildIngredientPortion;
  variantId?: string;
  label?: string;
  categoryId?: string;
};

// full saved build-your-own configuration
export type CartBuildConfiguration = {
  baseItemId?: string | null;
  baseItemLabel?: string;
  variantId?: string;
  label?: string;
  categoryId?: string;
  ingredients: CartBuildIngredient[];
  options?: Record<string, string | number | boolean | null | undefined>;
};

// standard item selection
export type CartSelectionOption = {
  optionId?: string;
  itemId?: string;
  label: string;
  quantity?: number;
};

export type CartCustomization = {
  // Structured customization data is the cart source of truth. Generate labels for display instead of using strings for logic.
  action: "add" | "remove" | "extra" | "light" | "swap";
  kind?: "ingredient" | "combo";
  ingredientId?: string;
  ingredientLabel?: string;
  fromIngredientId?: string;
  fromIngredientLabel?: string;
  toIngredientId?: string;
  toIngredientLabel?: string;
  quantity?: number;
  // Picked as None / Easy (Light) / Regular / Extra, so a double reads "Extra", as on its chip.
  portion?: boolean;
  comboRole?: CartComboRole;
  bundleId?: string;
  orderingGroupId?: string;
  orderingOptionId?: string;
  itemId?: string;
  itemLabel?: string;
  variantId?: string;
  variantLabel?: string;
  nutritionSnapshot?: Nutrition;
};

// Part of a pizza: nutritionPerItem is already this share of the whole.
export type CartSlicePortion = { slices: number; of: number };

export type StandardCartSelection = {
  nutritionEstimated?: boolean;
  portion?: CartSlicePortion;
  type: "standard";
  variantId?: string;
  variantLabel?: string;
  optionSelections?: CartSelectionOption[];
  ordering?: SavedOrdering;
};

// build-your-own item selection
export type BuildYourOwnCartSelection = {
  type: "build-your-own";
  buildConfiguration: CartBuildConfiguration;
};

// cart selection can be either a standard or a build-your-own item
export type CartSelection = StandardCartSelection | BuildYourOwnCartSelection;

// one item that the user added to the cart
export type CartItem = {
  id: string;
  restaurantId: string;
  itemId: string;
  name: string;
  image: string;
  imagePresentation?: ItemImagePresentation;
  // Convenience mirror for legacy callers; standard item variant source of truth is selection.variantId.
  variantId?: string;
  // Structured customization data. Keep top-level until combo/ingredient customization data is fully folded into selection.
  customizations?: CartCustomization[];
  quantity: number;
  // Convenience/legacy fallback macro subset. nutritionPerItem is the source of truth;
  // derive display macros through getCartItemCoreMacros for new reads.
  macrosPerItem: CartMacros;
  nutritionPerItem: Nutrition;
  selection: CartSelection;
};

// full state of the cart store
export type CartState = {
  items: CartItem[];
  lastAddedItemId: string | null;
  lastAddedAt: number | null;
  lastAddedEventId: number | null;
  lastAddedPreviewDismissedEventId: number | null;
};
