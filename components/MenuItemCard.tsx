"use client";

import type { CardDisplayMode } from "@/lib/menuItemCard/rankingMacroDisplay";

import { useEffect, useEffectEvent, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useRouteQuery } from "@/components/RouteQuery";
import { ChevronDown } from "lucide-react";
import type { IngredientItem, ItemVariant, MenuItem, ResolvedAddonGroups, RestaurantCustomizationRules } from "@/types/menu";
import ItemDetailsPanel, { resolvePanelIngredients } from "./ItemDetailsPanel";
import {
  getDefaultVariantId,
  sumNutrition,
} from "@/lib/menuItemCalculations";
import IngredientCompactCard from "./menu-item-card/IngredientCompactCard";
import MenuItemCardHeader from "./menu-item-card/MenuItemCardHeader";
import MenuItemMacroSummary from "./menu-item-card/MenuItemMacroSummary";
import ProteinScorePill from "./menu-item-card/ProteinScorePill";
import MacroStat from "./nutrition/MacroStat";
import MenuCardActions from "./menu-item-card/MenuCardActions";
import SurfaceCard from "@/components/ui/SurfaceCard";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import CartCardActions from "./menu-item-card/CartCardActions";
import { useMenuItemCartAdapter } from "./menu-item-card/useMenuItemCartAdapter";
import { trackAddToCart } from "@/lib/analytics";
import { getCartItemAddToCartAnalytics } from "@/lib/cart/itemAccessors";
import { useMenuItemConfiguration } from "./menu-item-card/useMenuItemConfiguration";
import {
  isChipotleEditablePresetBuildItem,
} from "@/lib/restaurantBuilders/chipotle/highProtein";
import { parseIncludedIngredientEntry } from "@/lib/itemIngredients";

import { comboMealSizeFromSideVariant, isComboMealSelectionComplete, resolveComboBundleOptions, resolveComboChoiceVariantId, resolveComboDrinkOptions, resolveComboMealConfig, resolveComboSideOptions } from "@/lib/comboMeals";
import { getDefaultMenuItemNutrition, getProteinPer100Calories, getProteinScoreTier, normalizeNutrition } from "@/lib/nutrition";
import { resolveFinalizedCartConfiguration, type CartConfigurationPayload } from "@/lib/menuItemCard/finalizedCartConfiguration";
import type { RankMetric } from "@/lib/menuSections/sortOptions";
import type { ComparativeLabelKind } from "@/lib/menuSections/comparativeLabels";
import { getRestaurantImagePresentation } from "@/lib/restaurantPresentation";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { incrementIngredientCountWithinCategoryLimit } from "@/lib/menuItemCard/ingredientCountCustomization";
import { useGlobalItemPreview } from "@/components/GlobalItemPreviewContext";
import { getMenuItemDetailsHref } from "@/lib/menuSections/ranking";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

// Same portion multipliers already used across the build-your-own portion
// modes (light/normal/extra for rice, beans, toppings; normal/double for
// proteins) — reused here for the read-only "View All Ingredients"
// comparison card's own, uncontrolled portion toggle, never for the
// controlled build flow (that flow always supplies its own already-scaled
// nutrition and its own selected portion mode).
const READ_ONLY_PORTION_MODE_MULTIPLIERS: Record<string, number> = {
  light: 0.5,
  normal: 1,
  extra: 2,
  double: 2,
};

function toMacroNumber(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return 0;
  return Math.round(value);
}

