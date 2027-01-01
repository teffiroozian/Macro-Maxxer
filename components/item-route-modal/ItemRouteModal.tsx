"use client";
import { recordView } from "@/lib/history/browsingHistory";

import { getDisplayVariantLabel } from "@/lib/menuItemCard/titlePresentation";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolvePanelIngredientTabs } from "@/lib/itemDetails/ingredientResolution";
import { ingredientResets } from "@/components/native/item/nativeItemModel";
import { resolveReadyMadeBuild } from "@/lib/restaurantImports/readyMadeBuilds";
import { countToppings, estimateFor, openedPortion, partialPortion, portionFactor, scaleNutrition, sliceCountOf } from "@/lib/pizzaPortions";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, Pencil, Utensils, X } from "lucide-react";
import ItemDetailsPanel, {
    ITEM_DETAILS_SECTION_IDS,
    ProductOptionsSection,
} from "@/components/ItemDetailsPanel";
import PresetBuildReview from "@/components/item-route-modal/PresetBuildReview";
import CartItemPreviewContent from "@/components/item-route-modal/CartItemPreviewContent";
import ComparativeLabelBadge from "@/components/menu-item-card/ComparativeLabelBadge";
import MenuItemTitle from "@/components/menu-item-card/MenuItemTitle";
import { computeComparativeLabels } from "@/lib/menuSections/comparativeLabels";
import MacroStat from "@/components/nutrition/MacroStat";
import MenuSections from "@/components/MenuSections";
import NutritionFactsPanel from "@/components/nutrition/NutritionFactsPanel";
import SelectedIngredientsReviewCard from "@/components/item-route-modal/SelectedIngredientsReviewCard";
import { NutritionDetailsGrid } from "@/components/item-route-modal/SelectionSummaryPanels";
import ItemModalStickyFooter from "@/components/item-route-modal/ItemModalStickyFooter";
import NativeItemDetails from "@/components/native/item/NativeItemDetails";
import type {
    MenuItem,
    ResolvedAddonGroup,
    ResolvedAddonGroups,
    IngredientItem,
    RestaurantCustomizationRules,
} from "@/types/menu";
import type { RestaurantBuilderConfig } from "@/types/builder";
import type { CartItem } from "@/types/cart";
import type { Nutrition } from "@/types/nutrition";
import { buildStructuredOptionSelections } from "@/lib/menuItemCard/cartLabelUtils";
import { getDefaultVariantId } from "@/lib/menuItemCalculations";
import { NO_DRINK_OPTION } from "@/lib/comboMeals";
import NativeBundleDetails from "@/components/native/item/NativeBundleDetails";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import {
    resolveJustItemIcon,
    resolveJustItemLabel,
} from "@/lib/restaurantRules/chickfila";
import {
    buildHighProteinBuildConfiguration,
    isChipotleEditablePresetBuildItem,
    isChipotleHighProteinPresetMealArtwork,
} from "@/lib/restaurantBuilders/chipotle/highProtein";
import {
    getChipotlePortionModeOptions,
    getIngredientCategoryMaxSelections,
    getProteinBadgeLabel,
    getProteinMultiplier,
    getProteinPortionModeLabel,
    getSplitPortionLabel,
    getSplitPortionModeLabel,
    normalizeIngredientCategory,
    resolveIncludedIngredientIds,
    type ChipotleBuilderConfig,
    type ChipotlePortionModeOption,
    type ProteinPortionMode,
    type SplitPortionMode,
} from "@/lib/restaurantBuilders/chipotle";
import { resolvePrimaryCategory } from "@/lib/ingredientTabs";
import { trackMenuItemView } from "@/lib/analytics";
import { resolveEffectiveIngredientNutrition } from "@/lib/ingredientNutrition";
import { resolveAddonGroupForAddon } from "@/lib/addonGroups";
import type { ChipotleBuildConfiguration } from "@/lib/restaurantBuilders/chipotle";
import { fromUniversalChipotleBuildConfiguration } from "@/lib/restaurantBuilders/chipotle/cartAdapter";
import { buildChipotleIngredientMenuItems } from "@/lib/restaurantBuilders/chipotle/ingredientMenuItems";
import { getIncludedIngredientIdsForChipotleBuild } from "@/lib/cart/buildItemAdapters";
import {
    calculateChipotleBuildNutrition,
    calculateChipotleIngredientNutritionById,
} from "@/lib/restaurantBuilders/chipotle/nutrition";
import { diffChipotleBuildConfigurations } from "@/lib/restaurantBuilders/chipotle/buildDiff";
import { SORT_OPTION_VALUES } from "@/lib/menuSections/sortOptions";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import { isBuildEntree } from "@/lib/restaurantBuilders/chipotle/orderingPlans";
import { slideForward } from "@/lib/native/pageTransition";
import {
    resolveIngredientRelationshipNutrition,
    resolveMenuItemVariantNutrition,
} from "@/lib/nutrition";
import {
    buildIngredientCustomizationLabels,
    buildIngredientCustomizations,
    calculateStandardItemNutrition,
    resolveActiveAddons,
    resolveSelectedSauceOptions,
    resolveStandardComboSelection,
    resolveStandardIngredientCounts,
} from "@/lib/cart/standardItemConfiguration";
import {
    calculateAddonTotals,
    calculateFullComboNutritionTotals,
    calculateIngredientCountTotals,
} from "@/lib/menuItemCard/totals";
import {
    comboMealSizeFromSideVariant,
    isComboMealSelectionComplete,
    isComboMealEligible,
    resolveComboBundleOptions,
    resolveComboChoiceVariantId,
    resolveComboDrinkOptions,
    resolveComboMealConfig,
    resolveComboSideOptions,
} from "@/lib/comboMeals";
import { useItemCustomizationState } from "./useItemCustomizationState";
import { useItemCartSubmission } from "./useItemCartSubmission";
import { useCart } from "@/stores/cartStore";
import { getCartItemVariantId } from "@/lib/cart/itemAccessors";
import { getRestaurantImagePresentation } from "@/lib/restaurantPresentation";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import SegmentedControl from "@/components/ui/SegmentedControl";
import AppIconButton from "@/components/ui/AppIconButton";
import { useSheetLayer } from "@/hooks/useSheetLayer";
import { areRequiredIngredientSelectionsComplete, incrementIngredientCountWithinCategoryLimit } from "@/lib/menuItemCard/ingredientCountCustomization";

const emptyAddon: MenuItem = {
    id: "none",
    name: "None",
    nutrition: { calories: 0, protein: 0, carbs: 0, totalFat: 0 },
    image: "none",
    categories: [],
    servingType: "addon",
    defaultOrder: 0,
};

const maxSauceSelections = 5;

// Sums only the selections that belong to one addon group, so a group with
// its own official `maxPerItem` (e.g. Chick-fil-A's individual sauces vs.
// condiments) is capped independently rather than sharing one global total
// with every other addon group on the item.
function sumSauceSelectionsInGroup(
    counts: Record<string, number>,
    group: ResolvedAddonGroup | undefined,
) {
    if (!group) {
        return Object.values(counts).reduce((sum, count) => sum + count, 0);
    }
    return group.items.reduce(
        (sum, item) => sum + (counts[item.name] ?? 0),
        0,
    );
}

// Scroll-target id shared between the Overview "Included in this Build"
// cards (which set it via getItemDomId below) and the Customize-state
// MenuSections instances that actually render the ingredient tile.
function chipotleIngredientDomId(ingredientId: string) {
    return `chipotle-ingredient-${ingredientId}`;
}

// Current-value shortcut for the Portion/Order Type segmented controls,
// shown in the Preview/Overview state instead of the full editable
// selector — same label treatment, and still shows only the current value
// (never the alternatives, never the selector's green selected-state
// look), but is a real button: clicking it jumps straight into Customize
// mode, scrolled to that exact control, the same way clicking a Side/Drink/
// Dressings/Dipping Sauces card does.
// A read-only preview chip for a configuration value (Portion, Order Type,
// ...) that opens the Customize flow when clicked — not an inline dropdown,
// so it deliberately looks like an editable value (current value + a small
// pencil icon) rather than a select control (no chevron).
function PreviewControlShortcut({
    label,
    value,
    onClick,
}: {
    label: string;
    value: string;
    onClick?: () => void;
}) {
    return (
        <div className="min-w-0">
            <p className="text-label text-slate-400">
                {label}
            </p>
            <button
                type="button"
                onClick={onClick}
                aria-label={`Edit ${label}`}
                className="mt-1.5 inline-flex h-10 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-black/15 dark:border-control bg-slate-50 dark:bg-surface-subtle px-4 text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition hover:border-black/25 dark:hover:border-control hover:bg-slate-100 dark:hover:bg-surface-hover active:bg-slate-200 dark:active:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:text-sm"
            >
                <span className="truncate">{value}</span>
                <Pencil className="h-3 w-3 shrink-0 text-slate-400" strokeWidth={2.5} />
            </button>
        </div>
    );
}

