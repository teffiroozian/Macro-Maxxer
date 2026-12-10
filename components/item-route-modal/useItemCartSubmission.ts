"use client";

import { useCallback, useMemo } from "react";
import type { IngredientItem, ItemVariant, MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import type { CartCustomization, CartItem, CartSelectionOption, CartSlicePortion } from "@/types/cart";
import { useCart } from "@/stores/cartStore";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { customizationsFromLabels } from "@/lib/cart/customizationLabels";
import {
  buildComboCustomizations,
  buildStandardCartItemPayload,
} from "@/lib/cart/standardItemConfiguration";
import {
  createChipotleCartItemPayload,
  resolveChipotleStandardItemSelection,
  type ChipotleCartSubmissionState,
} from "@/lib/restaurantBuilders/chipotle/cartAdapter";

type CartSubmissionStandardState = {
  selectedVariant?: ItemVariant;
  optionSelections?: CartSelectionOption[];
  selectedIngredientCustomizations: string[];
  ingredientCartCustomizations?: CartCustomization[];
  nutritionPerItem: Nutrition;
  // Part of a pizza (nutritionPerItem is already that share) and whether the total is our estimate.
  portion?: CartSlicePortion;
  nutritionEstimated?: boolean;
  combo: Parameters<typeof buildComboCustomizations>[0];
};

export function useItemCartSubmission({
  restaurantId,
  item,
  ingredients,
  quantity,
  editingCartItem,
  onUpdateItem,
  standard,
  chipotle,
  onAfterSubmit,
  canSubmit = true,
}: {
  restaurantId: string;
  item: MenuItem;
  ingredients?: IngredientItem[];
  quantity: number;
  editingCartItem: CartItem | null;
  // Saves edits somewhere other than the cart (a saved item).
  onUpdateItem?: (updates: Partial<Omit<CartItem, "id" | "restaurantId">>) => void;
  standard: CartSubmissionStandardState;
  chipotle: ChipotleCartSubmissionState;
  onAfterSubmit: () => void;
  canSubmit?: boolean;
}) {
  const { updateItem } = useCart();
  const { requestAddItem } = useCartAddConfirmation();
  const isEditing = Boolean(editingCartItem);
  const submitButtonLabel = isEditing ? "Update" : "Add to Meal";

  // Shared by both submitCartItem (closes the modal) and saveChangesInPlace
  // (keeps it open, for the Customize → Save Changes → updated Preview
  // flow) — builds the right payload for whichever item type this is and
  // writes it to the cart store, without any closing/navigation behavior of
  // its own.
  const commitCartItem = useCallback(() => {
    if (!canSubmit) return;
    if (chipotle.isPrebuiltBuilderItem) {
      const payload = createChipotleCartItemPayload({ item, quantity, chipotle });

      if (editingCartItem) {
        if (onUpdateItem) onUpdateItem(payload);
        else updateItem(editingCartItem.id, payload);
        return;
      }

      requestAddItem({
        id: crypto.randomUUID(),
        restaurantId,
        itemId: item.id ?? item.name,
        ...payload,
      });
      return;
    }

    // Combo side/drink customizations are built directly from the resolved
    // MenuItem/ItemVariant (buildComboCustomizations) rather than round-tripped
    // through a display label + customizationFromLabel — that round-trip
    // loses the real itemId/variantId for any catalog item whose name
    // contains parentheses (e.g. Chick-fil-A's Sunjoy drinks), which broke
    // the cart Preview modal's image/nutrition resolution for those items.
    const comboCustomizations = buildComboCustomizations(standard.combo);
    const ingredientCustomizations = standard.ingredientCartCustomizations
      ?? customizationsFromLabels(standard.selectedIngredientCustomizations)
      ?? [];
    const customizations = [...ingredientCustomizations, ...comboCustomizations];
    const standardPayload = buildStandardCartItemPayload({
      item,
      selectedVariant: standard.selectedVariant,
      quantity,
      customizations: customizations.length > 0 ? customizations : undefined,
      optionSelections: standard.optionSelections,
      nutritionPerItem: standard.nutritionPerItem,
    });
    const canonicalItemId =
      standard.selectedVariant?.canonicalItemId ?? item.id ?? item.name;
    const selection = resolveChipotleStandardItemSelection({
      item,
      restaurantId,
      ingredients,
      fallbackSelection: standardPayload.selection,
      editingSelection: editingCartItem?.selection,
    });
    const nextCartItemPayload = {
      ...standardPayload,
      itemId: canonicalItemId,
      selection: selection.type === "standard"
        ? { ...selection, portion: standard.portion, nutritionEstimated: standard.nutritionEstimated || undefined }
        : selection,
    };

    if (editingCartItem) {
      if (onUpdateItem) onUpdateItem(nextCartItemPayload);
      else updateItem(editingCartItem.id, nextCartItemPayload);
      return;
    }

    requestAddItem({
      id: crypto.randomUUID(),
      restaurantId,
      ...nextCartItemPayload,
    });
  }, [
    requestAddItem,
    chipotle,
    canSubmit,
    editingCartItem,
    ingredients,
    item,
    onUpdateItem,
    quantity,
    restaurantId,
    standard,
    updateItem,
  ]);

  // Add-to-cart / Done-from-preview / preset-review path: closes the modal
  // first (so a toast/confirmation isn't hidden behind it), then commits on
  // the next tick.
  const submitCartItem = useCallback(() => {
    if (!canSubmit) return;
    onAfterSubmit();
    window.setTimeout(commitCartItem, 0);
  }, [canSubmit, commitCartItem, onAfterSubmit]);

  // Customize → Save Changes path for an item already in the cart: commits
  // immediately and leaves the modal open — the caller is responsible for
  // switching back to the Preview state so the just-saved item is what
  // renders there.
  const saveChangesInPlace = useCallback(() => {
    if (!canSubmit) return;
    commitCartItem();
  }, [canSubmit, commitCartItem]);

  return useMemo(
    () => ({
      isEditing,
      submitButtonLabel,
      submitCartItem,
      saveChangesInPlace,
    }),
    [isEditing, submitButtonLabel, submitCartItem, saveChangesInPlace]
  );
}