function QuickVariantDropdown({
  value,
  options,
  ariaLabel,
  onChange,
}: {
  value?: string;
  options: Array<{ id: string; label: string }>;
  ariaLabel: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const selectedLabel = options.find((option) => option.id === value)?.label ?? options[0]?.label ?? "Select";

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open, wrapperRef]);

  return (
    <div ref={(node) => { wrapperRef.current = node; }} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-7 max-w-[160px] items-center justify-between gap-1.5 rounded-full border border-slate-300 dark:border-control bg-slate-50 dark:bg-surface-subtle px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-white dark:hover:bg-surface-hover"
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-slate-500 dark:text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="absolute bottom-[calc(100%+6px)] left-0 z-40 w-max min-w-full overflow-hidden rounded-xl border border-black/15 bg-white dark:bg-surface-card p-1.5 shadow-[0_12px_28px_rgba(0,0,0,0.14)]">
          {options.map((option) => {
            const active = option.id === value;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onChange(option.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                  active ? "bg-black text-white" : "text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-surface-hover"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}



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

type MenuItemCardData = {
  restaurantId: string;
  item: MenuItem;
  addons?: ResolvedAddonGroups;
  ingredientItems?: IngredientItem[];
  menuItems?: MenuItem[];
  customizationRules?: RestaurantCustomizationRules;
};

type MenuItemCardMenuBehavior = {
  // Display-only category rank; keep configured ingredient nutrition intact.
  ingredientRank?: number;
  rankIndex?: number;
  isTopRanked?: boolean;
  itemHref?: string;
  rankMetric?: RankMetric;
  cardDisplayOverride?: CardDisplayMode;
  comparativeLabel?: ComparativeLabelKind;
  resultLayout?: "list" | "grid";
};

type MenuItemCardCartBehavior = {
  quantity?: number;
  onIncrement?: () => void;
  onDecrement?: () => void;
  onModify?: () => void;
  summaryLine?: string;
  cartItemId?: string;
  initialVariantId?: string;
  initialSelectionDetailsLabel?: string;
  initialCustomizations?: string[];
  onConfigurationChange?: (next: CartConfigurationPayload) => void;
  suppressRemovedIngredientCustomizations?: boolean;
};

type MenuItemCardIngredientSelection = {
  displayMode?: "default" | "ingredient-compact";
  isSelected?: boolean;
  isLocked?: boolean;
  isUnavailable?: boolean;
  unavailableReason?: string;
  onSelectionChange?: (item: MenuItem, selected: boolean) => void;
  selectionControl?: "checkbox" | "radio";
  radioGroupName?: string;
  variantOptions?: Array<{ id: string; label: string }>;
  selectedVariantId?: string;
  portionBadge?: string;
  portionModeOptions?: Array<{ id: string; label: string; disabled?: boolean }>;
  selectedPortionModeId?: string;
  onPortionModeChange?: (modeId: string) => void;
  onVariantChange?: (variantId: string) => void;
  // Comparison-only rendering ("View All Ingredients"): no click/selection
  // interaction, plus a category badge next to the name since there's no
  // per-category section heading in that flat view to convey it instead.
  readOnly?: boolean;
  categoryLabel?: string;
  // Optional scroll target id for the card's root element — used by the
  // preset Overview cards' "jump to this ingredient in Customize" shortcut.
  domId?: string;
};

type MenuItemCardDetailPanelBehavior = {
  flattenIngredientList?: boolean;
  lockedIngredientIds?: string[];
  showDetailsButton?: boolean;
  ingredientOnly?: boolean;
};

type MenuItemCardProps = MenuItemCardData & {
  menu?: MenuItemCardMenuBehavior;
  cart?: MenuItemCardCartBehavior;
  ingredientSelection?: MenuItemCardIngredientSelection;
  detailPanel?: MenuItemCardDetailPanelBehavior;
};

export default function MenuItemCard({
  restaurantId,
  item,
  addons,
  ingredientItems,
  menuItems,
  customizationRules,
  menu,
  cart,
  ingredientSelection,
  detailPanel,
}: MenuItemCardProps) {
  const mode = cart ? "cart" : "menu";
  const rankIndex = menu?.rankIndex;
  const isTopRanked = menu?.isTopRanked;
  const itemHref = menu?.itemHref;
  const comparativeLabel = menu?.comparativeLabel;
  const resultLayout = menu?.resultLayout ?? "list";
  const cartQuantity = cart?.quantity ?? 1;
  const onCartIncrement = cart?.onIncrement;
  const onCartDecrement = cart?.onDecrement;
  const onCartModify = cart?.onModify;
  const cartSummaryLine = cart?.summaryLine;
  const cartItemId = cart?.cartItemId;
  const initialCartVariantId = cart?.initialVariantId;
  const initialCartSelectionDetailsLabel = cart?.initialSelectionDetailsLabel;
  const initialCartCustomizations = cart?.initialCustomizations;
  const onCartConfigurationChange = cart?.onConfigurationChange;
  const suppressRemovedIngredientCustomizationsInCart = cart?.suppressRemovedIngredientCustomizations ?? false;
  const displayMode = ingredientSelection?.displayMode ?? "default";
  const controlledIngredientSelected = ingredientSelection?.isSelected;
  const isIngredientLocked = ingredientSelection?.isLocked ?? false;
  const isIngredientUnavailable = ingredientSelection?.isUnavailable ?? false;
  const ingredientUnavailableReason = ingredientSelection?.unavailableReason;
  const onIngredientSelectionChange = ingredientSelection?.onSelectionChange;
  const ingredientSelectionControl = ingredientSelection?.selectionControl ?? "checkbox";
  const ingredientVariantOptions = ingredientSelection?.variantOptions;
  const selectedIngredientVariantId = ingredientSelection?.selectedVariantId;
  const ingredientPortionBadge = ingredientSelection?.portionBadge;
  const ingredientPortionModeOptions = ingredientSelection?.portionModeOptions;
  const selectedIngredientPortionModeId = ingredientSelection?.selectedPortionModeId;
  const onIngredientPortionModeChange = ingredientSelection?.onPortionModeChange;
  const onIngredientVariantChange = ingredientSelection?.onVariantChange;
  const isIngredientReadOnly = ingredientSelection?.readOnly ?? false;
  const ingredientCategoryLabel = ingredientSelection?.categoryLabel;
  const ingredientDomId = ingredientSelection?.domId;
  const flattenIngredientListInDetails = detailPanel?.flattenIngredientList ?? false;
  const lockedIngredientIdsInDetails = detailPanel?.lockedIngredientIds;
  const showDetailsButton = detailPanel?.showDetailsButton ?? true;
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useRouteQuery();
  const { openPreview } = useGlobalItemPreview();
  const id = useId();
  const shouldOpenModalOnCardClick = mode !== "cart" && Boolean(itemHref) && showDetailsButton;
  const variants = item.variants?.length ? item.variants : null;
  // Rankings view (rankIndex is only ever set from the Rankings list, see
  // MenuSections) still shows the variant pill for single-variant items —
  // just disabled and chevron-less — instead of falling back to the plain
  // size chip, so every ranked row reads with the same control.
  const isSingleVariantInRankingView =
    typeof rankIndex === "number" && Boolean(variants) && variants!.length === 1;
  const hasVariantDropdown = Boolean(
    variants && !item.hideVariantSelector && (variants.length > 1 || isSingleVariantInRankingView)
  );
  const variantSelectorDisabled = Boolean(item.disableVariantSelector) || isSingleVariantInRankingView;
  const defaultVariantId = useMemo(() => {
    if (!variants) return "";
    if (item.defaultVariantId && variants.some((variant) => variant.id === item.defaultVariantId)) {
      return item.defaultVariantId;
    }
    return variants[0]?.id ?? "";
  }, [item.defaultVariantId, variants]);
  const [selectedVariantId, setSelectedVariantId] = useState(initialCartVariantId ?? defaultVariantId);
  const [isAddFeedbackVisible, setIsAddFeedbackVisible] = useState(false);
  const [isIngredientSelected, setIsIngredientSelected] = useState(controlledIngredientSelected ?? false);
  // Local, per-card portion toggle for the read-only comparison card —
  // never wired to any other card or to build state, so changing one
  // ingredient's portion can never affect another's.
  const [localPortionModeId, setLocalPortionModeId] = useState<string | undefined>(undefined);
  // Same idea as localPortionModeId above, but for a read-only card whose
  // "variants" are actually distinct context nutrition records (e.g. View
  // All Ingredients' consolidated Tortilla cards: 1 Taco / 3 Tacos / Kids)
  // rather than a fixed portion multiplier — selecting one must swap in
  // that variant's own real macros, not scale the base nutrition.
  const [localVariantId, setLocalVariantId] = useState<string | undefined>(undefined);
  const { requestAddItem, updateQuantity, getMatchingItem } = useMenuItemCartAdapter();
  const isLocalVariantMode =
    isIngredientReadOnly &&
    !(ingredientPortionModeOptions && ingredientPortionModeOptions.length > 0) &&
    Boolean(ingredientVariantOptions?.length) &&
    Boolean(variants?.length);
  const effectiveSelectedVariantId = isLocalVariantMode
    ? (localVariantId ?? defaultVariantId)
    : displayMode === "ingredient-compact" && selectedIngredientVariantId
      ? selectedIngredientVariantId
      : selectedVariantId;
  const selectedVariant = variants?.find((variant) => variant.id === effectiveSelectedVariantId);
  const selectedItemImage = selectedVariant?.image ?? item.image;
  const localVariantNutrition = isLocalVariantMode ? selectedVariant?.nutrition : undefined;
  const isCartMode = mode === "cart";

  const resolvedIngredients = useMemo(
    () => resolvePanelIngredients(item, ingredientItems, addons, menuItems ?? [], variants, selectedVariantId, customizationRules),
    [addons, customizationRules, ingredientItems, item, menuItems, selectedVariantId, variants]
  );

  const {
    selectedAddons,
    setSelectedAddons,
    selectedSauceCounts,
    setSelectedSauceCounts,
    selectedIngredientCounts,
    setSelectedIngredientCounts,
    comboType,
    parsedInitialComboCustomization,
    resetConfiguration,
  } = useMenuItemConfiguration({
    mode,
    item,
    addons,
    initialCartSelectionDetailsLabel,
    initialCartCustomizations,
    resolvedIngredients,
  });

  const ingredientLookup = useMemo(() => {
    const lookup = new Map<string, (typeof resolvedIngredients)[number]>();

    resolvedIngredients.forEach((ingredient) => {
      lookup.set(ingredient.id, ingredient);
      lookup.set(ingredient.id.toLowerCase(), ingredient);
      lookup.set(ingredient.label.toLowerCase(), ingredient);
    });

    return lookup;
  }, [resolvedIngredients]);

  const comboConfig = useMemo(
    () => resolveComboMealConfig(restaurantId, item, menuItems, selectedVariantId),
    [item, menuItems, restaurantId, selectedVariantId]
  );
  const isComboEligibleCategory = Boolean(comboConfig);
  const comboBundles = useMemo(
    () => resolveComboBundleOptions(restaurantId, item, menuItems, selectedVariantId),
    [item, menuItems, restaurantId, selectedVariantId]
  );
  const comboSides = useMemo(
    () => resolveComboSideOptions(restaurantId, item, menuItems, selectedVariantId),
    [item, menuItems, restaurantId, selectedVariantId]
  );
  const comboDrinks = useMemo(
    () => resolveComboDrinkOptions(restaurantId, item, menuItems, selectedVariantId),
    [item, menuItems, restaurantId, selectedVariantId]
  );
  const [selectedComboSideId, setSelectedComboSideId] = useState<string | undefined>(() => {
    const matchedSide = comboSides.find((side) => side.name === parsedInitialComboCustomization.sideName);
    return matchedSide ? (matchedSide.id ?? matchedSide.name) : comboConfig?.defaultSideId;
  });
  const [selectedComboDrinkId, setSelectedComboDrinkId] = useState<string | undefined>(() => {
    const matchedDrink = comboDrinks.find((drink) => drink.name === parsedInitialComboCustomization.drinkName);
    return matchedDrink ? (matchedDrink.id ?? matchedDrink.name) : comboConfig?.defaultDrinkId;
  });
  const [selectedComboSideVariantId, setSelectedComboSideVariantId] = useState<string | undefined>(() => {
    const matchedSide = comboSides.find((side) => side.name === parsedInitialComboCustomization.sideName);
    const sideVariants: ItemVariant[] = matchedSide?.variants ?? [];
    const matchedVariant = sideVariants.find((variant) => variant.label === parsedInitialComboCustomization.sideVariantLabel);
    return matchedVariant?.id ?? getDefaultVariantId(matchedSide);
  });
  const [selectedComboDrinkVariantId, setSelectedComboDrinkVariantId] = useState<string | undefined>(() => {
    const matchedDrink = comboDrinks.find((drink) => drink.name === parsedInitialComboCustomization.drinkName);
    const drinkVariants: ItemVariant[] = matchedDrink?.variants ?? [];
    const matchedVariant = drinkVariants.find((variant) => variant.label === parsedInitialComboCustomization.drinkVariantLabel);
    return matchedVariant?.id ?? getDefaultVariantId(matchedDrink);
  });
  const [storedComboBundleId, setSelectedComboBundleId] = useState<string | undefined>(comboConfig?.defaultBundleId);
  const selectedComboBundleId = comboConfig?.bundleOptions?.some((option) => option.id === storedComboBundleId)
    ? storedComboBundleId
    : comboConfig?.defaultBundleId;
  // Reconcile a no-longer-available bundle before committing this render.
  if (storedComboBundleId !== selectedComboBundleId) {
    setSelectedComboBundleId(selectedComboBundleId);
  }

  const retainedCustomizations = useMemo(() => {
    if (!initialCartCustomizations || initialCartCustomizations.length === 0) return [];

    const addonNames = new Set<string>();
    for (const ref of item.addonRefs ?? []) {
      for (const addon of addons?.[ref]?.items ?? []) {
        addonNames.add(addon.name);
      }
    }

    const ingredientLabels = new Set(
      resolvedIngredients
        .filter((ingredient) => !ingredient.isNoneOption)
        .map((ingredient) => ingredient.label.toLowerCase())
    );

    return initialCartCustomizations.filter((label) => {
      const normalized = label.replace(/^\+\s*/, "").trim();
      const ingredientMatch = normalized.match(/^(.*?):\s*(Removed|(\d+(?:\.\d+)?)x|Remove|Extra)$/i);
      const isIngredientCustomization =
        ingredientMatch ? ingredientLabels.has(ingredientMatch[1].trim().toLowerCase()) : false;

      return !addonNames.has(normalized) && !isIngredientCustomization && normalized !== "Combo Meal" && !/^Size:\s*/i.test(normalized) && !/^Side:\s*/i.test(normalized) && !/^Drink:\s*/i.test(normalized);
    });
  }, [addons, initialCartCustomizations, item.addonRefs, resolvedIngredients]);

  const finalizedCartConfiguration = useMemo(
    () => resolveFinalizedCartConfiguration({
      restaurantId,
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
      comboBundles,
      isComboEligibleCategory,
      comboType,
      selectedComboSideId,
      selectedComboDrinkId,
      selectedComboSideVariantId,
      selectedComboDrinkVariantId,
      selectedComboBundleId,
      suppressRemovedIngredientCustomizationsInCart,
      retainedCustomizationLabels: isCartMode ? retainedCustomizations : [],
      ingredientItems,
    }),
    [addons, comboBundles, comboDrinks, comboSides, comboType, defaultVariantId, ingredientItems, isCartMode, isComboEligibleCategory, item, restaurantId, resolvedIngredients, retainedCustomizations, selectedAddons, selectedComboBundleId, selectedComboDrinkId, selectedComboDrinkVariantId, selectedComboSideId, selectedComboSideVariantId, selectedIngredientCounts, selectedSauceCounts, selectedVariantId, suppressRemovedIngredientCustomizationsInCart, variants]
  );

  const {
    selectedVariant: selectedVariantForCart,
    baseNutrition,
    ingredientCounts,
    activeAddons,
    addonTotals,
    ingredientCountTotals,
    comboNutritionTotals,
    selectedComboSide,
    selectedComboDrink,
    selectedComboSideVariant,
    selectedComboDrinkVariant,
    customizations,
    duplicateMatchingConfiguration,
    nutritionPerItem: configuredNutrition,
  } = finalizedCartConfiguration;

  // Ranked cards display catalog macros, never ingredient/customization totals.
  const nutrition = typeof rankIndex === "number" ? getDefaultMenuItemNutrition(item) : configuredNutrition;

  const customizationTotals = useMemo(
    () => ({
      calories: addonTotals.calories + ingredientCountTotals.calories + comboNutritionTotals.calories,
      protein: addonTotals.protein + ingredientCountTotals.protein + comboNutritionTotals.protein,
      carbs: addonTotals.carbs + ingredientCountTotals.carbs + comboNutritionTotals.carbs,
      totalFat: addonTotals.totalFat + ingredientCountTotals.totalFat + comboNutritionTotals.totalFat,
    }),
    [addonTotals, comboNutritionTotals, ingredientCountTotals]
  );

  const hasMods = useMemo(
    () =>
      activeAddons.length > 0 ||
      Object.values(selectedSauceCounts).some((count) => count > 0) ||
      resolvedIngredients.some((ingredient) => (ingredientCounts[ingredient.id] ?? ingredient.defaultCount) !== ingredient.defaultCount) ||
      (isComboEligibleCategory && comboType === "combo-meal" && Boolean(selectedComboSide || selectedComboDrink)),
    [activeAddons.length, comboType, ingredientCounts, isComboEligibleCategory, resolvedIngredients, selectedComboDrink, selectedComboSide, selectedSauceCounts]
  );

  const hasActiveCustomization = useMemo(
    () =>
      customizationTotals.calories !== 0 ||
      customizationTotals.protein !== 0 ||
      customizationTotals.carbs !== 0 ||
      customizationTotals.totalFat !== 0,
    [customizationTotals]
  );

  function resetMods() {
    resetConfiguration();
  }

  const calories = nutrition.calories;
  const protein = nutrition.protein;
  const carbs = nutrition.carbs;
  const totalFat = nutrition.totalFat;
  const proteinScore = useMemo(
    () => getProteinPer100Calories(protein ?? 0, calories ?? 0),
    [protein, calories]
  );
  const proteinScoreTier = typeof proteinScore === "number" ? getProteinScoreTier(proteinScore) : undefined;
  const mainItemOnlyNutrition = useMemo(
    () =>
      normalizeNutrition({
        ...baseNutrition,
        calories: sumNutrition(
          baseNutrition.calories,
          addonTotals.calories + ingredientCountTotals.calories
        ),
        protein: sumNutrition(
          baseNutrition.protein,
          addonTotals.protein + ingredientCountTotals.protein
        ),
        carbs: sumNutrition(
          baseNutrition.carbs,
          addonTotals.carbs + ingredientCountTotals.carbs
        ),
        totalFat: sumNutrition(
          baseNutrition.totalFat,
          addonTotals.totalFat + ingredientCountTotals.totalFat
        ),
      }),
    [addonTotals, baseNutrition, ingredientCountTotals]
  );
  const quickMainName =
    comboType === "combo-meal"
      ? item.name.replace(/\s+combo\b/i, "").trim()
      : item.name;

  const rank = typeof rankIndex === "number" ? rankIndex + 1 : null;
  // Only High Protein Menu cards (editable meals and Protein Cups alike)
  // get the full-cover crop — standard items (Chips & Sides, drinks, sauces,
  // normal entrees, etc.) keep the normal contained image treatment.
  const imagePresentation = getRestaurantImagePresentation(restaurantId);
  const quantityMultiplier = isCartMode ? Math.max(cartQuantity, 1) : 1;
  const displayCalories = (calories ?? 0) * quantityMultiplier;
  const displayProtein = (protein ?? 0) * quantityMultiplier;
  const displayCarbs = (carbs ?? 0) * quantityMultiplier;
  const displayFat = (totalFat ?? 0) * quantityMultiplier;
  const highProteinIngredientSummaryLine = useMemo(() => {
    if (!isChipotleEditablePresetBuildItem(item, restaurantId)) return undefined;
    const ingredientLabelById = new Map(
      (ingredientItems ?? []).map((ingredient) => [
        (ingredient.id ?? ingredient.name).toLowerCase(),
        ingredient.name,
      ])
    );
    const labels = (item.ingredients ?? [])
      .map((entry) => {
        const parsed = parseIncludedIngredientEntry(entry);
        if (!parsed) return null;
        const ingredientName =
          ingredientLabelById.get(parsed.ingredientId.toLowerCase()) ?? parsed.ingredientId;
        const countLabel = Number.isInteger(parsed.defaultCount)
          ? parsed.defaultCount.toFixed(0)
          : parsed.defaultCount.toString();
        return `${ingredientName} (${countLabel}x)`;
      })
      .filter((label): label is string => Boolean(label));

    return labels.length > 0 ? labels.join(" • ") : undefined;
  }, [ingredientItems, item, restaurantId]);
  const isCartPage = pathname === "/cart";
  const useCartQuickEditPanel = isCartMode && isCartPage;
  const matchingCartItem = useMemo(() => {
    if (isCartMode) return undefined;

    return getMatchingItem({
      restaurantId,
      itemId: item.id ?? item.name,
      ...duplicateMatchingConfiguration,
    });
  }, [duplicateMatchingConfiguration, getMatchingItem, isCartMode, item.id, item.name, restaurantId]);
  const isComboSelectionComplete = isComboMealSelectionComplete({
    config: comboConfig,
    comboType,
    selectedSideId: selectedComboSideId,
    selectedSideVariantId: selectedComboSideVariantId,
    selectedDrinkId: selectedComboDrinkId,
    selectedDrinkVariantId: selectedComboDrinkVariantId,
    selectedBundleId: selectedComboBundleId,
  });

  const emitCartConfiguration = (
    nextVariantId: string,
    nextAddons: Partial<Record<string, MenuItem>>,
    nextSauceCounts: Record<string, number>,
    nextSelectedIngredientCounts: Record<string, number> = ingredientCounts,
    nextComboType: "just-item" | "combo-meal" = comboType,
    nextComboSideId: string | undefined = selectedComboSideId,
    nextComboDrinkId: string | undefined = selectedComboDrinkId,
    nextComboSideVariantId: string | undefined = selectedComboSideVariantId,
    nextComboDrinkVariantId: string | undefined = selectedComboDrinkVariantId
  ) => {
    if (!isCartMode || !onCartConfigurationChange || !cartItemId) return;

    const nextConfiguration = resolveFinalizedCartConfiguration({
      restaurantId,
      item,
      variants,
      selectedVariantId: nextVariantId,
      defaultVariantId,
      resolvedIngredients,
      selectedIngredientCounts: nextSelectedIngredientCounts,
      selectedAddons: nextAddons,
      selectedSauceCounts: nextSauceCounts,
      addons,
      comboSides,
      comboDrinks,
      comboBundles,
      isComboEligibleCategory,
      comboType: nextComboType,
      selectedComboSideId: nextComboSideId,
      selectedComboDrinkId: nextComboDrinkId,
      selectedComboSideVariantId: nextComboSideVariantId,
      selectedComboDrinkVariantId: nextComboDrinkVariantId,
      selectedComboBundleId,
      suppressRemovedIngredientCustomizationsInCart,
      retainedCustomizationLabels: retainedCustomizations,
      ingredientItems,
    });

    onCartConfigurationChange(nextConfiguration.cartConfigurationPayload);
  };

  const emitCartConfigurationFromEffect = useEffectEvent(emitCartConfiguration);

  useEffect(() => {
    if (!isCartMode || !isComboEligibleCategory) return;

    emitCartConfigurationFromEffect(
      selectedVariantId,
      selectedAddons,
      selectedSauceCounts,
      ingredientCounts,
      comboType,
      selectedComboSideId,
      selectedComboDrinkId,
      selectedComboSideVariantId,
      selectedComboDrinkVariantId
    );
  }, [
    comboType,
    ingredientCounts,
    isCartMode,
    isComboEligibleCategory,
    selectedAddons,
    selectedComboDrinkId,
    selectedComboDrinkVariantId,
    selectedComboSideId,
    selectedComboSideVariantId,
    selectedSauceCounts,
    selectedVariantId,
  ]);

  const openItemDetails = () => {
    if (shouldOpenModalOnCardClick && itemHref) {
      if (IS_CAPACITOR_BUILD) {
        void openPreview(restaurantId, item, effectiveSelectedVariantId);
        return;
      }
      const query = searchParams.toString();
      router.push(getMenuItemDetailsHref(itemHref, query, effectiveSelectedVariantId), { scroll: false });
      return;
    }
    setOpen(true);
  };

  const handleCardActivate = () => {
    if (shouldOpenModalOnCardClick && itemHref) {
      if (IS_CAPACITOR_BUILD) {
        void openPreview(restaurantId, item, effectiveSelectedVariantId);
        return;
      }
      const query = searchParams.toString();
      router.push(getMenuItemDetailsHref(itemHref, query, effectiveSelectedVariantId), { scroll: false });
      return;
    }
    setOpen((v) => !v);
  };

  const handleAddToCart = () => {
    if (isAddFeedbackVisible) return;
    if (!isComboSelectionComplete) return;

    if (matchingCartItem) {
      updateQuantity(matchingCartItem.id, matchingCartItem.quantity + 1, { markAsJustAdded: true });
      // This "Add" click merges into an already-present identical cart line
      // (same item/variant/customization) instead of creating a new one —
      // still a genuine add-to-cart action, so track it with quantity 1 (the
      // delta this click actually added), not the line's resulting total.
      trackAddToCart(getCartItemAddToCartAnalytics(matchingCartItem, 1));
      setIsAddFeedbackVisible(true);
    } else {
      requestAddItem(
        {
          id: crypto.randomUUID(),
          restaurantId,
          itemId: item.id ?? item.name,
          name: item.name,
          image: selectedVariantForCart?.image ?? item.image,
          imagePresentation: item.imagePresentation,
          variantId: selectedVariantForCart?.id,
          customizations,
          quantity: 1,
          selection: finalizedCartConfiguration.selection,
          nutritionPerItem: nutrition,
          macrosPerItem: finalizedCartConfiguration.macrosPerItem,
        },
        () => setIsAddFeedbackVisible(true)
      );
    }
  };

  useEffect(() => {
    if (!isAddFeedbackVisible) return;

    const timeout = window.setTimeout(() => {
      setIsAddFeedbackVisible(false);
    }, 1000);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [isAddFeedbackVisible]);

  const ingredientSelectionState = controlledIngredientSelected ?? isIngredientSelected;
  const isIngredientSelectionDisabled = isIngredientLocked || isIngredientUnavailable;
  const ingredientDisabledReason = isIngredientLocked
    ? "Included in this entree"
    : ingredientUnavailableReason;

  if (displayMode === "ingredient-compact") {
    const activeCompactOptions =
      ingredientPortionModeOptions && ingredientPortionModeOptions.length > 0
        ? ingredientPortionModeOptions
        : ingredientVariantOptions;
    // Read-only comparison cards never receive a controlled portion mode
    // (selectedPortionModeIdById is a build-flow-only concern) — so
    // "portion options exist, but nothing controls them" is exactly the
    // read-only-with-portions case, handled with this card's own local
    // state instead of the controlled build-flow wiring below.
    const isLocalPortionMode =
      isIngredientReadOnly && Boolean(ingredientPortionModeOptions?.length);
    const effectiveLocalPortionModeId = isLocalPortionMode
      ? (localPortionModeId ??
        ingredientPortionModeOptions?.find((option) => option.id === "normal")?.id ??
        ingredientPortionModeOptions?.[0]?.id)
      : undefined;
    const selectedCompactOptionId = ingredientPortionModeOptions
      ? isLocalPortionMode
        ? effectiveLocalPortionModeId
        : selectedIngredientPortionModeId
      : isLocalVariantMode
        ? effectiveSelectedVariantId
        : selectedIngredientVariantId;
    const localPortionMultiplier =
      isLocalPortionMode && effectiveLocalPortionModeId
        ? (READ_ONLY_PORTION_MODE_MULTIPLIERS[effectiveLocalPortionModeId] ?? 1)
        : 1;
    const displayCalories = localVariantNutrition?.calories ?? calories;
    const displayProtein = localVariantNutrition?.protein ?? protein;
    const displayCarbs = localVariantNutrition?.carbs ?? carbs;
    const displayTotalFat = localVariantNutrition?.totalFat ?? totalFat;
    const displayFiber = localVariantNutrition ? localVariantNutrition.fiber : nutrition.fiber;

    return (
      <IngredientCompactCard
        rankMetric={restaurantId === "chipotle" ? menu?.rankMetric : undefined}
        cardDisplayOverride={restaurantId === "chipotle" ? menu?.cardDisplayOverride : undefined}
        fiber={displayFiber === undefined ? undefined : displayFiber * localPortionMultiplier}
        rank={menu?.ingredientRank}
        layout={resultLayout}
        compactMobileControls={restaurantId === "chipotle"}
        item={item}
        domId={ingredientDomId}
        selectedItemImage={selectedItemImage}
        ingredientSelectionState={ingredientSelectionState}
        isIngredientSelectionDisabled={isIngredientSelectionDisabled}
        isIngredientLocked={isIngredientLocked}
        ingredientSelectionControl={ingredientSelectionControl}
        ingredientDisabledReason={ingredientDisabledReason}
        ingredientPortionBadge={ingredientPortionBadge}
        isIngredientUnavailable={isIngredientUnavailable}
        ingredientUnavailableReason={ingredientUnavailableReason}
        activeCompactOptions={activeCompactOptions}
        selectedCompactOptionId={selectedCompactOptionId}
        calories={displayCalories !== undefined ? Math.round(displayCalories * localPortionMultiplier) : displayCalories}
        protein={displayProtein !== undefined ? Math.round(displayProtein * localPortionMultiplier) : displayProtein}
        carbs={displayCarbs !== undefined ? Math.round(displayCarbs * localPortionMultiplier) : displayCarbs}
        totalFat={displayTotalFat !== undefined ? Math.round(displayTotalFat * localPortionMultiplier) : displayTotalFat}
        readOnly={isIngredientReadOnly}
        categoryLabel={ingredientCategoryLabel}
        onSelectionChange={(nextSelected) => {
          if (isIngredientReadOnly) return;
          if (ingredientSelectionControl === "radio" && !nextSelected) {
            return;
          }
          if (isIngredientSelectionDisabled && nextSelected) {
            return;
          }
          setIsIngredientSelected(nextSelected);
          onIngredientSelectionChange?.(item, nextSelected);
        }}
        onCompactOptionSelect={(optionId) => {
          if (isLocalPortionMode) {
            setLocalPortionModeId(optionId);
            return;
          }
          if (isLocalVariantMode) {
            setLocalVariantId(optionId);
            return;
          }
          if (ingredientPortionModeOptions) {
            onIngredientPortionModeChange?.(optionId);
          } else {
            onIngredientVariantChange?.(optionId);
          }
        }}
      />
    );
  }


  return (
    <SurfaceCard
      as="li"
      padding="none"
      radius="large"
      shadow="none"
      className={`h-full list-none rounded-3xl transition-[translate,box-shadow,border-color] duration-[450ms] ease-out will-change-[translate] ${
        open && useCartQuickEditPanel ? "overflow-visible" : "overflow-hidden"
      } ${
        isTopRanked
          ? "border-[1.5px] border-accent/40 shadow-[0_6px_20px_rgba(5,150,105,0.14)]"
          : "border-black/10 dark:border-hairline shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:shadow-elev-2 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-[0_14px_30px_rgba(15,23,42,0.12)]"
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        className={`group relative h-full w-full cursor-pointer items-stretch bg-transparent text-left focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-[-2px] ${rank !== null && resultLayout === "grid" ? "grid grid-cols-[64px_minmax(0,1fr)] gap-3 p-3 lg:flex lg:flex-col lg:gap-4 lg:px-4 lg:pb-3 lg:pt-4" : "flex flex-col gap-4 p-4 sm:gap-6 sm:p-5 lg:flex-row"}`}
        onClick={handleCardActivate}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleCardActivate();
          }
        }}
        aria-haspopup={shouldOpenModalOnCardClick ? "dialog" : undefined}
        aria-label={shouldOpenModalOnCardClick ? item.name : undefined}
        aria-expanded={shouldOpenModalOnCardClick ? undefined : open}
        aria-controls={shouldOpenModalOnCardClick ? undefined : `${id}-details`}
      >
        <MenuItemCardHeader
          item={item}
          selectedItemImage={selectedItemImage}
          isCartMode={isCartMode}
          itemImageClassName={imagePresentation.menuCardImageClassName}
          itemImageBackgroundColor={imagePresentation.imageBackgroundColor}
          rank={rank}
          comparativeLabel={rank === null ? comparativeLabel : undefined}
          variants={variants}
          hasVariantDropdown={hasVariantDropdown}
          variantSelectorDisabled={variantSelectorDisabled}
          selectedVariantId={selectedVariantId}
          selectedVariantLabel={rank !== null
            ? variants?.find((variant) => variant.id === item.defaultVariantId)?.label
            : selectedVariantForCart?.label}
          onVariantChange={(nextVariantId) => {
            if (variantSelectorDisabled) {
              return;
            }
            setSelectedVariantId(nextVariantId);
            emitCartConfiguration(nextVariantId, selectedAddons, selectedSauceCounts);
          }}
          cartSummaryLine={cartSummaryLine}
          highProteinIngredientSummaryLine={highProteinIngredientSummaryLine}
          resultLayout={resultLayout}
          proteinScoreOverlay={rank !== null && resultLayout === "list" && typeof proteinScore === "number" && proteinScoreTier ? (
            <ProteinScorePill
              scorePerHundredCalories={proteinScore}
              tier={proteinScoreTier}
              protein={displayProtein}
              calories={displayCalories}
              itemName={item.name}
              itemImage={selectedItemImage}
              itemImagePresentation={item.imagePresentation}
              imageClassName={imagePresentation.itemThumbnailImageClassName}
              imageBackgroundColor={imagePresentation.imageBackgroundColor}
              className="lg:hidden"
            />
          ) : undefined}
        >
          <MenuItemMacroSummary
            displayCalories={displayCalories}
            displayProtein={displayProtein}
            displayCarbs={displayCarbs}
            displayFat={displayFat}
            displayFiber={nutrition.fiber === undefined ? undefined : nutrition.fiber * quantityMultiplier}
            rankMetric={!isCartMode ? menu?.rankMetric : undefined}
            cardDisplayOverride={!isCartMode ? menu?.cardDisplayOverride : undefined}
            caloriesDelta={customizationTotals.calories}
            proteinDelta={customizationTotals.protein}
            carbsDelta={customizationTotals.carbs}
            fatDelta={customizationTotals.totalFat}
            quantityMultiplier={quantityMultiplier}
            hasActiveCustomization={hasActiveCustomization}
            proteinScore={!isCartMode ? proteinScore : undefined}
            proteinScoreTier={!isCartMode ? proteinScoreTier : undefined}
            itemName={item.name}
            itemImage={selectedItemImage}
            itemImagePresentation={item.imagePresentation}
            imageClassName={imagePresentation.itemThumbnailImageClassName}
            imageBackgroundColor={imagePresentation.imageBackgroundColor}
            actions={isCartMode ? (
              <CartCardActions
                itemName={item.name}
                quantity={cartQuantity}
                onModify={() => {
                  if (onCartModify) {
                    onCartModify();
                    return;
                  }
                  setOpen(true);
                }}
                onIncrement={() => onCartIncrement?.()}
                onDecrement={() => onCartDecrement?.()}
              />
            ) : (
              <MenuCardActions
                itemName={item.name}
                isAddFeedbackVisible={isAddFeedbackVisible}
                isQuickAddDisabled={!isComboSelectionComplete}
                onQuickAdd={handleAddToCart}
                onViewDetails={openItemDetails}
                compactMobile={rank !== null && resultLayout === "grid"}
              />
            )}
            rankedLayout={rank !== null ? resultLayout : undefined}
          />
        </MenuItemCardHeader>

        {hasMods && !isCartMode ? (
          <div className="absolute right-4 top-4 hidden items-center gap-2 sm:right-5 sm:top-5 lg:inline-flex">
            <div
              role="button"
              tabIndex={0}
              aria-label="Reset customizations"
              className="cursor-pointer text-[26px] leading-none font-medium text-black/75 dark:text-slate-300 transition-colors duration-200 group-hover:text-black/95 dark:group-hover:text-slate-100"
              onClick={(event) => {
                event.stopPropagation();
                resetMods();
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  resetMods();
                }
              }}
            >
              ↺
            </div>
          </div>
        ) : null}
      </div>

      <div
        id={`${id}-details`}
        className={`rounded-b-3xl ${open && useCartQuickEditPanel ? "overflow-x-visible overflow-y-visible" : "overflow-hidden"} bg-white dark:bg-surface-card transition-[max-height] duration-300 ease-in-out ${
          open ? "max-h-[5000px]" : "max-h-0"
        }`}
      >
        <div className="p-3">
          {useCartQuickEditPanel ? (
            <div className="rounded-2xl border border-black/10 dark:border-hairline bg-[#efefef] p-3">
              <div className="space-y-3">
                <section>
                  <SectionEyebrow className="mb-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">Main</SectionEyebrow>
                  <div className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-3 rounded-xl border border-slate-200 dark:border-divider bg-white dark:bg-surface-card px-3 py-2.5">
                    <RestaurantItemImage
                      src={selectedItemImage}
                      alt={item.name}
                      imagePresentation={item.imagePresentation}
                      fallbackClassName={imagePresentation.itemThumbnailImageClassName ?? "object-contain p-1"}
                      fallbackBackgroundColor={imagePresentation.imageBackgroundColor}
                      containerClassName="h-[72px] w-[72px] overflow-hidden rounded-lg border border-black/10 dark:border-hairline bg-white dark:bg-surface-card"
                    />
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate text-lg font-semibold text-slate-900 dark:text-slate-100">{quickMainName}</p>
                        {hasVariantDropdown ? (
                          <QuickVariantDropdown
                            ariaLabel={`${item.name} quick portion`}
                            value={selectedVariantId}
                            options={(variants ?? []).map((variant) => ({ id: variant.id, label: variant.label }))}
                            onChange={(nextVariantId) => {
                              setSelectedVariantId(nextVariantId);
                              emitCartConfiguration(nextVariantId, selectedAddons, selectedSauceCounts);
                            }}
                          />
                        ) : null}
                      </div>
                      <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-2">
                        <MacroStat value={toMacroNumber(mainItemOnlyNutrition.calories)} macroKey="calories" labelVariant="shortLabel" size="quick" />
                        <MacroStat value={toMacroNumber(mainItemOnlyNutrition.protein)} macroKey="protein" size="quick" />
                        <MacroStat value={toMacroNumber(mainItemOnlyNutrition.carbs)} macroKey="carbs" size="quick" />
                        <MacroStat value={toMacroNumber(mainItemOnlyNutrition.totalFat)} macroKey="totalFat" size="quick" />
                      </div>
                    </div>
                  </div>
                </section>

                {comboType === "combo-meal" && selectedComboSide ? (
                  <section>
                    <SectionEyebrow className="mb-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">Side</SectionEyebrow>
                    <div className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-3 rounded-xl border border-slate-200 dark:border-divider bg-white dark:bg-surface-card px-3 py-2.5">
                      <RestaurantItemImage
                        src={selectedComboSideVariant?.image ?? selectedComboSide.image}
                        alt={selectedComboSide.name}
                        imagePresentation={selectedComboSide.imagePresentation}
                        fallbackClassName={imagePresentation.itemThumbnailImageClassName ?? "object-contain p-1"}
                        fallbackBackgroundColor={imagePresentation.imageBackgroundColor}
                        containerClassName="h-[72px] w-[72px] overflow-hidden rounded-lg border border-black/10 dark:border-hairline bg-white dark:bg-surface-card"
                      />
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 truncate text-lg font-semibold text-slate-900 dark:text-slate-100">{selectedComboSide.name}</p>
                          {selectedComboSide.variants && selectedComboSide.variants.length > 1 ? (
                            <QuickVariantDropdown
                              ariaLabel={`${selectedComboSide.name} size`}
                              value={selectedComboSideVariantId}
                              options={selectedComboSide.variants.map((variant) => ({ id: variant.id, label: variant.label }))}
                              onChange={(variantId) => {
                                setSelectedComboSideVariantId(variantId);
                                emitCartConfiguration(selectedVariantId, selectedAddons, selectedSauceCounts, ingredientCounts, comboType, selectedComboSideId, selectedComboDrinkId, variantId, selectedComboDrinkVariantId);
                              }}
                            />
                          ) : null}
                        </div>
                        <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-2">
                          <MacroStat value={toMacroNumber(selectedComboSideVariant?.nutrition.calories ?? selectedComboSide.nutrition.calories)} macroKey="calories" labelVariant="shortLabel" size="quick" />
                          <MacroStat value={toMacroNumber(selectedComboSideVariant?.nutrition.protein ?? selectedComboSide.nutrition.protein)} macroKey="protein" size="quick" />
                          <MacroStat value={toMacroNumber(selectedComboSideVariant?.nutrition.carbs ?? selectedComboSide.nutrition.carbs)} macroKey="carbs" size="quick" />
                          <MacroStat value={toMacroNumber(selectedComboSideVariant?.nutrition.totalFat ?? selectedComboSide.nutrition.totalFat)} macroKey="totalFat" size="quick" />
                        </div>
                      </div>
                    </div>
                  </section>
                ) : null}

                {comboType === "combo-meal" && selectedComboDrink ? (
                  <section>
                    <SectionEyebrow className="mb-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">Drink</SectionEyebrow>
                    <div className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-3 rounded-xl border border-slate-200 dark:border-divider bg-white dark:bg-surface-card px-3 py-2.5">
                      <RestaurantItemImage
                        src={selectedComboDrinkVariant?.image ?? selectedComboDrink.image}
                        alt={selectedComboDrink.name}
                        imagePresentation={selectedComboDrink.imagePresentation}
                        fallbackClassName={imagePresentation.itemThumbnailImageClassName ?? "object-contain p-1"}
                        fallbackBackgroundColor={imagePresentation.imageBackgroundColor}
                        containerClassName="h-[72px] w-[72px] overflow-hidden rounded-lg border border-black/10 dark:border-hairline bg-white dark:bg-surface-card"
                      />
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 truncate text-lg font-semibold text-slate-900 dark:text-slate-100">{selectedComboDrink.name}</p>
                          {selectedComboDrink.variants && selectedComboDrink.variants.length > 1 ? (
                            <QuickVariantDropdown
                              ariaLabel={`${selectedComboDrink.name} size`}
                              value={selectedComboDrinkVariantId}
                              options={selectedComboDrink.variants.map((variant) => ({ id: variant.id, label: variant.label }))}
                              onChange={(variantId) => {
                                setSelectedComboDrinkVariantId(variantId);
                                emitCartConfiguration(selectedVariantId, selectedAddons, selectedSauceCounts, ingredientCounts, comboType, selectedComboSideId, selectedComboDrinkId, selectedComboSideVariantId, variantId);
                              }}
                            />
                          ) : null}
                        </div>
                        <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-2">
                          <MacroStat value={toMacroNumber(selectedComboDrinkVariant?.nutrition.calories ?? selectedComboDrink.nutrition.calories)} macroKey="calories" labelVariant="shortLabel" size="quick" />
                          <MacroStat value={toMacroNumber(selectedComboDrinkVariant?.nutrition.protein ?? selectedComboDrink.nutrition.protein)} macroKey="protein" size="quick" />
                          <MacroStat value={toMacroNumber(selectedComboDrinkVariant?.nutrition.carbs ?? selectedComboDrink.nutrition.carbs)} macroKey="carbs" size="quick" />
                          <MacroStat value={toMacroNumber(selectedComboDrinkVariant?.nutrition.totalFat ?? selectedComboDrink.nutrition.totalFat)} macroKey="totalFat" size="quick" />
                        </div>
                      </div>
                    </div>
                  </section>
                ) : null}

                {item.addonRefs?.includes("sauces") &&
                (addons?.sauces?.items.length ?? 0) > 0 &&
                addons?.sauces?.items.some((addon) => (selectedSauceCounts[addon.name] ?? 0) > 0) ? (
                  <section>
                    <SectionEyebrow className="mb-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">{addons?.sauces?.label ?? "Sauces"}</SectionEyebrow>
                    <div className="space-y-1.5">
                      {addons?.sauces?.items.filter((addon) => addon.name !== "None" && (selectedSauceCounts[addon.name] ?? 0) > 0).map((addon) => {
                        const count = selectedSauceCounts[addon.name] ?? 0;
                        return (
                          <div
                            key={addon.name}
                            className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-3 rounded-xl border border-slate-200 dark:border-divider bg-white dark:bg-surface-card px-3 py-2.5"
                          >
                            <RestaurantItemImage
                              src={addon.image}
                              alt={addon.name}
                              imagePresentation={addon.imagePresentation}
                              fallbackClassName={imagePresentation.itemThumbnailImageClassName ?? "object-contain p-1"}
                              fallbackBackgroundColor={imagePresentation.imageBackgroundColor}
                              containerClassName="h-[72px] w-[72px] overflow-hidden rounded-lg border border-black/10 dark:border-hairline bg-white dark:bg-surface-card"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{addon.name}</p>
                              <div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-black/10 dark:border-hairline bg-white dark:bg-surface-card px-1 py-1">
                                <button
                                  type="button"
                                  className="h-7 w-7 rounded-md border border-black/15 text-base font-semibold text-slate-800 dark:text-slate-200"
                                  onClick={() => {
                                    setSelectedSauceCounts((prev) => {
                                      const current = prev[addon.name] ?? 0;
                                      if (current <= 0) return prev;
                                      const next = { ...prev };
                                      if (current === 1) {
                                        delete next[addon.name];
                                      } else {
                                        next[addon.name] = current - 1;
                                      }
                                      emitCartConfiguration(selectedVariantId, selectedAddons, next);
                                      return next;
                                    });
                                  }}
                                >
                                  -
                                </button>
                                <span className="min-w-4 text-center text-sm font-semibold">{count}</span>
                                <button
                                  type="button"
                                  className="h-7 w-7 rounded-md border border-black/15 text-base font-semibold text-slate-800 dark:text-slate-200"
                                  onClick={() => {
                                    setSelectedSauceCounts((prev) => {
                                      const currentTotal = Object.values(prev).reduce((sum, selectedCount) => sum + selectedCount, 0);
                                      if (currentTotal >= maxSauceSelections) return prev;
                                      const next = { ...prev, [addon.name]: (prev[addon.name] ?? 0) + 1 };
                                      emitCartConfiguration(selectedVariantId, selectedAddons, next);
                                      return next;
                                    });
                                  }}
                                >
                                  +
                                </button>
                              </div>
                              <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-2">
                                <MacroStat value={toMacroNumber(addon.nutrition.calories * count)} macroKey="calories" labelVariant="shortLabel" size="quick" />
                                <MacroStat value={toMacroNumber(addon.nutrition.protein * count)} macroKey="protein" size="quick" />
                                <MacroStat value={toMacroNumber(addon.nutrition.carbs * count)} macroKey="carbs" size="quick" />
                                <MacroStat value={toMacroNumber(addon.nutrition.totalFat * count)} macroKey="totalFat" size="quick" />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ) : null}

                {item.addonRefs?.includes("dressings") &&
                selectedAddons.dressings &&
                selectedAddons.dressings.name !== "None" ? (
                  <section>
                    <SectionEyebrow className="mb-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">{addons?.dressings?.label ?? "Dressings"}</SectionEyebrow>
                    <div className="space-y-1.5">
                      <div className="grid w-full grid-cols-[72px_minmax(0,1fr)] items-start gap-3 rounded-xl border border-slate-200 dark:border-divider bg-white dark:bg-surface-card px-3 py-2.5 text-left">
                        <RestaurantItemImage
                          src={selectedAddons.dressings.image}
                          alt={selectedAddons.dressings.name}
                          imagePresentation={selectedAddons.dressings.imagePresentation}
                          fallbackClassName={imagePresentation.itemThumbnailImageClassName ?? "object-contain p-1"}
                          fallbackBackgroundColor={imagePresentation.imageBackgroundColor}
                          containerClassName="h-[72px] w-[72px] overflow-hidden rounded-lg border border-black/10 dark:border-hairline bg-white dark:bg-surface-card"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{selectedAddons.dressings.name}</p>
                          <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-2">
                            <MacroStat value={toMacroNumber(selectedAddons.dressings.nutrition.calories)} macroKey="calories" labelVariant="shortLabel" size="quick" />
                            <MacroStat value={toMacroNumber(selectedAddons.dressings.nutrition.protein)} macroKey="protein" size="quick" />
                            <MacroStat value={toMacroNumber(selectedAddons.dressings.nutrition.carbs)} macroKey="carbs" size="quick" />
                            <MacroStat value={toMacroNumber(selectedAddons.dressings.nutrition.totalFat)} macroKey="totalFat" size="quick" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                ) : null}

              </div>
            </div>
          ) : (
            <ItemDetailsPanel
              item={item}
              nutrition={nutrition}
              variants={variants}
              selectedVariantId={selectedVariantId}
              onSelectVariant={(nextVariantId) => {
                setSelectedVariantId(nextVariantId);
                emitCartConfiguration(nextVariantId, selectedAddons, selectedSauceCounts);
              }}
              addons={addons}
              ingredientItems={ingredientItems}
              menuItems={menuItems}
              customizationRules={customizationRules}
              selectedAddons={selectedAddons}
              onSelectAddon={(ref, addon) => {
                setSelectedAddons((prev) => {
                  const next = { ...prev, [ref]: addon ?? emptyAddon };
                  emitCartConfiguration(selectedVariantId, next, selectedSauceCounts);
                  return next;
                });
              }}
              sauceSelectionCounts={selectedSauceCounts}
              onIncrementSauce={(addon) => {
                setSelectedSauceCounts((prev) => {
                  const currentTotal = Object.values(prev).reduce((sum, count) => sum + count, 0);
                  if (currentTotal >= maxSauceSelections) return prev;
                  const next = { ...prev, [addon.name]: (prev[addon.name] ?? 0) + 1 };
                  emitCartConfiguration(selectedVariantId, selectedAddons, next);
                  return next;
                });
              }}
              onDecrementSauce={(addon) => {
                setSelectedSauceCounts((prev) => {
                  const current = prev[addon.name] ?? 0;
                  if (current <= 0) return prev;
                  const next = { ...prev };
                  if (current === 1) {
                    delete next[addon.name];
                  } else {
                    next[addon.name] = current - 1;
                  }
                  emitCartConfiguration(selectedVariantId, selectedAddons, next);
                  return next;
                });
              }}
              onToggleSauce={(addon) => {
                setSelectedSauceCounts((prev) => {
                  if (addon.name === "None") {
                    if (Object.keys(prev).length === 0) return prev;
                    emitCartConfiguration(selectedVariantId, selectedAddons, {});
                    return {};
                  }

                  const current = prev[addon.name] ?? 0;
                  if (current > 0) {
                    const next = { ...prev };
                    delete next[addon.name];
                    emitCartConfiguration(selectedVariantId, selectedAddons, next);
                    return next;
                  }

                  const currentTotal = Object.values(prev).reduce((sum, count) => sum + count, 0);
                  if (currentTotal >= maxSauceSelections) return prev;
                  const next = { ...prev, [addon.name]: 1 };
                  emitCartConfiguration(selectedVariantId, selectedAddons, next);
                  return next;
                });
              }}
              selectedIngredientCounts={ingredientCounts}
              onDecrementIngredient={(ingredientId) =>
                setSelectedIngredientCounts((prev) => {
                  const current = ingredientCounts[ingredientId] ?? 0;
                  const next = { ...prev, [ingredientId]: Math.max(0, current - 1) };
                  if (next[ingredientId] === current) return prev;

                  emitCartConfiguration(
                    selectedVariantId,
                    selectedAddons,
                    selectedSauceCounts,
                                    next
                  );
                  return next;
                })
              }
              onIncrementIngredient={(ingredientId) =>
                setSelectedIngredientCounts((prev) => {
                  const ingredient =
                    ingredientLookup.get(ingredientId) ??
                    ingredientLookup.get(ingredientId.toLowerCase());
                  const maxQuantity = ingredient?.maxQuantity;
                  if (typeof maxQuantity !== "number") return prev;

                  const next = incrementIngredientCountWithinCategoryLimit({
                    ingredientId,
                    resolvedIngredients,
                    ingredientCounts: ingredientCounts,
                    categoryMaxQuantity: ingredientId.startsWith("mcd-sauce-") ? maxQuantity : undefined,
                  });
                  if (next === ingredientCounts) return prev;

                  emitCartConfiguration(
                    selectedVariantId,
                    selectedAddons,
                    selectedSauceCounts,
                                    next
                  );
                  return next;
                })
              }
              onToggleIngredient={(ingredientId) =>
                setSelectedIngredientCounts((prev) => {
                  const ingredient =
                    ingredientLookup.get(ingredientId) ??
                    ingredientLookup.get(ingredientId.toLowerCase());
                  const maxQuantity = ingredient?.maxQuantity;
                  if (typeof maxQuantity !== "number") return prev;

                  const current = prev[ingredientId] ?? ingredient?.defaultCount ?? 0;
                  const next = current > 0
                    ? { ...prev, [ingredientId]: 0 }
                    : incrementIngredientCountWithinCategoryLimit({
                        ingredientId,
                        resolvedIngredients,
                        ingredientCounts,
                        categoryMaxQuantity: ingredientId.startsWith("mcd-sauce-") ? maxQuantity : undefined,
                      });
                  if (next === ingredientCounts) return prev;
                  if (next[ingredientId] === current) return prev;

                  emitCartConfiguration(
                    selectedVariantId,
                    selectedAddons,
                    selectedSauceCounts,
                                    next
                  );
                  return next;
                })
              }
              onSelectSingleIngredient={(ingredientId, ingredientIdsInTab) =>
                setSelectedIngredientCounts((prev) => {
                  const next = { ...prev };

                  ingredientIdsInTab.forEach((id) => {
                    next[id] = id === ingredientId ? 1 : 0;
                  });

                  const hasChanged = ingredientIdsInTab.some(
                    (id) => (ingredientCounts[id] ?? ingredientLookup.get(id)?.defaultCount ?? 0) !== next[id]
                  );
                  if (!hasChanged) return prev;

                  emitCartConfiguration(
                    selectedVariantId,
                    selectedAddons,
                    selectedSauceCounts,
                                    next
                  );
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
              selectedComboSideVariantId={selectedComboSideVariantId}
              selectedComboDrinkVariantId={selectedComboDrinkVariantId}
              onSelectComboSide={(sideId) => {
                const nextSide = comboSides.find((side) => (side.id ?? side.name) === sideId);
                const nextSideVariantId = getDefaultVariantId(nextSide);
                setSelectedComboSideId(sideId);
                setSelectedComboSideVariantId(nextSideVariantId);
                emitCartConfiguration(selectedVariantId, selectedAddons, selectedSauceCounts, ingredientCounts, comboType, sideId, selectedComboDrinkId, nextSideVariantId, selectedComboDrinkVariantId);
              }}
              onSelectComboDrink={(drinkId) => {
                const nextDrink = comboDrinks.find((drink) => (drink.id ?? drink.name) === drinkId);
                const nextDrinkVariantId = resolveComboChoiceVariantId({
                  config: comboConfig,
                  role: "drink",
                  itemId: drinkId,
                  mealSize: comboMealSizeFromSideVariant(selectedComboSide, selectedComboSideVariantId),
                }) ?? getDefaultVariantId(nextDrink);
                setSelectedComboDrinkId(drinkId);
                setSelectedComboDrinkVariantId(nextDrinkVariantId);
                emitCartConfiguration(selectedVariantId, selectedAddons, selectedSauceCounts, ingredientCounts, comboType, selectedComboSideId, drinkId, selectedComboSideVariantId, nextDrinkVariantId);
              }}
              onSelectComboSideVariant={(variantId) => {
                const mealSize = comboMealSizeFromSideVariant(selectedComboSide, variantId);
                const nextDrinkVariantId = resolveComboChoiceVariantId({
                  config: comboConfig,
                  role: "drink",
                  itemId: selectedComboDrinkId,
                  mealSize,
                }) ?? selectedComboDrinkVariantId;
                setSelectedComboSideVariantId(variantId);
                setSelectedComboDrinkVariantId(nextDrinkVariantId);
                emitCartConfiguration(selectedVariantId, selectedAddons, selectedSauceCounts, ingredientCounts, comboType, selectedComboSideId, selectedComboDrinkId, variantId, nextDrinkVariantId);
              }}
              onSelectComboDrinkVariant={(variantId) => {
                setSelectedComboDrinkVariantId(variantId);
                emitCartConfiguration(selectedVariantId, selectedAddons, selectedSauceCounts, ingredientCounts, comboType, selectedComboSideId, selectedComboDrinkId, selectedComboSideVariantId, variantId);
              }}
              customizationTotals={customizationTotals}
              showCustomizationDeltas={hasActiveCustomization}
              displayMode="full"
              ingredientOnly={detailPanel?.ingredientOnly}
              flattenIngredientList={flattenIngredientListInDetails}
              lockedIngredientIds={lockedIngredientIdsInDetails}
            />
          )}
        </div>
      </div>
    </SurfaceCard>
  );
}