export default function ItemRouteModal({
    restaurantId,
    restaurantName,
    restaurantPath,
    item,
    addons,
    ingredients,
    menuItems,
    customizationRules,
    builderConfig,
    closeBehavior = "back",
    onClose,
    editCartItemId: editCartItemIdProp,
    savedItem,
    initialScrollSectionId,
    initialMode,
    initialVariantId,
}: {
    restaurantId: string;
    restaurantName: string;
    restaurantPath: string;
    item: MenuItem;
    addons?: ResolvedAddonGroups;
    ingredients?: IngredientItem[];
    menuItems?: MenuItem[];
    customizationRules?: RestaurantCustomizationRules;
    builderConfig?: RestaurantBuilderConfig;
    closeBehavior?: "back" | "replace" | "local";
    onClose?: () => void;
    editCartItemId?: string | null;
    // Edits an item kept outside the cart (native Saved page). Takes the
    // place of the cart lookup, and changes go to its own handler.
    savedItem?: {
        item: CartItem;
        onUpdate: (updates: Partial<Omit<CartItem, "id" | "restaurantId">>) => void;
    };
    // Cart page "jump straight to this section" shortcut (Side/Drink arrow,
    // Customizations arrow) — scrolls to the matching standard-item section
    // once on mount. No effect on the Chipotle build-your-own path, which has
    // its own scroll-to-ingredient mechanism (chipotleCustomizeScrollTargetId).
    initialScrollSectionId?: keyof typeof ITEM_DETAILS_SECTION_IDS | null;
    // Cart page's Preview-vs-Edit entry point: card body click opens the
    // read-only Preview overview, the pencil button opens straight into the
    // relevant edit view. Only meaningful when editCartItemId resolves to a
    // real cart item — irrelevant to the "add a new item" flow other callers
    // use, so it's optional and defaults to jumping straight to edit there.
    initialMode?: "preview" | "edit";
    // Used only by safe legacy item-route resolution when an old logical
    // family encoded its size/flavor as a variant identity.
    initialVariantId?: string;
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const editCartItemId =
        editCartItemIdProp ?? searchParams.get("editCartItem");
    const { items, removeItem } = useCart();
    const savedCartItem = savedItem?.item;
    const editingCartItem = useMemo(() => {
        if (savedCartItem) return savedCartItem;
        if (!editCartItemId) return null;

        return (
            items.find(
                (cartItem) =>
                    cartItem.id === editCartItemId &&
                    cartItem.restaurantId === restaurantId &&
                    cartItem.itemId === (item.id ?? item.name),
            ) ?? null
        );
    }, [editCartItemId, item.id, item.name, items, restaurantId, savedCartItem]);

    useEffect(() => {
        if (IS_CAPACITOR_BUILD) recordView({ restaurantId, kind: "menu-item", refId: item.id });
        trackMenuItemView({
            restaurantId,
            restaurantName,
            itemId: item.id ?? item.name,
            itemName: item.name,
            category: resolvePrimaryCategory(item.categories),
        });
        // Fires once per distinct item shown in this modal/route — deps are
        // limited to the item's identity so customization state changes
        // (variant/addon/ingredient selections) don't refire it.
    }, [restaurantId, restaurantName, item.id, item.name, item.categories]);

    const initialComboVariantId = (editingCartItem ? getCartItemVariantId(editingCartItem) : undefined) ?? initialVariantId ?? item.defaultVariantId;
    const initialComboConfig = useMemo(
        () => resolveComboMealConfig(restaurantId, item, menuItems, initialComboVariantId),
        [initialComboVariantId, item, menuItems, restaurantId],
    );
    const initialComboSides = useMemo(
        () => resolveComboSideOptions(restaurantId, item, menuItems, initialComboVariantId),
        [initialComboVariantId, item, menuItems, restaurantId],
    );
    const initialComboDrinks = useMemo(
        () => resolveComboDrinkOptions(restaurantId, item, menuItems, initialComboVariantId),
        [initialComboVariantId, item, menuItems, restaurantId],
    );
    const initialComboBundles = useMemo(
        () => resolveComboBundleOptions(restaurantId, item, menuItems, initialComboVariantId),
        [initialComboVariantId, item, menuItems, restaurantId],
    );
    const {
        variants,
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
    } = useItemCustomizationState({
        item,
        addons,
        ingredients,
        menuItems,
        customizationRules,
        editingCartItem,
        comboConfig: initialComboConfig,
        comboSides: initialComboSides,
        comboDrinks: initialComboDrinks,
        comboBundles: initialComboBundles,
        initialVariantId,
        defaultToLightestSide: IS_CAPACITOR_BUILD,
    });
    const comboConfig = useMemo(
        () => resolveComboMealConfig(restaurantId, item, menuItems, selectedVariantId),
        [item, menuItems, restaurantId, selectedVariantId],
    );
    const comboSides = useMemo(
        () => resolveComboSideOptions(restaurantId, item, menuItems, selectedVariantId),
        [item, menuItems, restaurantId, selectedVariantId],
    );
    const comboDrinks = useMemo(
        () => resolveComboDrinkOptions(restaurantId, item, menuItems, selectedVariantId),
        [item, menuItems, restaurantId, selectedVariantId],
    );
    const comboBundles = useMemo(
        () => resolveComboBundleOptions(restaurantId, item, menuItems, selectedVariantId),
        [item, menuItems, restaurantId, selectedVariantId],
    );
    useEffect(() => {
        if (!comboConfig?.bundleOptions?.some((option) => option.id === selectedComboBundleId)) {
            setSelectedComboBundleId(comboConfig?.defaultBundleId);
        }
    }, [comboConfig, selectedComboBundleId, setSelectedComboBundleId]);
    const selectedVariant = variants?.find(
        (variant) => variant.id === selectedVariantId,
    );
    const selectedItemImage = selectedVariant?.image || item.image;
    const { requestAddItem: requestAddBundle } = useCartAddConfirmation();
    const comparativeLabel = useMemo(
        () =>
            menuItems && menuItems.length > 0
                ? computeComparativeLabels(menuItems).get(
                      item.id ?? item.name,
                  )
                : undefined,
        [menuItems, item],
    );
    const baseNutrition = resolveMenuItemVariantNutrition(
        item,
        selectedVariant,
    );
    const isChipotlePrebuiltBuilderItem = isChipotleEditablePresetBuildItem(
        item,
        restaurantId,
    );
    // Narrower than isChipotlePrebuiltBuilderItem above (which gates
    // editability, not imagery): this is only about which items carry the
    // wide 3:2 editorial preset-meal photography, so it also matches the
    // "Preconfigured Meals" cards that have no editable ingredient list.
    const isChipotlePresetMealArtwork = isChipotleHighProteinPresetMealArtwork(
        item,
        restaurantId,
    );
    const imagePresentation = getRestaurantImagePresentation(restaurantId);
    const canCustomizeViaBuildPage =
        isChipotlePrebuiltBuilderItem && Boolean(editingCartItem);
    // Fully-custom Build Your Own cart items have no in-modal edit view (the
    // ingredient-category builder lives on the full restaurant build page) —
    // for these the cart Preview's only "Customize" action is a route out to
    // that page, so the modal never enters an internal edit stage for them.
    const isBuildYourOwnCartItem =
        editingCartItem?.selection.type === "build-your-own";
    // A from-scratch build (not one of the catalog High Protein presets) —
    // these have no "original" to diff/reset against, but otherwise share
    // every bit of the preset review/customize machinery below, since both
    // are ultimately just selectedChipotleIngredientItems hydrated from a
    // CartBuildConfiguration.
    const isTrueBuildYourOwnCartItem =
        isBuildYourOwnCartItem && !isChipotlePrebuiltBuilderItem;
    const usesChipotleBuildReview =
        isChipotlePrebuiltBuilderItem || isTrueBuildYourOwnCartItem;
    const editingBuildConfiguration =
        editingCartItem?.selection.type === "build-your-own"
            ? editingCartItem.selection.buildConfiguration
            : undefined;
    const chipotleBuildConfiguration =
        useMemo<ChipotleBuildConfiguration>(() => {
            if (editingBuildConfiguration) {
                return fromUniversalChipotleBuildConfiguration(
                    editingBuildConfiguration,
                );
            }

            const highProteinConfiguration = buildHighProteinBuildConfiguration(
                item,
                ingredients,
            );
            if (highProteinConfiguration) {
                return highProteinConfiguration;
            }

            return {
                selectedEntree: null,
                selectedIngredientItems: {},
                selectedIngredientVariantIds: {},
                proteinPortionMode: "normal",
                splitPortionModeById: {},
                selectedTacoShell: "crispy",
                selectedTacoCount: 1,
                selectedKidsMeal: "build-your-own",
            };
        }, [editingBuildConfiguration, ingredients, item]);
    // Always the factory preset — unlike chipotleBuildConfiguration above,
    // this never reflects an editing cart item's saved customization. It's
    // the permanent baseline "Base Nutrition" and the Customize (n) / Added
    // / Modified / Reset to Original comparisons are measured against.
    const originalPresetBuildConfiguration =
        useMemo<ChipotleBuildConfiguration>(
            () => buildHighProteinBuildConfiguration(item, ingredients),
            [item, ingredients],
        );
    const isChipotleTacoItem =
        chipotleBuildConfiguration.selectedEntree === "tacos";
    const chipotleBuilderConfig =
        restaurantId === "chipotle"
            ? (builderConfig as ChipotleBuilderConfig | undefined)
            : undefined;
    const chipotleIncludedIngredientIds = useMemo(
        () =>
            resolveIncludedIngredientIds({
                selectedEntree: chipotleBuildConfiguration.selectedEntree,
                selectedKidsMeal: chipotleBuildConfiguration.selectedKidsMeal,
                selectedTacoShell: chipotleBuildConfiguration.selectedTacoShell,
                selectedTacoCount: chipotleBuildConfiguration.selectedTacoCount,
                builderConfig: chipotleBuilderConfig,
            }),
        [chipotleBuildConfiguration, chipotleBuilderConfig],
    );
    const chipotleAllIngredientMenuItems = useMemo<MenuItem[]>(() => {
        // buildChipotleIngredientMenuItems assumes Chipotle's ingredient
        // shape/categories and throws if an ingredient it processes has no
        // resolvable nutrition (see resolveEffectiveIngredientNutrition
        // callers in ingredientMenuItems.ts). `ingredients` here is whatever
        // the current restaurant's catalog provides (e.g. Chick-fil-A
        // modifiers like cfa-modifier-1000019), so this must never run for a
        // non-Chipotle item — there's nothing for it to build anyway.
        if (restaurantId !== "chipotle") return [];

        return buildChipotleIngredientMenuItems({
            restaurantId,
            ingredients: ingredients ?? [],
            selectedEntree: chipotleBuildConfiguration.selectedEntree,
            selectedTacoCount:
                chipotleBuildConfiguration.selectedTacoCount === 1 ? 1 : 3,
            selectedKidsMeal: chipotleBuildConfiguration.selectedKidsMeal,
            selectedIncludedIngredientIds: chipotleIncludedIngredientIds,
            tacoShellIngredientIds:
                chipotleBuilderConfig?.chipotle?.tacoShellIngredientIds ?? [],
            getIngredientPortionMultiplier: () => 1,
            getSelectedIngredientPortionMultiplier: () => 1,
            builderConfig: chipotleBuilderConfig,
        });
    }, [
        chipotleBuildConfiguration.selectedEntree,
        chipotleBuildConfiguration.selectedKidsMeal,
        chipotleBuildConfiguration.selectedTacoCount,
        chipotleBuilderConfig,
        chipotleIncludedIngredientIds,
        ingredients,
        restaurantId,
    ]);
    const chipotleIngredientById = useMemo(
        () => {
            const ingredientById = new Map(
                chipotleAllIngredientMenuItems.map((ingredientItem) => [
                    ingredientItem.id ?? ingredientItem.name,
                    ingredientItem,
                ]),
            );

            // A preset recipe can contain a preset-only component that is
            // not a general customization option for its entree. Keep those
            // records available for state hydration, diffing, and nutrition,
            // without adding them to chipotleAllIngredientMenuItems (the
            // actual Customize option list).
            const selectedIds = new Set([
                ...Object.keys(
                    chipotleBuildConfiguration.selectedIngredientItems ?? {},
                ),
                ...Object.keys(
                    originalPresetBuildConfiguration.selectedIngredientItems ?? {},
                ),
            ]);
            (ingredients ?? []).forEach((ingredient) => {
                if (!selectedIds.has(ingredient.id) || ingredientById.has(ingredient.id)) {
                    return;
                }
                const nutrition = resolveEffectiveIngredientNutrition(ingredient);
                if (!nutrition) return;
                ingredientById.set(ingredient.id, {
                    id: ingredient.id,
                    name: ingredient.name,
                    image: ingredient.image ?? "",
                    categories: ingredient.categories,
                    servingType: "addon",
                    nutrition,
                    variants: ingredient.variants,
                    defaultVariantId: ingredient.defaultVariantId,
                    defaultOrder: ingredient.defaultOrder,
                });
            });
            return ingredientById;
        },
        [
            chipotleAllIngredientMenuItems,
            chipotleBuildConfiguration.selectedIngredientItems,
            ingredients,
            originalPresetBuildConfiguration.selectedIngredientItems,
        ],
    );
    const chipotleIngredientMenuItems = useMemo(
        () =>
            chipotleAllIngredientMenuItems.filter(
                (ingredientItem) =>
                    normalizeIngredientCategory(
                        resolvePrimaryCategory(ingredientItem.categories),
                    ) !== "included ingredients",
            ),
        [chipotleAllIngredientMenuItems],
    );
    const chipotleIncludedIngredientMenuItems = useMemo(
        () =>
            chipotleAllIngredientMenuItems.filter(
                (ingredientItem) =>
                    normalizeIngredientCategory(
                        resolvePrimaryCategory(ingredientItem.categories),
                    ) === "included ingredients",
            ),
        [chipotleAllIngredientMenuItems],
    );
    // Shared derivation from a ChipotleBuildConfiguration to the modal's
    // live selection-state shape — used both to seed initial state (from
    // whatever build is already active, factory or edited-cart) and to
    // implement "Reset to Original" (from the factory preset specifically).
    const deriveChipotleSelectionState = useCallback(
        (buildConfiguration: ChipotleBuildConfiguration) => {
            const nextSelectedItems: Record<
                string,
                { item: MenuItem; quantity: number }
            > = {};
            const nextSplitModesById: Record<string, SplitPortionMode> = {
                ...(buildConfiguration?.splitPortionModeById ?? {}),
            };

            Object.entries(
                buildConfiguration?.selectedIngredientItems ?? {},
            ).forEach(([ingredientId, selectedEntry]) => {
                const ingredient = chipotleIngredientById.get(ingredientId);
                if (!ingredient || selectedEntry.quantity <= 0) return;

                const category = normalizeIngredientCategory(
                    resolvePrimaryCategory(ingredient.categories),
                );
                const rawQuantity = selectedEntry.quantity;

                if (category === "rice" || category === "beans" || category === "toppings") {
                    if (!(ingredientId in nextSplitModesById)) {
                        nextSplitModesById[ingredientId] =
                            rawQuantity <= 0.5
                                ? "light"
                                : rawQuantity >= 2
                                  ? "extra"
                                  : "normal";
                    }
                    nextSelectedItems[ingredientId] = {
                        item: ingredient,
                        quantity: 1,
                    };
                    return;
                }

                nextSelectedItems[ingredientId] = {
                    item: ingredient,
                    quantity: rawQuantity,
                };
            });

            const selectedTacoShellId = Object.keys(nextSelectedItems).find(
                (ingredientId) =>
                    ingredientId.toLowerCase().includes("tortilla") &&
                    ingredientId.toLowerCase().includes("taco"),
            );

            return {
                selectedItems: nextSelectedItems,
                proteinMode:
                    buildConfiguration?.proteinPortionMode ?? "normal",
                splitModesById: nextSplitModesById,
                selectedVariantIds:
                    buildConfiguration?.selectedIngredientVariantIds ?? {},
                selectedTacoCount: (buildConfiguration?.selectedTacoCount ===
                1
                    ? 1
                    : 3) as 1 | 3,
                selectedTacoShellId: selectedTacoShellId ?? "",
            };
        },
        [chipotleIngredientById],
    );
    const initialChipotleBuilderState = useMemo(
        () => deriveChipotleSelectionState(chipotleBuildConfiguration),
        [deriveChipotleSelectionState, chipotleBuildConfiguration],
    );
    const [
        selectedChipotleIngredientItems,
        setSelectedChipotleIngredientItems,
    ] = useState<Record<string, { item: MenuItem; quantity: number }>>(
        initialChipotleBuilderState.selectedItems,
    );
    const selectedChipotleIngredientVariantIds =
        initialChipotleBuilderState.selectedVariantIds;
    const [chipotleProteinPortionMode, setChipotleProteinPortionMode] =
        useState<ProteinPortionMode>(initialChipotleBuilderState.proteinMode);
    const [chipotleSplitPortionModeById, setChipotleSplitPortionModeById] =
        useState<Record<string, SplitPortionMode>>(
            initialChipotleBuilderState.splitModesById,
        );
    const [selectedChipotleTacoCount, setSelectedChipotleTacoCount] = useState<
        1 | 3
    >(initialChipotleBuilderState.selectedTacoCount);
    const [selectedChipotleTacoShellId, setSelectedChipotleTacoShellId] =
        useState<string>(initialChipotleBuilderState.selectedTacoShellId);
    const chipotleLockedIngredientIds = useMemo(() => {
        // Prefer the real entree from the cart item being edited (covers
        // burrito/quesadilla/salad/tacos/kids-meal) over guessing from the
        // catalog item id — for a from-scratch build that id is a synthetic
        // stand-in (e.g. "chipotle-build") and never matches, so this is
        // also just a more accurate source of truth for preset edits too.
        if (editingCartItem?.selection.type === "build-your-own") {
            return new Set(
                getIncludedIngredientIdsForChipotleBuild(
                    editingCartItem,
                    ingredients,
                ),
            );
        }
        return new Set(chipotleIncludedIngredientIds);
    }, [chipotleIncludedIngredientIds, editingCartItem, ingredients]);
    // Slice 10: prebuilt Chipotle items open on a read-only preset review by
    // default, with an explicit Customize action to reach the same
    // ingredient-picker experience Build Your Own uses. The cart's pencil
    // button (initialMode="edit") skips straight to Customize instead.
    const [chipotlePresetStage, setChipotlePresetStage] = useState<
        "review" | "customize"
    >(initialMode === "edit" ? "customize" : "review");
    // Customize edits a temporary draft: entering Customize snapshots
    // whatever build is currently live (the factory preset, or a build the
    // user already saved earlier), Cancel restores exactly that snapshot,
    // and Save just drops it so the live state becomes the new baseline.
    const chipotlePresetSnapshotRef = useRef<{
        selectedItems: Record<string, { item: MenuItem; quantity: number }>;
        proteinMode: ProteinPortionMode;
        splitModesById: Record<string, SplitPortionMode>;
        tacoCount: 1 | 3;
        tacoShellId: string;
    } | null>(null);
    const handleEnterChipotleCustomize = useCallback(() => {
        chipotlePresetSnapshotRef.current = {
            selectedItems: selectedChipotleIngredientItems,
            proteinMode: chipotleProteinPortionMode,
            splitModesById: chipotleSplitPortionModeById,
            tacoCount: selectedChipotleTacoCount,
            tacoShellId: selectedChipotleTacoShellId,
        };
        setChipotlePresetStage("customize");
    }, [
        selectedChipotleIngredientItems,
        chipotleProteinPortionMode,
        chipotleSplitPortionModeById,
        selectedChipotleTacoCount,
        selectedChipotleTacoShellId,
    ]);
    const handleSaveChipotleCustomize = useCallback(() => {
        chipotlePresetSnapshotRef.current = null;
        setChipotlePresetStage("review");
    }, []);
    const handleCancelChipotleCustomize = useCallback(() => {
        const snapshot = chipotlePresetSnapshotRef.current;
        if (snapshot) {
            setSelectedChipotleIngredientItems(snapshot.selectedItems);
            setChipotleProteinPortionMode(snapshot.proteinMode);
            setChipotleSplitPortionModeById(snapshot.splitModesById);
            setSelectedChipotleTacoCount(snapshot.tacoCount);
            setSelectedChipotleTacoShellId(snapshot.tacoShellId);
        }
        chipotlePresetSnapshotRef.current = null;
        setChipotlePresetStage("review");
    }, []);
    // Restores the saved build straight to the factory preset — distinct
    // from Customize's discard/cancel, this acts directly on the current
    // saved state (Overview only) rather than a Customize-session draft.
    const handleResetChipotleToOriginal = useCallback(() => {
        const derived = deriveChipotleSelectionState(
            originalPresetBuildConfiguration,
        );
        setSelectedChipotleIngredientItems(derived.selectedItems);
        setChipotleProteinPortionMode(derived.proteinMode);
        setChipotleSplitPortionModeById(derived.splitModesById);
        setSelectedChipotleTacoCount(derived.selectedTacoCount);
        setSelectedChipotleTacoShellId(derived.selectedTacoShellId);
    }, [deriveChipotleSelectionState, originalPresetBuildConfiguration]);
    // Clicking an Overview ingredient card jumps straight into Customize,
    // scrolled to that exact ingredient — a read shortcut, not an edit, so
    // it reuses the same enter-Customize snapshot behavior unchanged and
    // only additionally remembers which ingredient to scroll to once the
    // Customize content has mounted.
    const [chipotleCustomizeScrollTargetId, setChipotleCustomizeScrollTargetId] =
        useState<string | null>(null);
    const handleCustomizeIngredientFromOverview = useCallback(
        (ingredientId: string) => {
            handleEnterChipotleCustomize();
            setChipotleCustomizeScrollTargetId(ingredientId);
        },
        [handleEnterChipotleCustomize],
    );
    useEffect(() => {
        if (chipotlePresetStage !== "customize" || !chipotleCustomizeScrollTargetId) {
            return;
        }
        const frame = requestAnimationFrame(() => {
            const target = document.getElementById(
                chipotleIngredientDomId(chipotleCustomizeScrollTargetId),
            );
            target?.scrollIntoView({ behavior: "smooth", block: "center" });
            setChipotleCustomizeScrollTargetId(null);
        });
        return () => cancelAnimationFrame(frame);
    }, [chipotlePresetStage, chipotleCustomizeScrollTargetId]);

    // Generic counterpart to chipotlePresetStage above, for every cart item
    // that isn't a Chipotle editable preset (standard items, combos, fully
    // custom Build Your Own) — the cart's Preview overview and its "jump
    // into edit at this section" cards drive this instead.
    const [cartPreviewStage, setCartPreviewStage] = useState<
        "preview" | "edit"
    >(initialMode === "edit" ? "edit" : "preview");
    const [pendingPreviewScrollSectionId, setPendingPreviewScrollSectionId] =
        useState<keyof typeof ITEM_DETAILS_SECTION_IDS | null>(null);
    const handleOpenCartPreviewSection = useCallback(
        (section: keyof typeof ITEM_DETAILS_SECTION_IDS) => {
            setCartPreviewStage("edit");
            setPendingPreviewScrollSectionId(section);
        },
        [],
    );
    const handleBackToCartPreviewOverview = useCallback(() => {
        setCartPreviewStage("preview");
    }, []);
    // Preview state's Portion/Order Type shortcut buttons enter Customize.
    // Portion still scrolls to its own control (same "enter Customize, scroll
    // to this exact control" behavior as the Side/Drink/Dressings/Dipping
    // Sauces cards). Order Type deliberately does not register a scroll
    // target: the Order Type control sits directly above the Customize
    // Ingredients section, so scrolling it to the top of the viewport was
    // effectively scrolling the modal down toward Customize Ingredients —
    // Order Type should just switch into Customize in place. Chipotle preset
    // items never actually render these shortcuts (they have no variant/
    // combo-type concept), but route through their own customize entry point
    // for correctness if that ever changes.
    const handleOpenOverviewControl = useCallback(
        (section: "portion" | "orderType") => {
            if (isChipotlePrebuiltBuilderItem) {
                handleEnterChipotleCustomize();
                return;
            }
            if (section === "orderType") {
                setCartPreviewStage("edit");
                return;
            }
            handleOpenCartPreviewSection(section);
        },
        [
            isChipotlePrebuiltBuilderItem,
            handleEnterChipotleCustomize,
            handleOpenCartPreviewSection,
        ],
    );
    useEffect(() => {
        if (cartPreviewStage !== "edit" || !pendingPreviewScrollSectionId) {
            return;
        }
        const targetId = ITEM_DETAILS_SECTION_IDS[pendingPreviewScrollSectionId];
        const frame = requestAnimationFrame(() => {
            document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
            setPendingPreviewScrollSectionId(null);
        });
        return () => cancelAnimationFrame(frame);
    }, [cartPreviewStage, pendingPreviewScrollSectionId]);

    // Standard (non-Chipotle) counterpart to the scroll-to-ingredient effect
    // above — jumps the modal straight to its Side/Drink/Customize
    // ingredients section once on mount, for the cart page's per-section
    // "edit this part" shortcuts. Runs once (initialScrollSectionId is a
    // prop, not state the cart page changes after open) since the modal
    // itself fully remounts on every open.
    useEffect(() => {
        if (!initialScrollSectionId) return;
        const targetId = ITEM_DETAILS_SECTION_IDS[initialScrollSectionId];
        const frame = requestAnimationFrame(() => {
            document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        return () => cancelAnimationFrame(frame);
    }, [initialScrollSectionId]);

    const selectedSauceOptions = useMemo(
        () => resolveSelectedSauceOptions({ addons, selectedSauceCounts }),
        [addons, selectedSauceCounts],
    );
    const activeAddons = useMemo(
        () => resolveActiveAddons({ selectedAddons, selectedSauceOptions }),
        [selectedAddons, selectedSauceOptions],
    );
    const addonTotals = useMemo(
        () => calculateAddonTotals(activeAddons),
        [activeAddons],
    );

    const ingredientLookup = useMemo(() => {
        const lookup = new Map<string, (typeof resolvedIngredients)[number]>();

        resolvedIngredients.forEach((ingredient) => {
            lookup.set(ingredient.id, ingredient);
            lookup.set(ingredient.id.toLowerCase(), ingredient);
            lookup.set(ingredient.label.toLowerCase(), ingredient);
        });

        return lookup;
    }, [resolvedIngredients]);

    const ingredientCounts = useMemo(
        () =>
            resolveStandardIngredientCounts({
                resolvedIngredients,
                selectedIngredientCounts,
            }),
        [resolvedIngredients, selectedIngredientCounts],
    );

    // Pizzas: how many slices of the pizza (undefined = the whole pizza), and whether the total is our estimate.
    const sliceTotal = sliceCountOf(selectedVariant);
    const [{ slices: slicePick, times: sliceTimes }, setSlices] = useState<{ slices?: number; times: number }>(() =>
        editingCartItem ? openedPortion(editingCartItem) : { times: 1 },
    );
    const slicePortion = partialPortion(slicePick, sliceTotal);
    const estimate = useMemo(() => {
        if (!item.estimate && !selectedVariant?.nutritionEstimated) return { estimated: false };
        const tabs = resolvePanelIngredientTabs(item, ingredients, addons, menuItems, variants, selectedVariantId, customizationRules);
        const resets = ingredientResets(tabs, ingredientCounts);
        return estimateFor(item, selectedVariant, {
            edited: resets.length > 0,
            reducedIds: resets.filter((r) => (ingredientCounts[r.id] ?? r.count) < r.count).map((r) => r.id),
            increasedIds: resets.filter((r) => (ingredientCounts[r.id] ?? r.count) > r.count).map((r) => r.id),
            toppings: countToppings(tabs, ingredientCounts, item.estimate?.toppingTab),
        });
    }, [addons, customizationRules, ingredientCounts, ingredients, item, menuItems, selectedVariant, selectedVariantId, variants]);

    const ingredientCountTotals = useMemo(
        () =>
            calculateIngredientCountTotals(
                ingredientCounts,
                resolvedIngredients,
            ),
        [ingredientCounts, resolvedIngredients],
    );

    const optionSelections = useMemo(
        () =>
            buildStructuredOptionSelections(
                selectedAddons,
                selectedSauceCounts,
                addons,
            ),
        [addons, selectedAddons, selectedSauceCounts],
    );

    const selectedIngredientCustomizations = useMemo(
        () =>
            buildIngredientCustomizationLabels({
                resolvedIngredients,
                ingredientCounts,
            }),
        [ingredientCounts, resolvedIngredients],
    );
    const ingredientCartCustomizations = useMemo(
        () => buildIngredientCustomizations({
            resolvedIngredients,
            ingredientCounts,
        }),
        [ingredientCounts, resolvedIngredients],
    );
    const isComboEligibleCategory = isComboMealEligible(
        restaurantId,
        item,
        menuItems,
        selectedVariantId,
    );
    const comboTypeOptions = useMemo(
        () => [
            {
                id: "just-item" as const,
                label: resolveJustItemLabel(item),
                icon: resolveJustItemIcon(item),
            },
            { id: "combo-meal" as const, label: "Combo Meal", icon: Utensils },
        ],
        [item],
    );
    const {
        selectedComboSide,
        selectedComboSideVariant,
        selectedComboDrink,
        selectedComboDrinkVariant,
        selectedComboBundle,
    } = useMemo(
        () =>
            resolveStandardComboSelection({
                comboSides,
                comboDrinks,
                comboBundles,
                selectedComboBundleId,
                selectedComboSideId,
                selectedComboDrinkId,
                selectedComboSideVariantId,
                selectedComboDrinkVariantId,
            }),
        [
            comboDrinks,
            comboBundles,
            selectedComboBundleId,
            comboSides,
            selectedComboDrinkId,
            selectedComboDrinkVariantId,
            selectedComboSideId,
            selectedComboSideVariantId,
        ],
    );
    const activeComboNutritionTotals = useMemo(
        () =>
            calculateFullComboNutritionTotals({
                isComboEligibleCategory,
                comboType,
                selectedComboDrink,
                selectedComboDrinkVariant,
                selectedComboSide,
                selectedComboSideVariant,
                selectedComboBundle,
            }),
        [
            comboType,
            isComboEligibleCategory,
            selectedComboDrink,
            selectedComboDrinkVariant,
            selectedComboSide,
            selectedComboSideVariant,
            selectedComboBundle,
        ],
    );
    const isComboSelectionComplete = isComboMealSelectionComplete({
        config: comboConfig,
        comboType,
        selectedSideId: selectedComboSideId,
        selectedSideVariantId: selectedComboSideVariantId,
        selectedDrinkId: selectedComboDrinkId,
        selectedDrinkVariantId: selectedComboDrinkVariantId,
        selectedBundleId: selectedComboBundleId,
    });
    const areIngredientSelectionsComplete = areRequiredIngredientSelectionsComplete({
        item,
        selectedVariantId,
        resolvedIngredients,
        ingredientCounts,
        customizationRules,
    });
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const closeButtonRef = useRef<HTMLButtonElement | null>(null);
    const overviewSectionRef = useRef<HTMLElement | null>(null);
    const [isOverviewCollapsed, setIsOverviewCollapsed] = useState(false);

    useEffect(() => {
        const container = scrollContainerRef.current;
        const overviewSection = overviewSectionRef.current;
        if (!container || !overviewSection) return;

        // Measured against the modal's own scroll container (never window/null),
        // since the modal can be centered mid-page with room to spare above and
        // below it — window-relative measurement would trigger at the wrong
        // moment or not at all depending on where the modal sits on the page.
        const handleOverviewScroll = () => {
            const containerTop = container.getBoundingClientRect().top;
            const overviewBottom =
                overviewSection.getBoundingClientRect().bottom;
            setIsOverviewCollapsed(overviewBottom <= containerTop);
        };

        handleOverviewScroll();
        container.addEventListener("scroll", handleOverviewScroll, {
            passive: true,
        });
        return () =>
            container.removeEventListener("scroll", handleOverviewScroll);
    }, []);

    const chipotleTacoShellIdSet = useMemo(
        () =>
            new Set(
                (ingredients ?? [])
                    .map((ingredient) => ingredient.id ?? ingredient.name)
                    .filter(
                        (ingredientId) =>
                            ingredientId.toLowerCase().includes("tortilla") &&
                            ingredientId.toLowerCase().includes("taco"),
                    ),
            ),
        [ingredients],
    );
    const chipotleSelectedProteinCount = useMemo(
        () =>
            Object.values(selectedChipotleIngredientItems).filter(
                (selectedIngredient) =>
                    normalizeIngredientCategory(
                        resolvePrimaryCategory(
                            selectedIngredient.item.categories,
                        ),
                    ) === "proteins",
            ).length,
        [selectedChipotleIngredientItems],
    );
    const chipotleSelectedSplitIngredientIdsByCategory = useMemo(
        () =>
            Object.entries(selectedChipotleIngredientItems).reduce<
                Record<"rice" | "beans", string[]>
            >(
                (acc, [ingredientId, selectedIngredient]) => {
                    const category = normalizeIngredientCategory(
                        resolvePrimaryCategory(
                            selectedIngredient.item.categories,
                        ),
                    );
                    if (category === "rice" || category === "beans") {
                        acc[category].push(ingredientId);
                    }
                    return acc;
                },
                { rice: [], beans: [] },
            ),
        [selectedChipotleIngredientItems],
    );
    const getChipotleIngredientMultiplier = useCallback(
        (ingredientId: string) => {
            if (!isChipotleTacoItem) return 1;
            if (
                ingredientId.toLowerCase().endsWith("-taco")
            ) {
                return selectedChipotleTacoCount;
            }
            if (ingredientId.toLowerCase().endsWith("-tacos-3")) {
                return selectedChipotleTacoCount / 3;
            }
            return chipotleTacoShellIdSet.has(ingredientId)
                ? selectedChipotleTacoCount
                : selectedChipotleTacoCount / 3;
        },
        [chipotleTacoShellIdSet, isChipotleTacoItem, selectedChipotleTacoCount],
    );
    const getChipotleSelectedIngredientPortionMultiplier = useCallback(
        (ingredientId: string, category: string) => {
            if (!(ingredientId in selectedChipotleIngredientItems)) {
                return 1;
            }
            if (category === "proteins") {
                return getProteinMultiplier(
                    chipotleProteinPortionMode,
                    chipotleSelectedProteinCount,
                );
            }
            if (category === "rice" || category === "beans") {
                const selectedSplitIds =
                    chipotleSelectedSplitIngredientIdsByCategory[category];
                if (selectedSplitIds.length >= 2) {
                    return 0.5;
                }
                const splitMode =
                    chipotleSplitPortionModeById[ingredientId] ?? "normal";
                return splitMode === "light"
                    ? 0.5
                    : splitMode === "extra"
                      ? 2
                      : 1;
            }
            if (category === "toppings") {
                // No auto-half sharing rule for toppings — each one's
                // light/normal/extra is direct, unlike rice/beans.
                const splitMode =
                    chipotleSplitPortionModeById[ingredientId] ?? "normal";
                return splitMode === "light"
                    ? 0.5
                    : splitMode === "extra"
                      ? 2
                      : 1;
            }
            return 1;
        },
        [
            chipotleProteinPortionMode,
            chipotleSelectedProteinCount,
            chipotleSelectedSplitIngredientIdsByCategory,
            chipotleSplitPortionModeById,
            selectedChipotleIngredientItems,
        ],
    );
    // Some generated ingredient records (e.g. Chick-fil-A "contextual
    // modifier" ingredients like bacon crumbles or syrup pumps) carry no
    // direct `nutrition` of their own — the real values live per-parent-item
    // in `ingredientNutritionContexts` and are resolved by the caller before
    // this is invoked (see resolveIngredientNutritionForDisplay below).
    // Missing nutrition must never be silently treated as zero, so this
    // returns undefined rather than crashing or fabricating values.
    const buildScaledNutrition = useCallback(
        (
            nutrition: MenuItem["nutrition"] | undefined,
            multiplier: number,
        ): MenuItem["nutrition"] | undefined => {
            if (!nutrition) return undefined;
            const scaleNumericField = (value: number | undefined) =>
                value === undefined
                    ? undefined
                    : Math.round(value * multiplier);
            return {
                calories: Math.round(nutrition.calories * multiplier),
                protein: Math.round(nutrition.protein * multiplier),
                carbs: Math.round(nutrition.carbs * multiplier),
                totalFat: Math.round(nutrition.totalFat * multiplier),
                satFat: scaleNumericField(nutrition.satFat),
                transFat: scaleNumericField(nutrition.transFat),
                cholesterol: scaleNumericField(nutrition.cholesterol),
                sodium: scaleNumericField(nutrition.sodium),
                fiber: scaleNumericField(nutrition.fiber),
                sugars: scaleNumericField(nutrition.sugars),
            };
        },
        [],
    );
    // Resolves the correct source nutrition for one ingredient before
    // scaling: the parent item -> ingredient relationship (the official
    // per-item modifier unit, e.g. "2 scoops of bacon on this item") wins
    // when present, since that's how context-dependent generated records
    // (Chick-fil-A modifiers) carry their real values; otherwise falls back
    // to nutrition on the ingredient record itself. Returns undefined only
    // when neither source has data — a genuine "no nutrition available"
    // case, not an error.
    const resolveIngredientNutritionForDisplay = useCallback(
        (ingredientItem: MenuItem, ingredientId: string) =>
            resolveIngredientRelationshipNutrition(
                item,
                ingredientId,
                selectedVariant,
            ) ?? ingredientItem.nutrition,
        [item, selectedVariant],
    );
    const chipotleIngredientDisplayItems = useMemo<MenuItem[]>(
        () =>
            chipotleIngredientMenuItems
                .map((ingredientItem) => {
                    const ingredientId = (
                        ingredientItem.id ?? ingredientItem.name
                    ).toLowerCase();
                    const category = normalizeIngredientCategory(
                        resolvePrimaryCategory(ingredientItem.categories),
                    );
                    const multiplier =
                        getChipotleIngredientMultiplier(ingredientId) *
                        getChipotleSelectedIngredientPortionMultiplier(
                            ingredientId,
                            category,
                        );
                    const nutrition = buildScaledNutrition(
                        resolveIngredientNutritionForDisplay(
                            ingredientItem,
                            ingredientId,
                        ),
                        multiplier,
                    );
                    // Genuinely no nutrition available anywhere for this
                    // ingredient — omit it rather than crash or show fake 0s.
                    if (!nutrition) return null;
                    return {
                        ...ingredientItem,
                        nutrition,
                    };
                })
                .filter((displayItem): displayItem is MenuItem => displayItem !== null),
        [
            chipotleIngredientMenuItems,
            buildScaledNutrition,
            resolveIngredientNutritionForDisplay,
            getChipotleIngredientMultiplier,
            getChipotleSelectedIngredientPortionMultiplier,
        ],
    );
    const chipotleIncludedIngredientDisplayItems = useMemo<MenuItem[]>(
        () =>
            chipotleIncludedIngredientMenuItems
                .map((ingredientItem) => {
                    const ingredientId = (
                        ingredientItem.id ?? ingredientItem.name
                    ).toLowerCase();
                    const category = normalizeIngredientCategory(
                        resolvePrimaryCategory(ingredientItem.categories),
                    );
                    const multiplier =
                        getChipotleIngredientMultiplier(ingredientId) *
                        getChipotleSelectedIngredientPortionMultiplier(
                            ingredientId,
                            category,
                        );
                    const nutrition = buildScaledNutrition(
                        resolveIngredientNutritionForDisplay(
                            ingredientItem,
                            ingredientId,
                        ),
                        multiplier,
                    );
                    // Genuinely no nutrition available anywhere for this
                    // ingredient — omit it rather than crash or show fake 0s.
                    if (!nutrition) return null;
                    return {
                        ...ingredientItem,
                        nutrition,
                    };
                })
                .filter((displayItem): displayItem is MenuItem => displayItem !== null),
        [
            chipotleIncludedIngredientMenuItems,
            buildScaledNutrition,
            resolveIngredientNutritionForDisplay,
            getChipotleIngredientMultiplier,
            getChipotleSelectedIngredientPortionMultiplier,
        ],
    );
    const chipotleIngredientPortionLabelById = useMemo(
        () =>
            Object.entries(selectedChipotleIngredientItems).reduce<
                Record<string, string>
            >((acc, [ingredientId, entry]) => {
                const category = normalizeIngredientCategory(
                    resolvePrimaryCategory(entry.item.categories),
                );
                if (category === "proteins") {
                    acc[ingredientId] = getProteinBadgeLabel(
                        chipotleProteinPortionMode,
                        chipotleSelectedProteinCount,
                    );
                } else if (category === "rice" || category === "beans") {
                    const selectedSplitIds =
                        chipotleSelectedSplitIngredientIdsByCategory[category];
                    acc[ingredientId] =
                        selectedSplitIds.length >= 2
                            ? "1/2x"
                            : getSplitPortionLabel(
                                  chipotleSplitPortionModeById[ingredientId] ??
                                      "normal",
                              );
                } else if (category === "toppings") {
                    acc[ingredientId] = getSplitPortionLabel(
                        chipotleSplitPortionModeById[ingredientId] ?? "normal",
                    );
                }
                return acc;
            }, {}),
        [
            chipotleProteinPortionMode,
            chipotleSelectedProteinCount,
            chipotleSelectedSplitIngredientIdsByCategory,
            chipotleSplitPortionModeById,
            selectedChipotleIngredientItems,
        ],
    );
    // The raw portion mode id (not the display label) currently in effect
    // for each selected proteins/rice/beans ingredient — shared source for
    // both the human-readable label below and the Selected Ingredients
    // quick-edit dropdown's selected value, so they can never disagree.
    const chipotleSelectedPortionModeIdById = useMemo(
        () =>
            Object.entries(selectedChipotleIngredientItems).reduce<
                Record<string, ProteinPortionMode | SplitPortionMode>
            >((acc, [ingredientId, entry]) => {
                const category = normalizeIngredientCategory(
                    resolvePrimaryCategory(entry.item.categories),
                );
                if (category === "proteins") {
                    acc[ingredientId] = chipotleProteinPortionMode;
                } else if (category === "rice" || category === "beans") {
                    const selectedSplitIds =
                        chipotleSelectedSplitIngredientIdsByCategory[category];
                    acc[ingredientId] =
                        selectedSplitIds.length >= 2
                            ? "light"
                            : (chipotleSplitPortionModeById[ingredientId] ??
                              "normal");
                } else if (category === "toppings") {
                    acc[ingredientId] =
                        chipotleSplitPortionModeById[ingredientId] ?? "normal";
                }
                return acc;
            }, {}),
        [
            chipotleProteinPortionMode,
            chipotleSelectedSplitIngredientIdsByCategory,
            chipotleSplitPortionModeById,
            selectedChipotleIngredientItems,
        ],
    );
    // Human-readable portion names (Light / Normal / Extra / Double) for the
    // read-only "Included in this Build" overview cards — same underlying
    // portion mode data as chipotleIngredientPortionLabelById above, just
    // reusing the same wording as the Customize portion picker instead of
    // the numeric multiplier badge used elsewhere (Customize ingredient
    // tiles, Selected Ingredients) to match the real Build Your Own
    // experience's badge conventions.
    const chipotlePresetPortionModeLabelById = useMemo(
        () =>
            Object.entries(selectedChipotleIngredientItems).reduce<
                Record<string, string>
            >((acc, [ingredientId, entry]) => {
                const category = normalizeIngredientCategory(
                    resolvePrimaryCategory(entry.item.categories),
                );
                const modeId = chipotleSelectedPortionModeIdById[ingredientId];
                if (!modeId) return acc;
                acc[ingredientId] =
                    category === "proteins"
                        ? getProteinPortionModeLabel(
                              modeId as ProteinPortionMode,
                          )
                        : getSplitPortionModeLabel(modeId as SplitPortionMode);
                return acc;
            }, {}),
        [chipotleSelectedPortionModeIdById, selectedChipotleIngredientItems],
    );
    // The available portion options (if any) for each currently selected
    // ingredient — powers the Selected Ingredients quick-edit dropdown.
    // Ingredients with no entry here (sides) get no dropdown.
    const chipotleSelectedPortionModeOptionsById = useMemo(() => {
        const optionsById: Record<string, ChipotlePortionModeOption[]> = {};
        Object.entries(selectedChipotleIngredientItems).forEach(
            ([ingredientId, entry]) => {
                const category = normalizeIngredientCategory(
                    resolvePrimaryCategory(entry.item.categories),
                );
                const options = getChipotlePortionModeOptions(category);
                if (options) optionsById[ingredientId] = options;
            },
        );
        return optionsById;
    }, [selectedChipotleIngredientItems]);
    // Shared by the Customize ingredient list and the Selected Ingredients
    // quick-edit dropdown, so both write to the exact same state the exact
    // same way.
    const handleChipotlePortionModeChange = useCallback(
        (ingredientId: string, category: string, modeId: string) => {
            if (
                category === "proteins" &&
                (modeId === "normal" || modeId === "double")
            ) {
                setChipotleProteinPortionMode(modeId);
                return;
            }
            if (
                (category === "rice" || category === "beans" || category === "toppings") &&
                (modeId === "light" || modeId === "normal" || modeId === "extra")
            ) {
                setChipotleSplitPortionModeById((prev) => ({
                    ...prev,
                    [ingredientId]: modeId,
                }));
            }
        },
        [],
    );
    // Single source of truth for this build's totals: reuses the same
    // ingredient/portion calculation shared with the menu card and cart
    // (see lib/restaurantBuilders/chipotle/nutrition.ts) instead of a
    // modal-local reimplementation, so every surface that shows this
    // build's macros agrees on the same numbers.
    const chipotleBuildConfigurationForTotals = useMemo<ChipotleBuildConfiguration>(
        () => ({
            selectedEntree: chipotleBuildConfiguration.selectedEntree,
            selectedIngredientItems: Object.fromEntries(
                Object.entries(selectedChipotleIngredientItems).map(
                    ([ingredientId, selectedIngredient]) => [
                        ingredientId,
                        { quantity: selectedIngredient.quantity },
                    ],
                ),
            ),
            selectedIngredientVariantIds: selectedChipotleIngredientVariantIds,
            proteinPortionMode: chipotleProteinPortionMode,
            splitPortionModeById: chipotleSplitPortionModeById,
            selectedTacoShell:
                selectedChipotleTacoShellId.toLowerCase().includes("soft-flour")
                    ? "soft"
                    : "crispy",
            selectedTacoCount: selectedChipotleTacoCount,
            selectedKidsMeal: chipotleBuildConfiguration.selectedKidsMeal,
        }),
        [
            chipotleProteinPortionMode,
            chipotleBuildConfiguration.selectedEntree,
            chipotleBuildConfiguration.selectedKidsMeal,
            chipotleSplitPortionModeById,
            selectedChipotleIngredientItems,
            selectedChipotleIngredientVariantIds,
            selectedChipotleTacoCount,
            selectedChipotleTacoShellId,
        ],
    );
    const chipotleAdjustedTotals = useMemo(
        () =>
            calculateChipotleBuildNutrition(
                chipotleBuildConfigurationForTotals,
                ingredients ?? [],
            ),
        [chipotleBuildConfigurationForTotals, ingredients],
    );
    // Per-ingredient macro contribution (at its currently selected portion)
    // for the Overview "Included in this Build" cards — reuses the exact
    // same scaling math as chipotleAdjustedTotals above so the per-card
    // numbers always add up to the same totals shown elsewhere.
    const chipotlePresetIngredientNutritionById = useMemo(
        () =>
            calculateChipotleIngredientNutritionById(
                chipotleBuildConfigurationForTotals,
                ingredients ?? [],
            ),
        [chipotleBuildConfigurationForTotals, ingredients],
    );
    // "Base Nutrition" — always the original preset's totals, never the
    // live/current build. Fixed regardless of customization.
    const originalPresetNutrition = useMemo(
        () =>
            calculateChipotleBuildNutrition(
                originalPresetBuildConfiguration,
                ingredients ?? [],
            ),
        [originalPresetBuildConfiguration, ingredients],
    );
    // Customize (n) / Added / Modified / Reset to Original all compare the
    // current saved build against the original preset — never the
    // temporary Customize-session snapshot.
    const chipotleBuildDiff = useMemo(
        () =>
            diffChipotleBuildConfigurations(
                originalPresetBuildConfiguration,
                chipotleBuildConfigurationForTotals,
                ingredients ?? [],
            ),
        [
            originalPresetBuildConfiguration,
            chipotleBuildConfigurationForTotals,
            ingredients,
        ],
    );
    // A from-scratch build has no factory preset to diff against, so it
    // never shows a difference count / Reset to Original / Added-Modified
    // badges — only a real editable preset does.
    const chipotleCustomizeButtonLabel = isChipotlePrebuiltBuilderItem && chipotleBuildDiff.isCustomized
        ? `Customize (${chipotleBuildDiff.differenceCount})`
        : "Customize";
    const chipotleGroupedSelectedIngredientEntries = useMemo(() => {
        const categoryOrder = [
            "included ingredients",
            "proteins",
            "rice",
            "beans",
            "toppings",
            "side",
            "other",
        ];
        const categoryLabels: Record<string, string> = {
            "included ingredients": "Included / Base",
            proteins: "Protein",
            rice: "Rice",
            beans: "Beans",
            toppings: "Toppings",
            side: "Side",
            other: "Other",
        };
        const grouped = Object.entries(selectedChipotleIngredientItems).reduce<
            Record<
                string,
                Array<[string, { item: MenuItem; quantity: number }]>
            >
        >((acc, [ingredientId, selectedIngredient]) => {
            const category =
                normalizeIngredientCategory(
                    resolvePrimaryCategory(selectedIngredient.item.categories),
                ) || "other";
            if (!acc[category]) acc[category] = [];
            acc[category].push([ingredientId, selectedIngredient]);
            return acc;
        }, {});
        return categoryOrder
            .filter((categoryKey) => (grouped[categoryKey] ?? []).length > 0)
            .map((categoryKey) => ({
                categoryKey,
                categoryLabel: categoryLabels[categoryKey] ?? categoryKey,
                entries: grouped[categoryKey] ?? [],
            }));
    }, [selectedChipotleIngredientItems]);

    const customizationTotals = useMemo(
        () => ({
            calories:
                addonTotals.calories +
                ingredientCountTotals.calories +
                activeComboNutritionTotals.calories,
            protein:
                addonTotals.protein +
                ingredientCountTotals.protein +
                activeComboNutritionTotals.protein,
            carbs:
                addonTotals.carbs +
                ingredientCountTotals.carbs +
                activeComboNutritionTotals.carbs,
            totalFat:
                addonTotals.totalFat +
                ingredientCountTotals.totalFat +
                activeComboNutritionTotals.totalFat,
        }),
        [activeComboNutritionTotals, addonTotals, ingredientCountTotals],
    );

    const hasActiveCustomization = useMemo(
        () =>
            customizationTotals.calories !== 0 ||
            customizationTotals.protein !== 0 ||
            customizationTotals.carbs !== 0 ||
            customizationTotals.totalFat !== 0,
        [customizationTotals],
    );

    const nutrition: Nutrition = useMemo(
        () =>
            calculateStandardItemNutrition({
                baseNutrition,
                addonTotals,
                ingredientCountTotals,
                comboNutritionTotals: activeComboNutritionTotals,
            }),
        [
            activeComboNutritionTotals,
            addonTotals,
            baseNutrition,
            ingredientCountTotals,
        ],
    );

    // True whenever the modal is currently showing a read-only review body
    // (PresetBuildReview / CartItemPreviewContent) rather than an editable
    // customize form — mirrors the same branching used to pick the sticky
    // footer's "preview" vs "customize" mode below, and drives whether the
    // Portion/Order Type controls in the header render as editable
    // segmented controls or as static read-only chips. A brand-new standard
    // item (no editingCartItem, not a Chipotle preset) has no separate
    // review stage at all — it opens straight into the editable form — so
    // it falls through to `false` here.
    const isOverviewPreviewState = usesChipotleBuildReview
        ? chipotlePresetStage === "review"
        : Boolean(editingCartItem) && cartPreviewStage === "preview";

    const handleClose = () => {
        if (closeBehavior === "local") {
            onClose?.();
            return;
        }

        if (closeBehavior === "back") {
            router.back();
            return;
        }

        const query = searchParams.toString();
        router.replace(query ? `${restaurantPath}?${query}` : restaurantPath, {
            scroll: false,
        });
    };

    // Kept in a ref (rather than a useEffect dependency) so the mount-time
    // focus-move-in/focus-restore-out effect below only ever runs once per
    // modal open, instead of re-stealing focus back to the close button on
    // every render as customization state changes.
    const handleCloseRef = useRef(handleClose);
    useEffect(() => {
        handleCloseRef.current = handleClose;
    });

    useEffect(() => {
        const previouslyFocusedElement =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
        closeButtonRef.current?.focus();

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                handleCloseRef.current();
            }
        };

        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.removeEventListener("keydown", onKeyDown);
            // The opener may be far outside the current viewport after the
            // user scrolls within a route modal. Preserve accessible focus
            // restoration without allowing focus() to scroll the underlying
            // restaurant page during Add to Cart / modal teardown.
            previouslyFocusedElement?.focus({ preventScroll: true });
        };
    }, []);

    const { submitButtonLabel, submitCartItem, saveChangesInPlace } = useItemCartSubmission({
        restaurantId,
        item,
        ingredients,
        // Part of a pizza is one line of that part: its numbers are the share of the pizza as built.
        quantity: slicePortion ? sliceTimes : quantity,
        editingCartItem,
        onUpdateItem: savedItem?.onUpdate,
        standard: {
            selectedVariant,
            optionSelections,
            selectedIngredientCustomizations,
            ingredientCartCustomizations,
            nutritionPerItem: scaleNutrition(nutrition, portionFactor(slicePortion)),
            portion: slicePortion,
            nutritionEstimated: estimate.estimated,
            combo: {
                isComboEligibleCategory,
                comboType,
                selectedComboSide,
                selectedComboSideVariant,
                selectedComboDrink,
                selectedComboDrinkVariant,
                selectedComboBundle,
            },
        },
        chipotle: {
            isPrebuiltBuilderItem: usesChipotleBuildReview,
            buildConfiguration: chipotleBuildConfiguration,
            selectedIngredientItems: selectedChipotleIngredientItems,
            selectedIngredientVariantIds: selectedChipotleIngredientVariantIds,
            proteinPortionMode: chipotleProteinPortionMode,
            splitPortionModeById: chipotleSplitPortionModeById,
            selectedTacoCount: selectedChipotleTacoCount,
            selectedTacoShellId: selectedChipotleTacoShellId,
            ingredientPortionLabelById: chipotleIngredientPortionLabelById,
            adjustedTotals: chipotleAdjustedTotals,
        },
        onAfterSubmit: handleClose,
        canSubmit: isComboSelectionComplete && areIngredientSelectionsComplete,
    });
    // Customize → Save Changes for an item already in the cart: commit the
    // edit, then land back on the (now up-to-date) Preview state instead of
    // closing — the modal stays open so the user can review what changed
    // before dismissing it with Done.
    const handleSaveCartItemChanges = useCallback(() => {
        saveChangesInPlace();
        setCartPreviewStage("preview");
    }, [saveChangesInPlace]);
    // In the iOS app a Chipotle ready-made item (or a build in the order)
    // opens in the real builder with its ingredients already picked, not in
    // this review sheet. Saved-page edits keep the sheet: they save to the
    // saved item, not the order.
    // The same goes for CAVA's ready-made bowls and pitas.
    const readyMade = useMemo(
        () => (IS_CAPACITOR_BUILD && menuItems ? resolveReadyMadeBuild(restaurantId, item, menuItems) : undefined),
        [restaurantId, item, menuItems],
    );
    const nativeBuilderEntree = chipotleBuildConfiguration.selectedEntree;
    const nativeBuilderUrl =
        IS_CAPACITOR_BUILD &&
        usesChipotleBuildReview &&
        !savedItem &&
        isBuildEntree(nativeBuilderEntree ?? null)
            ? `${restaurantPath}?build=${nativeBuilderEntree}&${
                  editingCartItem
                      ? `edit=${encodeURIComponent(editingCartItem.id)}`
                      : `preset=${encodeURIComponent(item.id ?? item.name)}`
              }`
            : IS_CAPACITOR_BUILD && readyMade && !savedItem
              ? `${restaurantPath}?build=${encodeURIComponent(readyMade.builder.id ?? "")}&${
                    editingCartItem ? `edit=${encodeURIComponent(editingCartItem.id)}` : `preset=${encodeURIComponent(item.id ?? item.name)}`
                }`
              : null;
    const redirectedToBuilder = useRef(false);
    useEffect(() => {
        if (!nativeBuilderUrl || redirectedToBuilder.current) return;
        redirectedToBuilder.current = true;
        if (closeBehavior === "local") {
            onClose?.();
            slideForward(() => router.push(nativeBuilderUrl, { scroll: false }));
        } else {
            router.replace(nativeBuilderUrl, { scroll: false });
        }
    }, [nativeBuilderUrl, closeBehavior, onClose, router]);
    // An item opened in place (no route change) gets its own history entry,
    // so the iPhone's swipe back, or the browser's Back, closes the item
    // instead of moving the page underneath it. Closing it any other way
    // steps back over that entry. Not when it is about to hand over to the builder.
    const onLocalClose = useCallback(() => onClose?.(), [onClose]);
    useSheetLayer({ open: closeBehavior === "local" && !nativeBuilderUrl, onClose: onLocalClose });

    const handleDecrementQuantity = () => {
        setQuantity((prev) => Math.max(1, prev - 1));
    };

    const handleIncrementQuantity = () => {
        setQuantity((prev) => prev + 1);
    };

    if (nativeBuilderUrl) return null;

    if (IS_CAPACITOR_BUILD && item.bundle && !editingCartItem) {
        const bundleItem = item as MenuItem & { bundle: NonNullable<MenuItem["bundle"]> };
        return (
            <div className="native-item-sheet !pb-0 fixed inset-0 z-[var(--z-tooltip)] flex h-[var(--app-viewport-height)] items-stretch justify-center" role="dialog" aria-modal="true" aria-label={item.name}>
                <div className="item-route-modal-root relative h-full w-full overflow-hidden bg-[#eef2f6]">
                    <NativeBundleDetails
                        restaurantId={restaurantId}
                        restaurantName={restaurantName}
                        item={bundleItem}
                        menuItems={menuItems ?? []}
                        image={selectedItemImage}
                        onBack={handleClose}
                        onSubmit={({ nutrition: bundleNutrition, picks, quantity: bundleQuantity }) => {
                            handleClose();
                            window.setTimeout(() => requestAddBundle({
                                id: crypto.randomUUID(),
                                restaurantId,
                                itemId: item.id ?? item.name,
                                name: item.name,
                                image: item.image,
                                imagePresentation: item.imagePresentation,
                                quantity: bundleQuantity,
                                macrosPerItem: { calories: bundleNutrition.calories, protein: bundleNutrition.protein, carbs: bundleNutrition.carbs, totalFat: bundleNutrition.totalFat },
                                nutritionPerItem: bundleNutrition,
                                customizations: picks.map((pick) => ({
                                    action: "add" as const,
                                    kind: "combo" as const,
                                    bundleId: pick.slotId,
                                    itemId: pick.item.id ?? pick.item.name,
                                    itemLabel: pick.label,
                                    quantity: pick.count,
                                    nutritionSnapshot: pick.nutrition,
                                })),
                                selection: {
                                    type: "standard",
                                    optionSelections: picks.map((pick) => ({ optionId: pick.slotId, itemId: pick.item.id ?? pick.item.name, label: `${pick.count}× ${pick.item.name}`, quantity: pick.count })),
                                },
                            }), 0);
                        }}
                    />
                </div>
            </div>
        );
    }

    if (IS_CAPACITOR_BUILD && !usesChipotleBuildReview) {
        const incrementIngredient = (ingredientId: string) =>
            setSelectedIngredientCounts((prev) => {
                const ingredient = ingredientLookup.get(ingredientId) ?? ingredientLookup.get(ingredientId.toLowerCase());
                const maxQuantity = ingredient?.maxQuantity;
                if (typeof maxQuantity !== "number") return prev;
                return incrementIngredientCountWithinCategoryLimit({
                    ingredientId,
                    resolvedIngredients,
                    ingredientCounts,
                    categoryMaxQuantity: ingredientId.startsWith("mcd-sauce-") ? maxQuantity : undefined,
                });
            });
        const decrementIngredient = (ingredientId: string) =>
            setSelectedIngredientCounts((prev) => {
                const current = ingredientCounts[ingredientId] ?? 0;
                const nextCount = Math.max(0, current - 1);
                if (nextCount === current) return prev;
                return { ...prev, [ingredientId]: nextCount };
            });
        const setIngredientCount = (ingredientId: string, count: number) =>
            setSelectedIngredientCounts((prev) => (ingredientCounts[ingredientId] === count ? prev : { ...prev, [ingredientId]: count }));
        const selectSingleIngredient = (ingredientId: string, ingredientIdsInTab: string[]) =>
            setSelectedIngredientCounts((prev) => {
                const next = { ...prev };
                ingredientIdsInTab.forEach((id) => {
                    next[id] = id === ingredientId ? 1 : 0;
                });
                const hasChanged = ingredientIdsInTab.some(
                    (id) => (ingredientCounts[id] ?? ingredientLookup.get(id)?.defaultCount ?? 0) !== next[id],
                );
                return hasChanged ? next : prev;
            });
        const incrementSauce = (addon: MenuItem) =>
            setSelectedSauceCounts((prev) => {
                const group = resolveAddonGroupForAddon(addons, addon);
                const groupTotal = sumSauceSelectionsInGroup(prev, group);
                const groupMax = group?.maxPerItem ?? maxSauceSelections;
                if (groupTotal >= groupMax) return prev;
                return { ...prev, [addon.name]: (prev[addon.name] ?? 0) + 1 };
            });
        const decrementSauce = (addon: MenuItem) =>
            setSelectedSauceCounts((prev) => {
                const current = prev[addon.name] ?? 0;
                if (current <= 0) return prev;
                const next = { ...prev };
                if (current === 1) delete next[addon.name];
                else next[addon.name] = current - 1;
                return next;
            });
        const selectComboSide = (sideId: string) => {
            const nextSide = comboSides.find((side) => (side.id ?? side.name) === sideId);
            setSelectedComboSideId(sideId);
            setSelectedComboSideVariantId(getDefaultVariantId(nextSide));
        };
        const selectComboDrink = (drinkId: string) => {
            const nextDrink = comboDrinks.find((drink) => (drink.id ?? drink.name) === drinkId);
            setSelectedComboDrinkId(drinkId);
            setSelectedComboDrinkVariantId(
                resolveComboChoiceVariantId({
                    config: comboConfig,
                    role: "drink",
                    itemId: drinkId,
                    mealSize: comboMealSizeFromSideVariant(selectedComboSide, selectedComboSideVariantId),
                }) ?? getDefaultVariantId(nextDrink),
            );
        };
        // Switching to the combo picks the lowest-calorie real drink (drinks are
        // shown lowest calorie first), nudging toward the lighter choice.
        const changeComboType = (next: "just-item" | "combo-meal") => {
            setComboType(next);
            if (next !== "combo-meal" || comboType === "combo-meal") return;
            // A side whose own default size is not a combo size (Wendy's Junior fries) starts on the combo's first size.
            if (selectedComboSide && !selectedComboSide.variants?.some((v) => v.id === selectedComboSideVariantId)) {
                setSelectedComboSideVariantId(getDefaultVariantId(selectedComboSide));
            }
            const calories = (drink: MenuItem) =>
                resolveMenuItemVariantNutrition(drink, drink.variants?.find((v) => v.id === getDefaultVariantId(drink))).calories;
            const lightest = comboDrinks
                .filter((drink) => (drink.id ?? drink.name) !== NO_DRINK_OPTION.id && typeof calories(drink) === "number")
                .sort((a, b) => (calories(a) ?? 0) - (calories(b) ?? 0))[0];
            if (lightest) selectComboDrink(lightest.id ?? lightest.name);
        };
        const selectComboSideVariant = (variantId: string) => {
            const mealSize = comboMealSizeFromSideVariant(selectedComboSide, variantId);
            setSelectedComboSideVariantId(variantId);
            setSelectedComboDrinkVariantId(
                resolveComboChoiceVariantId({ config: comboConfig, role: "drink", itemId: selectedComboDrinkId, mealSize }) ??
                    selectedComboDrinkVariantId,
            );
        };
        return (
            <div
                className="native-item-sheet !pb-0 fixed inset-0 z-[var(--z-tooltip)] flex h-[var(--app-viewport-height)] items-stretch justify-center"
                role="dialog"
                aria-modal="true"
                aria-label={item.name}
            >
                <div className="item-route-modal-root relative h-full w-full overflow-hidden bg-[#eef2f6]">
                    <NativeItemDetails
                        // A new item starts at the top, with its own top bar.
                        key={item.id ?? item.name}
                        restaurantId={restaurantId}
                        restaurantName={restaurantName}
                        item={item}
                        addons={addons}
                        ingredients={ingredients}
                        menuItems={menuItems}
                        customizationRules={customizationRules}
                        variants={variants ?? undefined}
                        selectedVariantId={selectedVariantId}
                        selectedVariant={selectedVariant}
                        onSelectVariant={setSelectedVariantId}
                        image={selectedItemImage}
                        baseNutrition={baseNutrition}
                        nutrition={nutrition}
                        quantity={quantity}
                        onQuantityChange={setQuantity}
                        slices={sliceTotal ? { of: sliceTotal, picked: slicePortion?.slices ?? sliceTotal, times: sliceTimes, onPick: (n) => setSlices({ slices: n >= sliceTotal ? undefined : n, times: 1 }) } : undefined}
                        estimate={estimate}
                        isEditing={Boolean(editingCartItem)}
                        combo={{
                            eligible: isComboEligibleCategory,
                            comboType,
                            onComboTypeChange: changeComboType,
                            sides: comboSides,
                            drinks: comboDrinks,
                            bundles: comboBundles,
                            selectedSideId: selectedComboSideId,
                            selectedDrinkId: selectedComboDrinkId,
                            selectedBundleId: selectedComboBundleId,
                            selectedSideVariantId: selectedComboSideVariantId,
                            selectedDrinkVariantId: selectedComboDrinkVariantId,
                            selectedSide: selectedComboSide,
                            selectedDrink: selectedComboDrink,
                            selectedSideVariant: selectedComboSideVariant,
                            selectedDrinkVariant: selectedComboDrinkVariant,
                            selectedBundle: selectedComboBundle,
                            onSelectSide: selectComboSide,
                            onSelectDrink: selectComboDrink,
                            onSelectBundle: setSelectedComboBundleId,
                            onSelectSideVariant: selectComboSideVariant,
                            onSelectDrinkVariant: setSelectedComboDrinkVariantId,
                        }}
                        ingredientCounts={ingredientCounts}
                        selectedAddons={selectedAddons}
                        sauceCounts={selectedSauceCounts}
                        customizeHandlers={{
                            incrementIngredient,
                            setIngredientCount,
                            decrementIngredient,
                            selectSingleIngredient,
                            incrementSauce,
                            decrementSauce,
                            selectAddon: (ref, addon) =>
                                setSelectedAddons((prev) => ({ ...prev, [ref]: addon ?? emptyAddon })),
                        }}
                        submitLabel={editingCartItem ? "Update Item" : "Add to Order"}
                        submitDisabled={!isComboSelectionComplete || !areIngredientSelectionsComplete}
                        onSubmit={submitCartItem}
                        onRemove={
                            editingCartItem && !savedItem
                                ? () => {
                                      removeItem(editingCartItem.id);
                                      handleClose();
                                  }
                                : undefined
                        }
                        onBack={handleClose}
                    />
                </div>
            </div>
        );
    }

    return (
        <div
            className={IS_CAPACITOR_BUILD
                ? "native-item-sheet fixed inset-0 z-[var(--z-tooltip)] flex h-[var(--app-viewport-height)] items-stretch justify-center"
                : "fixed inset-0 z-[235] flex h-[var(--app-viewport-height)] items-end justify-center pt-[var(--safe-area-top)] sm:items-center sm:p-6"}
            role="dialog"
            aria-modal="true"
            aria-label={item.name}
        >
            <button
                type="button"
                className="cursor-pointer absolute inset-0 border-0 bg-overlay-scrim"
                onClick={handleClose}
                aria-label="Close item modal"
            />
            <div className={IS_CAPACITOR_BUILD
                ? "item-route-modal-root relative flex h-[var(--app-viewport-height)] w-full flex-col overflow-hidden bg-white dark:bg-surface-card"
                : "item-route-modal-root relative flex h-[min(92dvh,calc(100dvh-var(--safe-area-top)))] w-full flex-col overflow-hidden rounded-t-3xl bg-white dark:bg-surface-card shadow-[0_24px_70px_rgba(15,23,42,0.35)] sm:h-auto sm:max-h-[88dvh] sm:min-h-[78dvh] sm:w-full sm:max-w-[660px] sm:rounded-3xl md:max-w-[800px] lg:max-w-[1000px]"}>
                <div
                    className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 border-b bg-white dark:bg-surface-card px-4 transition-[opacity,transform,box-shadow,border-color] duration-300 ease-out sm:px-6 lg:px-8 ${IS_CAPACITOR_BUILD ? "pb-3 pt-[calc(var(--safe-area-top)+0.75rem)]" : "py-3 sm:py-4"} ${
                        isOverviewCollapsed
                            ? "translate-y-0 border-black/[0.06] dark:border-divider opacity-100 shadow-[0_1px_2px_rgba(15,23,42,0.05)]"
                            : "pointer-events-none -translate-y-2 border-transparent opacity-0"
                    }`}
                >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        {selectedItemImage ? (
                            <RestaurantItemImage
                                src={selectedItemImage}
                                alt=""
                                imagePresentation={item.imagePresentation}
                                fallbackClassName={imagePresentation.itemThumbnailImageClassName ?? "object-contain p-1"}
                                fallbackBackgroundColor={imagePresentation.imageBackgroundColor}
                                containerClassName="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-black/[0.06] dark:border-divider bg-image-placeholder"
                                renderer="next-image"
                                sizes="40px"
                            />
                        ) : null}
                        <div className="min-w-0 flex-1">
                            <MenuItemTitle
                                name={item.name}
                                className="font-heading text-title text-slate-900 dark:text-slate-100"
                            />
                        </div>
                    </div>
                    <AppIconButton
                        variant="muted"
                        size="md"
                        tabIndex={isOverviewCollapsed ? 0 : -1}
                        className="focus-visible:outline-accent-strong"
                        onClick={handleClose}
                        aria-label={IS_CAPACITOR_BUILD ? "Back" : "Close item modal"}
                    >
                        {IS_CAPACITOR_BUILD ? <ChevronLeft size={20} strokeWidth={2.4} /> : <X size={18} strokeWidth={2.25} />}
                    </AppIconButton>
                </div>

                <div
                    ref={scrollContainerRef}
                    className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain"
                >
                    <div className={`px-4 pb-8 sm:px-6 sm:pb-10 lg:px-8 ${IS_CAPACITOR_BUILD ? "pt-[calc(var(--safe-area-top)+1.75rem)]" : "pt-7 sm:pt-9 lg:pt-10"}`}>
                        <section
                            ref={overviewSectionRef}
                            className="item-overview-grid relative sm:gap-x-7 lg:gap-x-8"
                        >
                            {selectedItemImage ? (
                                <RestaurantItemImage
                                    src={selectedItemImage}
                                    alt={item.name}
                                    imagePresentation={item.imagePresentation}
                                    fallbackClassName={
                                        imagePresentation.itemDetailImageClassName ??
                                        "object-contain p-1.5 sm:p-2.5 lg:p-3"
                                    }
                                    fallbackBackgroundColor={imagePresentation.imageBackgroundColor}
                                    containerClassName={`item-overview-image relative overflow-hidden rounded-3xl border border-black/[0.06] dark:border-divider bg-image-placeholder sm:aspect-auto sm:h-40 sm:w-40 lg:h-52 lg:w-52 ${
                                        // Mobile-only: the wide 3:2 editorial
                                        // artwork gets a slightly wider (not
                                        // square) box so less of it has to be
                                        // cropped away. Desktop/tablet sizes
                                        // above are untouched for every item.
                                        isChipotlePresetMealArtwork
                                            ? "h-48 w-56"
                                            : "aspect-square w-48"
                                    }`}
                                    renderer="next-image"
                                    sizes="(min-width: 1024px) 208px, (min-width: 640px) 160px, 224px"
                                    overlay={
                                        comparativeLabel ? (
                                            <div className="absolute left-2 top-2 z-10">
                                                <ComparativeLabelBadge
                                                    kind={comparativeLabel}
                                                />
                                            </div>
                                        ) : null
                                    }
                                />
                            ) : null}
                            <div className="item-overview-content min-w-0">
                                <p className="item-overview-label mt-4 min-w-0 pr-12 text-label text-slate-400 sm:mt-0 sm:pr-14">
                                    Base Nutrition
                                </p>
                                <MenuItemTitle
                                    as="h2"
                                    name={item.name}
                                    className="item-overview-title font-heading text-display-3 mt-1.5 min-w-0 text-slate-900 dark:text-slate-100 sm:pr-14"
                                />
                                <div className="item-overview-macros mt-5 flex flex-wrap items-center justify-start gap-x-4 gap-y-2 sm:mt-3 sm:gap-x-5">
                                    <MacroStat
                                        macroKey="calories"
                                        value={Math.round(
                                            isChipotlePrebuiltBuilderItem
                                                ? originalPresetNutrition.calories
                                                : baseNutrition.calories,
                                        )}
                                        size="ingredientCompact"
                                        labelVariant="uppercase"
                                    />
                                    <MacroStat
                                        macroKey="protein"
                                        value={Math.round(
                                            isChipotlePrebuiltBuilderItem
                                                ? originalPresetNutrition.protein
                                                : baseNutrition.protein,
                                        )}
                                        size="ingredientCompact"
                                        labelVariant="uppercase"
                                    />
                                    <MacroStat
                                        macroKey="carbs"
                                        value={Math.round(
                                            isChipotlePrebuiltBuilderItem
                                                ? originalPresetNutrition.carbs
                                                : baseNutrition.carbs,
                                        )}
                                        size="ingredientCompact"
                                        labelVariant="uppercase"
                                    />
                                    <MacroStat
                                        macroKey="totalFat"
                                        value={Math.round(
                                            isChipotlePrebuiltBuilderItem
                                                ? originalPresetNutrition.totalFat
                                                : baseNutrition.totalFat,
                                        )}
                                        size="ingredientCompact"
                                        labelVariant="uppercase"
                                    />
                                </div>
                                {isOverviewPreviewState &&
                                ((variants &&
                                    variants.length > 0 &&
                                    !item.hideVariantSelector) ||
                                    isComboEligibleCategory) ? (
                                    <div className="item-overview-options mt-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:gap-4">
                                        {variants &&
                                        variants.length > 0 &&
                                        !item.hideVariantSelector &&
                                        selectedVariant && (variants.length > 1 || getDisplayVariantLabel(selectedVariant.label)) ? (
                                            <PreviewControlShortcut
                                                label="Options"
                                                value={selectedVariant.label}
                                                onClick={() =>
                                                    handleOpenOverviewControl("portion")
                                                }
                                            />
                                        ) : null}
                                        {isComboEligibleCategory ? (
                                            <PreviewControlShortcut
                                                label="Meal Type"
                                                value={
                                                    comboTypeOptions.find(
                                                        (option) => option.id === comboType,
                                                    )?.label ?? ""
                                                }
                                                onClick={() =>
                                                    handleOpenOverviewControl("orderType")
                                                }
                                            />
                                        ) : null}
                                    </div>
                                ) : null}
                                {!isOverviewPreviewState && isComboEligibleCategory ? (
                                    <div className="item-overview-options mt-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:gap-4">
                                        <div
                                            id={ITEM_DETAILS_SECTION_IDS.orderType}
                                            className="min-w-0 lg:w-[45%]"
                                        >
                                            <p className="text-label text-slate-400">
                                                Meal Type
                                            </p>
                                            <SegmentedControl
                                                className="mt-1.5"
                                                ariaLabel="Meal type"
                                                size="comfortable"
                                                value={comboType}
                                                onChange={setComboType}
                                                options={comboTypeOptions}
                                            />
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                            <AppIconButton
                                ref={closeButtonRef}
                                variant="muted"
                                size="md"
                                className="absolute right-0 top-0 focus-visible:outline-accent-strong"
                                onClick={handleClose}
                                aria-label={IS_CAPACITOR_BUILD ? "Back" : "Close item modal"}
                            >
                                {IS_CAPACITOR_BUILD ? <ChevronLeft size={20} strokeWidth={2.4} /> : <X size={18} strokeWidth={2.25} />}
                            </AppIconButton>
                        </section>

                        {!isOverviewPreviewState &&
                        variants &&
                        variants.length > 0 &&
                        !item.hideVariantSelector ? (
                            <div className="my-6 h-px bg-black/[0.06] dark:bg-divider sm:my-7" />
                        ) : null}

                        {!isOverviewPreviewState &&
                        variants &&
                        variants.length > 0 &&
                        !item.hideVariantSelector ? (
                            <ProductOptionsSection
                                item={item}
                                variants={variants}
                                selectedVariantId={selectedVariantId}
                                onSelectVariant={setSelectedVariantId}
                            />
                        ) : null}

                        <div className="my-6 h-px bg-black/[0.06] dark:bg-divider sm:my-7" />

                        <div className="mt-6 w-full">
                            {usesChipotleBuildReview ? (
                                chipotlePresetStage === "review" ? (
                                    <div
                                        key="chipotle-preset-review"
                                        className="preset-stage-enter grid gap-8"
                                    >
                                        <PresetBuildReview
                                            groupedEntries={
                                                chipotleGroupedSelectedIngredientEntries
                                            }
                                            portionLabelById={
                                                chipotlePresetPortionModeLabelById
                                            }
                                            ingredientNutritionById={
                                                chipotlePresetIngredientNutritionById
                                            }
                                            lockedIds={
                                                chipotleLockedIngredientIds
                                            }
                                            diffStatusById={
                                                isChipotlePrebuiltBuilderItem
                                                    ? chipotleBuildDiff.statusById
                                                    : {}
                                            }
                                            isCustomized={
                                                isChipotlePrebuiltBuilderItem &&
                                                chipotleBuildDiff.isCustomized
                                            }
                                            onResetToOriginal={
                                                handleResetChipotleToOriginal
                                            }
                                            onSelectIngredient={
                                                handleCustomizeIngredientFromOverview
                                            }
                                        />
                                        <NutritionDetailsGrid
                                            nutritionFacts={
                                                <NutritionFactsPanel
                                                    totals={chipotleAdjustedTotals}
                                                />
                                            }
                                            details={
                                                <SelectedIngredientsReviewCard
                                                    selectedBuildName={item.name}
                                                    groupedSelectedIngredientEntries={
                                                        chipotleGroupedSelectedIngredientEntries
                                                    }
                                                    lockedIngredientIds={
                                                        chipotleLockedIngredientIds
                                                    }
                                                    restaurantLogo={
                                                        item.image ?? ""
                                                    }
                                                    adjustedTotals={
                                                        chipotleAdjustedTotals
                                                    }
                                                    portionModeOptionsById={
                                                        chipotleSelectedPortionModeOptionsById
                                                    }
                                                    selectedPortionModeIdById={
                                                        chipotleSelectedPortionModeIdById
                                                    }
                                                    onPortionModeChange={
                                                        handleChipotlePortionModeChange
                                                    }
                                                />
                                            }
                                        />
                                    </div>
                                ) : (
                                <div
                                    key="chipotle-preset-customize"
                                    className="preset-stage-enter"
                                >
                                    <div>
                                        <h2 className="font-heading text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">
                                            Customize Your Build
                                        </h2>
                                        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                                            Adjust this preset before adding
                                            it to your meal.
                                        </p>
                                    </div>
                                    <div className="mt-10 grid gap-7">
                                    {chipotleIncludedIngredientDisplayItems.length >
                                    0 ? (
                                        <div>
                                            <h2 className="font-heading mb-4 text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">
                                                Included Ingredients
                                            </h2>
                                            <MenuSections
                                                restaurantId={restaurantId}
                                                items={
                                                    chipotleIncludedIngredientDisplayItems
                                                }
                                                sort={
                                                    SORT_OPTION_VALUES.DEFAULT_ORDER
                                                }
                                                groupByCategory={false}
                                                categoryMode="ingredients"
                                                hasBuildYourOwn
                                                getItemDomId={(
                                                    menuIngredientItem,
                                                ) =>
                                                    chipotleIngredientDomId(
                                                        (
                                                            menuIngredientItem.id ??
                                                            menuIngredientItem.name
                                                        ).toLowerCase(),
                                                    )
                                                }
                                                ingredientSelectionConfig={{
                                                    selectedIds: new Set(
                                                        Object.keys(
                                                            selectedChipotleIngredientItems,
                                                        ),
                                                    ),
                                                    lockedIds:
                                                        chipotleLockedIngredientIds,
                                                    onSelectionChange: (
                                                        nextItem,
                                                        selected,
                                                    ) =>
                                                        setSelectedChipotleIngredientItems(
                                                            (prev) => {
                                                                const ingredientId =
                                                                    nextItem.id ??
                                                                    nextItem.name;
                                                                if (
                                                                    chipotleLockedIngredientIds.has(
                                                                        ingredientId,
                                                                    )
                                                                )
                                                                    return prev;
                                                                if (
                                                                    !selected &&
                                                                    !isChipotleTacoItem
                                                                ) {
                                                                    const next =
                                                                        {
                                                                            ...prev,
                                                                        };
                                                                    delete next[
                                                                        ingredientId
                                                                    ];
                                                                    return next;
                                                                }
                                                                if (
                                                                    isChipotleTacoItem
                                                                ) {
                                                                    const next =
                                                                        {
                                                                            ...prev,
                                                                        };
                                                                    chipotleTacoShellIdSet.forEach(
                                                                        (tacoShellId) =>
                                                                            delete next[
                                                                                tacoShellId
                                                                            ],
                                                                    );
                                                                    next[
                                                                        ingredientId
                                                                    ] = {
                                                                        item: nextItem,
                                                                        quantity: 1,
                                                                    };
                                                                    setSelectedChipotleTacoShellId(
                                                                        ingredientId,
                                                                    );
                                                                    return next;
                                                                }
                                                                return {
                                                                    ...prev,
                                                                    [ingredientId]:
                                                                        {
                                                                            item: nextItem,
                                                                            quantity: 1,
                                                                        },
                                                                };
                                                            },
                                                        ),
                                                    selectionControlById:
                                                        isChipotleTacoItem
                                                            ? Object.fromEntries(
                                                                  [...chipotleTacoShellIdSet].map(
                                                                      (ingredientId) => [
                                                                          ingredientId,
                                                                          "radio" as const,
                                                                      ],
                                                                  ),
                                                              )
                                                            : undefined,
                                                    radioGroupNameById:
                                                        isChipotleTacoItem
                                                            ? Object.fromEntries(
                                                                  [...chipotleTacoShellIdSet].map(
                                                                      (ingredientId) => [
                                                                          ingredientId,
                                                                          "chipotle-high-protein-taco-shell",
                                                                      ],
                                                                  ),
                                                              )
                                                            : undefined,
                                                    variantOptionsById:
                                                        isChipotleTacoItem
                                                            ? Object.fromEntries(
                                                                  [...chipotleTacoShellIdSet].map(
                                                                      (ingredientId) => [
                                                                          ingredientId,
                                                                          [
                                                                              {
                                                                                  id: "3",
                                                                                  label: "3 Tacos",
                                                                              },
                                                                              {
                                                                                  id: "1",
                                                                                  label: "1 Taco",
                                                                              },
                                                                          ],
                                                                      ],
                                                                  ),
                                                              )
                                                            : undefined,
                                                    selectedVariantIdById:
                                                        isChipotleTacoItem
                                                            ? Object.fromEntries(
                                                                  [...chipotleTacoShellIdSet].map(
                                                                      (ingredientId) => [
                                                                          ingredientId,
                                                                          String(
                                                                              selectedChipotleTacoCount,
                                                                          ),
                                                                      ],
                                                                  ),
                                                              )
                                                            : undefined,
                                                    onVariantChange: (
                                                        nextItem,
                                                        variantId,
                                                    ) => {
                                                        if (!isChipotleTacoItem)
                                                            return;
                                                        const ingredientId =
                                                            nextItem.id ??
                                                            nextItem.name;
                                                        setSelectedChipotleTacoCount(
                                                            variantId === "1"
                                                                ? 1
                                                                : 3,
                                                        );
                                                        setSelectedChipotleTacoShellId(
                                                            ingredientId,
                                                        );
                                                    },
                                                }}
                                            />
                                        </div>
                                    ) : null}
                                    <div>
                                        <MenuSections
                                            restaurantId={restaurantId}
                                            items={
                                                chipotleIngredientDisplayItems
                                            }
                                            sort={
                                                SORT_OPTION_VALUES.DEFAULT_ORDER
                                            }
                                            groupByCategory
                                            categoryMode="ingredients"
                                            hasBuildYourOwn
                                            getItemDomId={(
                                                menuIngredientItem,
                                            ) =>
                                                chipotleIngredientDomId(
                                                    (
                                                        menuIngredientItem.id ??
                                                        menuIngredientItem.name
                                                    ).toLowerCase(),
                                                )
                                            }
                                            ingredientSelectionConfig={{
                                                selectedIds: new Set(
                                                    Object.keys(
                                                        selectedChipotleIngredientItems,
                                                    ),
                                                ),
                                                lockedIds:
                                                    chipotleLockedIngredientIds,
                                                onSelectionChange: (
                                                    nextItem,
                                                    selected,
                                                ) =>
                                                    setSelectedChipotleIngredientItems(
                                                        (prev) => {
                                                            const ingredientId =
                                                                nextItem.id ??
                                                                nextItem.name;
                                                            if (
                                                                chipotleLockedIngredientIds.has(
                                                                    ingredientId,
                                                                )
                                                            )
                                                                return prev;
                                                            if (!selected) {
                                                                const next = {
                                                                    ...prev,
                                                                };
                                                                delete next[
                                                                    ingredientId
                                                                ];
                                                                return next;
                                                            }
                                                            const category =
                                                                normalizeIngredientCategory(
                                                                    resolvePrimaryCategory(
                                                                        nextItem.categories,
                                                                    ),
                                                                );
                                                            const maxSelections =
                                                                getIngredientCategoryMaxSelections({
                                                                    category,
                                                                    selectedEntree:
                                                                        chipotleBuildConfiguration.selectedEntree,
                                                                    selectedKidsMeal:
                                                                        chipotleBuildConfiguration.selectedKidsMeal,
                                                                    builderConfig:
                                                                        chipotleBuilderConfig,
                                                                });
                                                            if (
                                                                typeof maxSelections ===
                                                                    "number" &&
                                                                Object.values(
                                                                    prev,
                                                                ).filter(
                                                                    (entry) =>
                                                                        normalizeIngredientCategory(
                                                                            resolvePrimaryCategory(
                                                                                entry
                                                                                    .item
                                                                                    .categories,
                                                                            ),
                                                                        ) ===
                                                                        category,
                                                                ).length >=
                                                                    maxSelections
                                                            ) {
                                                                return prev;
                                                            }
                                                            return {
                                                                ...prev,
                                                                [ingredientId]:
                                                                    {
                                                                        item: nextItem,
                                                                        quantity: 1,
                                                                    },
                                                            };
                                                        },
                                                    ),
                                                portionBadgeById:
                                                    chipotleIngredientPortionLabelById,
                                                portionModeOptionsById:
                                                    Object.fromEntries(
                                                        chipotleIngredientDisplayItems
                                                            .map(
                                                                (
                                                                    menuIngredientItem,
                                                                ) => {
                                                                    const ingredientId =
                                                                        menuIngredientItem.id ??
                                                                        menuIngredientItem.name;
                                                                    const category =
                                                                        normalizeIngredientCategory(
                                                                            resolvePrimaryCategory(
                                                                                menuIngredientItem.categories,
                                                                            ),
                                                                        );
                                                                    return [
                                                                        ingredientId,
                                                                        getChipotlePortionModeOptions(
                                                                            category,
                                                                        ),
                                                                    ] as const;
                                                                },
                                                            )
                                                            .filter(
                                                                (
                                                                    entry,
                                                                ): entry is [
                                                                    string,
                                                                    ChipotlePortionModeOption[],
                                                                ] =>
                                                                    Boolean(
                                                                        entry[1],
                                                                    ),
                                                            ),
                                                    ),
                                                selectedPortionModeIdById:
                                                    chipotleSelectedPortionModeIdById,
                                                onPortionModeChange: (
                                                    menuIngredientItem,
                                                    modeId,
                                                ) => {
                                                    const ingredientId =
                                                        menuIngredientItem.id ??
                                                        menuIngredientItem.name;
                                                    const category =
                                                        normalizeIngredientCategory(
                                                            resolvePrimaryCategory(
                                                                menuIngredientItem.categories,
                                                            ),
                                                        );
                                                    handleChipotlePortionModeChange(
                                                        ingredientId,
                                                        category,
                                                        modeId,
                                                    );
                                                },
                                            }}
                                        />
                                    </div>
                                    </div>
                                </div>
                                )
                            ) : editingCartItem && cartPreviewStage === "preview" ? (
                                <CartItemPreviewContent
                                    cartItem={editingCartItem}
                                    onOpenSection={handleOpenCartPreviewSection}
                                />
                            ) : (
                                <ItemDetailsPanel
                                    item={item}
                                    nutrition={nutrition}
                                    ingredientOnly={Boolean(item.ingredientRef)}
                                    quantityMultiplier={quantity}
                                    standardRecipeNotice={
                                        restaurantId === "starbucks"
                                            ? {
                                                  title: "Standard recipe only",
                                                  body: "Customization nutrition isn’t currently available for Starbucks. Nutrition reflects the standard recipe.",
                                              }
                                            : undefined
                                    }
                                    mealDetailImageClassName={
                                        imagePresentation.itemThumbnailImageClassName
                                    }
                                    mealDetailImageBackgroundColor={
                                        imagePresentation.imageBackgroundColor
                                    }
                                    variants={variants}
                                    selectedVariantId={selectedVariantId}
                                    onSelectVariant={setSelectedVariantId}
                                    addons={addons}
                                    ingredientItems={ingredients}
                                    menuItems={menuItems}
                                    customizationRules={customizationRules}
                                    selectedAddons={selectedAddons}
                                    onSelectAddon={(ref, addon) =>
                                        setSelectedAddons((prev) => ({
                                            ...prev,
                                            [ref]: addon ?? emptyAddon,
                                        }))
                                    }
                                    sauceSelectionCounts={selectedSauceCounts}
                                    onIncrementSauce={(addon) => {
                                        setSelectedSauceCounts((prev) => {
                                            const group =
                                                resolveAddonGroupForAddon(
                                                    addons,
                                                    addon,
                                                );
                                            const groupTotal =
                                                sumSauceSelectionsInGroup(
                                                    prev,
                                                    group,
                                                );
                                            const groupMax =
                                                group?.maxPerItem ??
                                                maxSauceSelections;
                                            if (groupTotal >= groupMax)
                                                return prev;
                                            return {
                                                ...prev,
                                                [addon.name]:
                                                    (prev[addon.name] ?? 0) + 1,
                                            };
                                        });
                                    }}
                                    onDecrementSauce={(addon) => {
                                        setSelectedSauceCounts((prev) => {
                                            const current =
                                                prev[addon.name] ?? 0;
                                            if (current <= 0) return prev;
                                            const next = { ...prev };
                                            if (current === 1)
                                                delete next[addon.name];
                                            else next[addon.name] = current - 1;
                                            return next;
                                        });
                                    }}
                                    onToggleSauce={(addon) => {
                                        setSelectedSauceCounts((prev) => {
                                            if (addon.name === "None")
                                                return {};
                                            const current =
                                                prev[addon.name] ?? 0;
                                            if (current > 0) {
                                                const next = { ...prev };
                                                delete next[addon.name];
                                                return next;
                                            }
                                            const group =
                                                resolveAddonGroupForAddon(
                                                    addons,
                                                    addon,
                                                );
                                            const groupTotal =
                                                sumSauceSelectionsInGroup(
                                                    prev,
                                                    group,
                                                );
                                            const groupMax =
                                                group?.maxPerItem ??
                                                maxSauceSelections;
                                            if (groupTotal >= groupMax)
                                                return prev;
                                            return { ...prev, [addon.name]: 1 };
                                        });
                                    }}
                                    customizationTotals={customizationTotals}
                                    showCustomizationDeltas={
                                        hasActiveCustomization
                                    }
                                    // A component-choice group (e.g. "Cheese")
                                    // has hideVariantSelector set, so it never
                                    // renders as the hero-adjacent segmented
                                    // control — it needs the in-panel Meal
                                    // Details selector as its one visible
                                    // place to choose. A real size/count
                                    // variant keeps using only the
                                    // hero-adjacent control (already rendered
                                    // above), so this stays off for it.
                                    showVariantsInDetails={
                                        item.variantGroupKind === "component"
                                    }
                                    selectedIngredientCounts={ingredientCounts}
                                    onDecrementIngredient={(ingredientId) =>
                                        setSelectedIngredientCounts((prev) => {
                                            const current =
                                                ingredientCounts[
                                                    ingredientId
                                                ] ?? 0;
                                            const nextCount = Math.max(
                                                0,
                                                current - 1,
                                            );
                                            if (nextCount === current)
                                                return prev;

                                            return {
                                                ...prev,
                                                [ingredientId]: nextCount,
                                            };
                                        })
                                    }
                                    onIncrementIngredient={(ingredientId) =>
                                        setSelectedIngredientCounts((prev) => {
                                            const ingredient =
                                                ingredientLookup.get(
                                                    ingredientId,
                                                ) ??
                                                ingredientLookup.get(
                                                    ingredientId.toLowerCase(),
                                                );
                                            const maxQuantity =
                                                ingredient?.maxQuantity;

                                            if (typeof maxQuantity !== "number")
                                                return prev;

                                            return incrementIngredientCountWithinCategoryLimit({
                                                ingredientId,
                                                resolvedIngredients,
                                                ingredientCounts,
                                                categoryMaxQuantity: ingredientId.startsWith("mcd-sauce-")
                                                    ? maxQuantity
                                                    : undefined,
                                            });
                                        })
                                    }
                                    onToggleIngredient={(ingredientId) =>
                                        setSelectedIngredientCounts((prev) => {
                                            const ingredient =
                                                ingredientLookup.get(
                                                    ingredientId,
                                                ) ??
                                                ingredientLookup.get(
                                                    ingredientId.toLowerCase(),
                                                );
                                            const maxQuantity =
                                                ingredient?.maxQuantity;
                                            if (typeof maxQuantity !== "number")
                                                return prev;

                                            const current =
                                                prev[ingredientId] ??
                                                ingredient?.defaultCount ??
                                                0;
                                            if (current > 0) {
                                                return { ...prev, [ingredientId]: 0 };
                                            }
                                            return incrementIngredientCountWithinCategoryLimit({
                                                ingredientId,
                                                resolvedIngredients,
                                                ingredientCounts,
                                                categoryMaxQuantity: ingredientId.startsWith("mcd-sauce-")
                                                    ? maxQuantity
                                                    : undefined,
                                            });
                                        })
                                    }
                                    onSelectSingleIngredient={(
                                        ingredientId,
                                        ingredientIdsInTab,
                                    ) =>
                                        setSelectedIngredientCounts((prev) => {
                                            const next = { ...prev };

                                            ingredientIdsInTab.forEach((id) => {
                                                next[id] =
                                                    id === ingredientId ? 1 : 0;
                                            });

                                            const hasChanged =
                                                ingredientIdsInTab.some(
                                                    (id) =>
                                                        (ingredientCounts[id] ??
                                                            ingredientLookup.get(
                                                                id,
                                                            )?.defaultCount ??
                                                            0) !== next[id],
                                                );
                                            if (!hasChanged) return prev;

                                            return next;
                                        })
                                    }
                                    comboType={comboType}
                                    comboSides={comboSides}
                                    comboDrinks={comboDrinks}
                                    comboBundles={comboBundles}
                                    selectedComboBundleId={selectedComboBundleId}
                                    onSelectComboBundle={setSelectedComboBundleId}
                                    selectedComboSideId={selectedComboSideId}
                                    selectedComboDrinkId={selectedComboDrinkId}
                                    onSelectComboSide={(sideId) => {
                                        const nextSide = comboSides.find(
                                            (side) =>
                                                (side.id ?? side.name) ===
                                                sideId,
                                        );
                                        setSelectedComboSideId(sideId);
                                        setSelectedComboSideVariantId(
                                            getDefaultVariantId(nextSide),
                                        );
                                    }}
                                    onSelectComboDrink={(drinkId) => {
                                        const nextDrink = comboDrinks.find(
                                            (drink) =>
                                                (drink.id ?? drink.name) ===
                                                drinkId,
                                        );
                                        setSelectedComboDrinkId(drinkId);
                                        setSelectedComboDrinkVariantId(
                                            resolveComboChoiceVariantId({
                                                config: comboConfig,
                                                role: "drink",
                                                itemId: drinkId,
                                                mealSize: comboMealSizeFromSideVariant(
                                                    selectedComboSide,
                                                    selectedComboSideVariantId,
                                                ),
                                            }) ?? getDefaultVariantId(nextDrink),
                                        );
                                    }}
                                    selectedComboSideVariantId={
                                        selectedComboSideVariantId
                                    }
                                    onSelectComboSideVariant={
                                        (variantId) => {
                                            const mealSize = comboMealSizeFromSideVariant(
                                                selectedComboSide,
                                                variantId,
                                            );
                                            setSelectedComboSideVariantId(variantId);
                                            setSelectedComboDrinkVariantId(
                                                resolveComboChoiceVariantId({
                                                    config: comboConfig,
                                                    role: "drink",
                                                    itemId: selectedComboDrinkId,
                                                    mealSize,
                                                }) ?? selectedComboDrinkVariantId,
                                            );
                                        }
                                    }
                                    selectedComboDrinkVariantId={
                                        selectedComboDrinkVariantId
                                    }
                                    onSelectComboDrinkVariant={
                                        (variantId) => {
                                            setSelectedComboDrinkVariantId(variantId);
                                        }
                                    }
                                    onCustomizeIngredients={
                                        canCustomizeViaBuildPage &&
                                        closeBehavior !== "local"
                                            ? () => {
                                                  router.push(
                                                      `/restaurant/${restaurantId}?view=ingredients&editCartItem=${editingCartItem!.id}`,
                                                      { scroll: false },
                                                  );
                                              }
                                            : undefined
                                    }
                                />
                            )}
                        </div>
                    </div>
                </div>

                <ItemModalStickyFooter
                    macros={{
                        calories: Math.round(
                            (usesChipotleBuildReview
                                ? chipotleAdjustedTotals.calories
                                : (nutrition.calories ?? 0)) * quantity,
                        ),
                        protein: Math.round(
                            (usesChipotleBuildReview
                                ? chipotleAdjustedTotals.protein
                                : (nutrition.protein ?? 0)) * quantity,
                        ),
                        carbs: Math.round(
                            (usesChipotleBuildReview
                                ? chipotleAdjustedTotals.carbs
                                : (nutrition.carbs ?? 0)) * quantity,
                        ),
                        totalFat: Math.round(
                            (usesChipotleBuildReview
                                ? chipotleAdjustedTotals.totalFat
                                : (nutrition.totalFat ?? 0)) * quantity,
                        ),
                    }}
                    state={
                        usesChipotleBuildReview
                            ? chipotlePresetStage === "customize"
                                ? {
                                      mode: "customize",
                                      onBackToOverview:
                                          handleCancelChipotleCustomize,
                                      onSaveChanges:
                                          handleSaveChipotleCustomize,
                                  }
                                : {
                                      mode: "preview",
                                      quantity,
                                      itemName: item.name,
                                      onIncrementQuantity:
                                          handleIncrementQuantity,
                                      onDecrementQuantity:
                                          handleDecrementQuantity,
                                      onCustomize:
                                          handleEnterChipotleCustomize,
                                      customizeLabel:
                                          chipotleCustomizeButtonLabel,
                                      // This stage is the Preview/Overview
                                      // read-out, same as the standard cart
                                      // item's Preview footer — when opened
                                      // from the cart (editingCartItem set),
                                      // "Update" wrongly implies an edit is
                                      // being actively saved here, so it
                                      // reads as "Done" instead, matching
                                      // the standard item Preview button.
                                      // Adding a brand-new item keeps its
                                      // real "Add to Cart" label.
                                      primaryLabel: editingCartItem
                                          ? "Done"
                                          : submitButtonLabel,
                                      onPrimaryAction: submitCartItem,
                                      primaryDisabled: !isComboSelectionComplete || !areIngredientSelectionsComplete,
                                  }
                            : editingCartItem && cartPreviewStage === "preview"
                              ? {
                                    mode: "preview",
                                    quantity,
                                    itemName: item.name,
                                    onIncrementQuantity:
                                        handleIncrementQuantity,
                                    onDecrementQuantity:
                                        handleDecrementQuantity,
                                    onCustomize: () =>
                                        setCartPreviewStage("edit"),
                                    primaryLabel: "Done",
                                    onPrimaryAction: handleClose,
                                }
                              : editingCartItem
                                ? {
                                      mode: "customize",
                                      onBackToOverview:
                                          handleBackToCartPreviewOverview,
                                      onSaveChanges:
                                          handleSaveCartItemChanges,
                                      saveLabel: "Save Changes",
                                      saveDisabled: !isComboSelectionComplete || !areIngredientSelectionsComplete,
                                  }
                                : {
                                      mode: "preview",
                                      quantity,
                                      itemName: item.name,
                                      onIncrementQuantity:
                                          handleIncrementQuantity,
                                      onDecrementQuantity:
                                          handleDecrementQuantity,
                                      primaryLabel: submitButtonLabel,
                                      onPrimaryAction: submitCartItem,
                                      primaryDisabled: !isComboSelectionComplete || !areIngredientSelectionsComplete,
                                  }
                    }
                />
            </div>
        </div>
    );
}
