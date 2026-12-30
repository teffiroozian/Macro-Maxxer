"use client";
import { isUsableImageSource } from "@/lib/productImageFallback";
import { useCallback, useMemo, useRef, useState } from "react";
import restaurantIndex from "@/data/restaurants/index.json";
import { resolvePanelIngredientTabs } from "@/lib/itemDetails/ingredientResolution";
import { CORE_NUTRITION_KEYS, getProteinPer100Calories, resolveMenuItemVariantNutrition, sumNutritionWithCoverage } from "@/lib/nutrition";
import { addonGroupUsesQuantitySelection } from "@/lib/addonGroups";
import { ingredientIcon } from "@/lib/foodIcons";
import { partImage } from "@/lib/partPhotos";
import { canScoreProtein } from "@/components/native/nutrition/MacroTotalRow";
import type { IngredientItem, ItemVariant, MenuItem, ResolvedAddonGroups, RestaurantCustomizationRules } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import { NO_DRINK_OPTION, NO_SIDE_OPTION } from "@/lib/comboMeals";
import { getDefaultVariantId } from "@/lib/menuItemCalculations";
import { NativeDiffToggle, optionsTitle } from "./NativeChoiceLayout";
import NativeComboPicker from "./NativeComboPicker";
import type { CustomizeHandlers } from "./NativeCustomizeGroup";
import NativeCustomizePage from "./NativeCustomizePage";
import NativeExtrasPanel from "./NativeExtrasPanel";
import NativeFactsCard from "./NativeFactsCard";
import { buildFactsParts } from "./factsParts";
import { NativeEditButton, NativeIngredientsGrid, NativeResetLink } from "./NativeIngredientsCard";
import NativeItemHero from "./NativeItemHero";
import NativeItemTopBar, { useItemTopBar } from "./NativeItemTopBar";
import NativeMealTypePicker from "./NativeMealTypePicker";
import NativeNutritionFactsSheet from "./NativeNutritionFactsSheet";
import NativeOrderIsland, { MAX_ORDER_QUANTITY } from "./NativeOrderIsland";
import { byLayer } from "./ingredientLayers";
import NativeSectionCard from "./NativeSectionCard";
import NativeSlicePicker, { EstimateNote, WholePizzaButton } from "./NativeSlicePicker";
import { scaleNutrition, slicesLabel, type EstimateState } from "@/lib/pizzaPortions";
import NativeVariantRail from "./NativeVariantRail";
import {
  buildCustomizeGroups, buildIngredientTiles, buildMealAdjustments, withFixedIngredients, extrasLabel, extrasTabLabel, orderExtras, mergeSameTabs, ingredientResets, ingredientChanges, scaleMacros, subMacros, toMacros, ZERO_MACROS,
  type CustomizeGroup, type ItemChange, type CustomizeRow, type CustomizeState, type IngredientTile, type MealRow,
} from "./nativeItemModel";

export type NativeItemComboState = {
  eligible: boolean;
  comboType: "just-item" | "combo-meal";
  onComboTypeChange: (next: "just-item" | "combo-meal") => void;
  sides: MenuItem[];
  drinks: MenuItem[];
  bundles: MenuItem[];
  selectedSideId?: string;
  selectedDrinkId?: string;
  selectedBundleId?: string;
  selectedSideVariantId?: string;
  selectedDrinkVariantId?: string;
  selectedSide?: MenuItem;
  selectedDrink?: MenuItem;
  selectedSideVariant?: ItemVariant;
  selectedDrinkVariant?: ItemVariant;
  selectedBundle?: MenuItem;
  onSelectSide: (id: string) => void;
  onSelectDrink: (id: string) => void;
  onSelectBundle: (id: string) => void;
  onSelectSideVariant: (id: string) => void;
  onSelectDrinkVariant: (id: string) => void;
};

export type NativeItemDetailsProps = {
  restaurantId: string;
  restaurantName: string;
  item: MenuItem;
  addons?: ResolvedAddonGroups;
  ingredients?: IngredientItem[];
  menuItems?: MenuItem[];
  customizationRules?: RestaurantCustomizationRules;
  variants?: ItemVariant[];
  selectedVariantId?: string;
  selectedVariant?: ItemVariant;
  onSelectVariant: (id: string) => void;
  image?: string;
  baseNutrition: Nutrition;
  nutrition: Nutrition;
  quantity: number;
  onQuantityChange: (next: number) => void;
  // A pizza cut into slices: how many of them (picked = of is the whole pizza).
  slices?: { of: number; picked: number; times?: number; onPick: (slices: number) => void };
  estimate?: EstimateState;
  isEditing: boolean;
  combo: NativeItemComboState;
  ingredientCounts: Record<string, number>;
  selectedAddons: Partial<Record<string, MenuItem>>;
  sauceCounts: Record<string, number>;
  customizeHandlers: CustomizeHandlers;
  submitLabel: string;
  submitDisabled: boolean;
  onSubmit: () => void;
  onRemove?: () => void;
  onBack: () => void;
};

function variantCustomizeGroup(item: MenuItem, variants: ItemVariant[], selectedId: string | undefined, initialId: string | undefined, ingredients: IngredientItem[] | undefined): CustomizeGroup {
  const none = variants.find((v) => /^no\b/i.test(v.label));
  const base = none ? toMacros(resolveMenuItemVariantNutrition(item, none, NaN)) : undefined;
  const rows = variants.map<CustomizeRow>((variant) => {
    const total = toMacros(resolveMenuItemVariantNutrition(item, variant, NaN));
    const macros = base ? (Object.fromEntries(Object.entries(total).map(([k, v]) => [k, Math.max(0, v - base[k as keyof typeof base])])) as typeof total) : total;
    const label = variant.label.toLowerCase();
    const ingredient = ingredients?.find((i) => (i.name ?? "").toLowerCase().includes(label));
    return {
      key: `variant:${variant.id}`, name: variant.label, macros,
      // The chosen cheese is on the item, so it also lists under Included.
      included: variant.id === selectedId && variant !== none,
      image: variant === none ? undefined : ingredient?.image ?? ingredientIcon(variant.label),
      control: { kind: "radio", selected: variant.id === selectedId },
      target: { type: "variant", id: variant.id },
    };
  });
  return { id: "__variant", title: optionsTitle(item, variants), rows, changed: selectedId !== initialId };
}

export default function NativeItemDetails(p: NativeItemDetailsProps) {
  const { item, combo } = p;
  const [factsOpen, setFactsOpen] = useState(false);
  const topBar = useItemTopBar();
  const [customizeOpen, setCustomizeOpen] = useState(false);
  // Which tab Customize opens on: Edit opens Included, a tile opens its own tab.
  const [customizeTab, setCustomizeTab] = useState({ id: "__included", seq: 0 });
  const customizeTrigger = useRef<HTMLElement | null>(null);
  const openCustomize = (tabId = "__included") => {
    customizeTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCustomizeTab((t) => ({ id: tabId, seq: t.seq + 1 }));
    setCustomizeOpen(true);
  };
  const [compareOptions, setCompareOptions] = useState(false);
  const factsTrigger = useRef<HTMLElement | null>(null);
  // Snapshot of the starting configuration (the saved cart item when editing).
  const [baselineCounts] = useState(() => ({ ...p.ingredientCounts }));
  const [baselineSauceCounts] = useState(() => ({ ...p.sauceCounts }));
  const [baselineAddonNames] = useState(() => Object.fromEntries(Object.entries(p.selectedAddons).map(([k, v]) => [k, v?.name])));
  const [initialVariantId] = useState(() => p.selectedVariantId);

  const logo = (restaurantIndex as { id: string; logo: string }[]).find((r) => r.id === p.restaurantId)?.logo;

  const tabs = useMemo(
    () => resolvePanelIngredientTabs(item, p.ingredients, p.addons, p.menuItems, p.variants, p.selectedVariantId, p.customizationRules),
    [item, p.addons, p.customizationRules, p.ingredients, p.menuItems, p.selectedVariantId, p.variants],
  );
  const state: CustomizeState = {
    tabs, item, addons: p.addons, ingredientCounts: p.ingredientCounts, baselineCounts,
    selectedAddons: p.selectedAddons, sauceCounts: p.sauceCounts, baselineAddonNames, baselineSauceCounts, restaurantId: p.restaurantId,
  };
  const baseGroups = buildCustomizeGroups(state);
  // Component variants (Chick-fil-A's cheese or protein) change what's inside the item, so they're
  // an ingredient choice, not a product option: a tab in Customize, priced against the "No …" variant,
  // and a tile in the Ingredients grid. Sizes and counts stay product options.
  const variantTitle = p.variants && p.variants.length >= 2 && item.variantGroupKind === "component" ? optionsTitle(item, p.variants) : undefined;
  const variantsAsCustomize = variantTitle === "Cheese" || variantTitle === "Protein";
  // Salads with an "Extra Salad Proteins" group: the extra portion of each protein is a
  // Regular/Extra choice on the picked protein, not a tab of its own.
  const extraIds = variantTitle === "Protein" && item.proteinExtraByVariantId ? new Set(Object.values(item.proteinExtraByVariantId)) : undefined;
  const isExtraGroup = (g: CustomizeGroup) => Boolean(extraIds) && g.rows.length > 0 && g.rows.every((r) => r.name === "None" || (r.target.type === "ingredient" && extraIds!.has(r.target.id)));
  const extraGroup = baseGroups.find(isExtraGroup);
  const extraOf = (variantId?: string) => (extraGroup && variantId ? item.proteinExtraByVariantId?.[variantId] : undefined);
  const extraCount = (id?: string) => (id ? p.ingredientCounts[id] ?? 0 : 0);
  let variantGroup = variantsAsCustomize ? variantCustomizeGroup(item, p.variants!, p.selectedVariantId, initialVariantId, p.ingredients) : undefined;
  if (variantGroup && extraGroup) {
    const extraRow = (id: string) => extraGroup.rows.find((r) => r.target.type === "ingredient" && r.target.id === id);
    variantGroup = {
      ...variantGroup,
      changed: variantGroup.changed || extraGroup.changed,
      rows: variantGroup.rows.map((row) => {
        const variantId = row.target.type === "variant" ? row.target.id : undefined;
        const id = extraOf(variantId);
        if (!id || row.control.kind !== "radio") return row;
        const count = extraCount(id);
        const added = count > 0 ? extraRow(id)?.macros : undefined;
        const macros = added ? (Object.fromEntries(Object.entries(row.macros).map(([k, v]) => [k, v + (added[k as keyof typeof added] ?? 0)])) as typeof row.macros) : row.macros;
        return { ...row, name: count > 0 && row.control.selected ? `Extra ${row.name}` : row.name, macros, control: { ...row.control, extra: { id, count } } };
      }),
    };
  }
  const groups = variantGroup ? [variantGroup, ...baseGroups.filter((g) => g !== extraGroup)] : baseGroups;
  const adjustments = buildMealAdjustments(state);
  // Ingredients live on the Customize page; sauces, condiments and dressings get their own sheet.
  const addonRefs = new Set(item.addonRefs ?? []);
  // Restaurant "modifier" packs (Cobb Salad Modifiers: crispy bell peppers) are toppings to the
  // eater, so they join the Toppings tab instead of getting a tab of their own.
  const isPack = (g: CustomizeGroup) => addonRefs.has(g.id) && /modifier/i.test(g.title);
  const packs = groups.filter(isPack);
  let ingredientGroups = groups.filter((g) => !addonRefs.has(g.id));
  if (packs.length) {
    const packRows = packs.flatMap((g) => g.rows.filter((r) => r.name !== "None"));
    const packChanged = packs.some((g) => g.changed);
    const toppings = ingredientGroups.find((g) => /topping/i.test(g.title));
    ingredientGroups = toppings
      ? ingredientGroups.map((g) => (g === toppings ? { ...g, rows: [...g.rows, ...packRows], changed: g.changed || packChanged } : g))
      : [...ingredientGroups, { id: packs[0].id, title: "Toppings", rows: packRows, changed: packChanged }];
  }
  // Two tabs can't share a name: a second "Protein" (Extra Salad Proteins) becomes "Extra protein".
  const seenTitles = new Set<string>();
  ingredientGroups = ingredientGroups.map((g) => {
    const key = g.title.trim().toLowerCase();
    if (!seenTitles.has(key)) { seenTitles.add(key); return g; }
    return { ...g, title: `Extra ${key}` };
  });
  const extrasGroups = mergeSameTabs(orderExtras(groups.filter((g) => addonRefs.has(g.id) && !isPack(g))));
  // Items you dip (nuggets, strips) have nothing else to customize: their sauces stay on the page.
  const dipGroup = ingredientGroups.length === 0 ? extrasGroups.find((g) => addonGroupUsesQuantitySelection(g.id)) : undefined;
  // Dressings get the same on-page card (with salt, pepper and other condiments beside them).
  const isDressing = (g: CustomizeGroup) => /dressing/i.test(g.title);
  const isCondiment = (g: CustomizeGroup) => /condiment|salt|pepper/i.test(g.title);
  const pageExtras = dipGroup ? extrasGroups : extrasGroups.some(isDressing) ? extrasGroups.filter((g) => isDressing(g) || isCondiment(g)) : [];
  const pageExtrasTitle = extrasLabel(pageExtras.map((g) => g.title));
  // Everything else (sauces on a sandwich) is the last Customize tab (sauce is the bottom layer).
  const customizeExtras = extrasGroups.filter((g) => !pageExtras.includes(g));
  const customizeGroups = [...ingredientGroups, ...customizeExtras.map((g) => ({ ...g, title: extrasTabLabel(g.title) }))];

  // What's on the item, for the Ingredients grid; the cheese choice joins it as a swappable tile.
  const defaultVariantId = getDefaultVariantId(item);
  let tiles: IngredientTile[] = withFixedIngredients(buildIngredientTiles(tabs, p.ingredientCounts, p.restaurantId), tabs, item.ingredients, p.ingredients, p.restaurantId);
  if (variantsAsCustomize) {
    const chosen = p.variants!.find((v) => v.id === p.selectedVariantId);
    const standard = p.variants!.find((v) => v.id === defaultVariantId);
    const isNone = (v?: ItemVariant) => !v || /^no\b/i.test(v.label);
    const cheese = !isNone(chosen) ? { variant: chosen!, status: chosen!.id === defaultVariantId ? "default" as const : isNone(standard) ? "added" as const : "swapped" as const }
      : !isNone(standard) ? { variant: standard!, status: "removed" as const } : undefined;
    if (cheese) tiles.push({ key: `variant:${cheese.variant.id}`, name: cheese.variant.label, image: partImage(cheese.variant.label, p.restaurantId), status: cheese.status, tabId: "__variant" });
  }
  // Sauces you add show up as added parts, and open the sauces tab.
  // Packs count as toppings, so they open the Toppings tab.
  const packTab = ingredientGroups.find((g) => /topping/i.test(g.title))?.id;
  [...customizeExtras, ...packs].forEach((g) => g.rows.forEach((r) => {
    const on = r.control.kind === "stepper" ? r.control.count > 0 : r.control.kind === "radio" && r.control.selected && r.target.type === "addon" && r.target.addon;
    if (on) tiles.push({ key: `extra:${g.id}:${r.key}`, name: r.control.kind === "stepper" && r.control.count > 1 ? `${r.name} ×${r.control.count}` : r.name, image: r.image ?? "", status: "added", tabId: packs.includes(g) ? packTab ?? g.id : g.id });
  }));
  // Parts nobody can change still show under Included, without a control.
  const fixedParts = tiles.filter((t) => !t.tabId).map((t) => ({ key: t.key, name: t.name, image: t.image }));
  // Same stacking order as the Included tab: bun, cheese, protein, toppings, sauce.
  // An extra protein portion opens the Protein tab, where its Regular/Extra choice lives.
  // The extra portion folds into the protein's own tile ("Extra Grilled Nuggets").
  if (extraGroup) {
    const extraOn = extraCount(extraOf(p.selectedVariantId)) > 0;
    tiles = tiles.filter((t) => !extraIds?.has(t.key)).map((t) => {
      if (t.tabId === extraGroup.id) return { ...t, tabId: "__variant" };
      return extraOn && t.key.startsWith("variant:") && t.status !== "removed" ? { ...t, name: `Extra ${t.name}` } : t;
    });
  }
  tiles = byLayer(tiles, (t) => t.name, (t) => (t.key.startsWith("variant:") ? variantTitle ?? "" : ""));
  const resets = ingredientResets(tabs, p.ingredientCounts);
  const variantChanged = variantsAsCustomize && Boolean(defaultVariantId) && p.selectedVariantId !== defaultVariantId;
  const ingredientsChanged = resets.length > 0 || variantChanged;
  const resetIngredients = () => {
    resets.forEach((r) => p.customizeHandlers.setIngredientCount(r.id, r.count));
    if (variantChanged && defaultVariantId) p.onSelectVariant(defaultVariantId);
  };
  // Everything that differs from the item as it comes, for the island's change list (E1, Tef 2026-12-16).
  const changes: ItemChange[] = ingredientChanges(tabs, p.ingredientCounts, p.restaurantId);
  if (variantChanged && variantGroup) {
    const row = (id?: string) => variantGroup!.rows.find((r) => r.target.type === "variant" && r.target.id === id);
    const isNoneRow = (r?: CustomizeRow) => !r || /^no\b/i.test(r.name);
    const picked = row(p.selectedVariantId);
    const standard = row(defaultVariantId);
    if (isNoneRow(picked) && standard) changes.push({ key: standard.key, name: standard.name, image: standard.image, tag: "Removed", macros: subMacros(ZERO_MACROS, standard.macros) });
    else if (picked) changes.push({ key: picked.key, name: picked.name, image: picked.image, tag: isNoneRow(standard) ? "Extra" : "Swapped", macros: picked.macros });
  }
  const addonResets: Array<() => void> = [];
  groups.filter((g) => addonRefs.has(g.id)).forEach((g) => g.rows.forEach((r) => {
    if (r.target.type === "sauce") {
      const addon = r.target.addon;
      const c = p.sauceCounts[addon.name] ?? 0;
      const b = baselineSauceCounts[addon.name] ?? 0;
      if (c === b) return;
      const unit = toMacros(addon.nutrition);
      changes.push({ key: `sauce:${r.key}`, name: c > 1 ? `${r.name} ×${c}` : r.name, image: r.image, tag: c === 0 ? "Removed" : c > b ? "Extra" : "Less", macros: scaleMacros(unit, c - b) });
      addonResets.push(() => { for (let n = c; n < b; n++) p.customizeHandlers.incrementSauce(addon); for (let n = c; n > b; n--) p.customizeHandlers.decrementSauce(addon); });
    } else if (r.target.type === "addon" && r.target.addon && r.control.kind === "radio") {
      const ref = r.target.ref;
      const baseName = baselineAddonNames[ref] && baselineAddonNames[ref] !== "None" ? baselineAddonNames[ref] : undefined;
      const on = r.control.selected;
      const wasOn = baseName === r.name;
      if (on === wasOn) return;
      if (on) changes.push({ key: `addon:${r.key}`, name: r.name, image: r.image, tag: baseName ? "Swapped" : "Extra", macros: r.macros });
      else if (!g.rows.some((o) => o !== r && o.control.kind === "radio" && o.control.selected && o.name !== "None")) changes.push({ key: `addon:${r.key}`, name: r.name, image: r.image, tag: "Removed", macros: subMacros(ZERO_MACROS, r.macros) });
      if (wasOn || on) addonResets.push(() => p.customizeHandlers.selectAddon(ref, baseName ? p.addons?.[ref]?.items.find((a) => a.name === baseName) ?? null : null));
    }
  }));
  const resetChanges = () => { resetIngredients(); addonResets.forEach((reset) => reset()); };
  // Switching protein keeps Extra: the old protein's extra portion moves to the new one.
  const selectVariant = (id: string) => {
    const from = extraOf(p.selectedVariantId);
    const to = extraOf(id);
    const extra = extraCount(from);
    p.onSelectVariant(id);
    if (from && extra > 0 && from !== to) {
      p.customizeHandlers.setIngredientCount(from, 0);
      if (to) p.customizeHandlers.setIngredientCount(to, extra);
    }
  };
  const handlers: CustomizeHandlers = { ...p.customizeHandlers, selectVariant };

  const showVariants = !variantsAsCustomize && Boolean(p.variants && p.variants.length >= 2 && (!item.hideVariantSelector || item.variantGroupKind === "component"));
  const isCombo = combo.eligible && combo.comboType === "combo-meal";

  const mealRows: MealRow[] = [];
  if (isCombo) {
    const row = (option: MenuItem | undefined, variant: ItemVariant | undefined): MealRow[] =>
      option ? [{ key: option.id ?? option.name, name: `${variant && (option.variants?.length ?? 0) > 1 ? `${variant.label} ` : ""}${option.name}`, image: variant?.image ?? option.image, macros: toMacros(resolveMenuItemVariantNutrition(option, variant, NaN)) }] : [];
    if (combo.selectedBundle) mealRows.push(...row(combo.selectedBundle, undefined));
    mealRows.push(...row(combo.selectedSide, combo.selectedSideVariant), ...row(combo.selectedDrink, combo.selectedDrinkVariant));
  }

  // Combined total with coverage: unlisted macros stay "—", partial ones get "+".
  const mainName = p.selectedVariant ? `${item.name} w/ ${p.selectedVariant.label}` : item.name;
  const mainMacros = toMacros(resolveMenuItemVariantNutrition(item, p.selectedVariant ?? undefined, NaN));
  const coverage = sumNutritionWithCoverage(
    [{ key: "main", name: mainName, macros: mainMacros }, ...mealRows, ...adjustments.added, ...adjustments.sauces]
      .map((row) => ({ key: row.key, label: row.name, nutrition: row.macros })),
  );
  const listedTotal = toMacros(p.nutrition);
  const perItem = coverage.isComplete ? listedTotal : (Object.fromEntries(CORE_NUTRITION_KEYS.map((key) => [
    key, coverage.coverage[key] === "complete" ? listedTotal[key] : coverage.totals[key],
  ])) as typeof listedTotal);
  const perItemCoverage = { ...coverage, totals: perItem };
  // Counts lead the name ("3 ct Chick-n-Strips® Meal"); other variants (sizes, styles) stay as "w/ …" below it.
  const countMatch = p.selectedVariant && !variantsAsCustomize ? /^(\d+)\s*(ct|count|pc|pcs|piece|pieces)\b/i.exec(p.selectedVariant.label.trim()) : null;
  const countPrefix = countMatch ? `${countMatch[1]} ${/^p/i.test(countMatch[2]) ? "pc" : "ct"} ` : "";
  const title = `${countPrefix}${item.name}${isCombo ? " Meal" : ""}`;
  const subtitle = [
    p.selectedVariant && !variantsAsCustomize && !countMatch ? `w/ ${p.selectedVariant.label}` : "",
    isCombo && !combo.selectedBundle
      ? [`${combo.selectedSideVariant && (combo.selectedSide?.variants?.length ?? 0) > 1 ? `${combo.selectedSideVariant.label} ` : ""}${combo.selectedSide?.name ?? ""}`.trim(), combo.selectedDrink?.name].filter(Boolean).join(" · ")
      : "",
  ].filter(Boolean).join(" · ");

  // Lightest real (non-"none") choice in a combo group, for the "640+ cal" combo label.
  const lightest = (options: MenuItem[], noneId?: string) => {
    const values = options.filter((o) => (o.id ?? o.name) !== noneId)
      .map((o) => resolveMenuItemVariantNutrition(o, o.variants?.find((v) => v.id === getDefaultVariantId(o))).calories ?? 0);
    return values.length ? Math.min(...values) : 0;
  };
  const entreeCalories = toMacros(p.baseNutrition).calories;
  const comboMinCalories = combo.eligible
    ? entreeCalories + (combo.bundles.length && !combo.sides.length ? lightest(combo.bundles) : lightest(combo.sides, NO_SIDE_OPTION.id) + lightest(combo.drinks, NO_DRINK_OPTION.id))
    : undefined;

  // Layered combo photo only when the entrée and at least one of side/drink have real product art.
  const comboSideImage = combo.selectedSideVariant?.image ?? combo.selectedSide?.image;
  const comboDrinkImage = combo.selectedDrinkVariant?.image ?? combo.selectedDrink?.image;
  const comboHero = isCombo && !combo.selectedBundle && isUsableImageSource(p.image)
    && (isUsableImageSource(comboSideImage) || isUsableImageSource(comboDrinkImage))
    ? { sideImage: isUsableImageSource(comboSideImage) ? comboSideImage : undefined, drinkImage: isUsableImageSource(comboDrinkImage) ? comboDrinkImage : undefined, bowl: /\bbowl\b/i.test(item.name) }
    : undefined;

  // Bowls are wide and flat, so they get drawn larger next to the sandwiches.
  const isBowl = /\bbowl\b/i.test(item.name);
  const sections: { key: string; title: string; aside?: string; action?: React.ReactNode; sub?: React.ReactNode; node: React.ReactNode }[] = [];
  if (showVariants) {
    const optionsLabel = optionsTitle(item, p.variants!);
    sections.push({
      key: "options", title: optionsLabel,
      sub: <NativeDiffToggle on={compareOptions} onToggle={() => setCompareOptions((v) => !v)} />,
      node: <NativeVariantRail item={item} variants={p.variants!} selectedId={p.selectedVariantId} onSelect={p.onSelectVariant} fallbackImage={p.image} label={optionsLabel} compare={compareOptions} />,
    });
  }
  const slices = p.slices;
  const partial = slices && slices.picked < slices.of ? { slices: slices.picked, of: slices.of, times: slices.times ?? 1 } : undefined;
  if (slices) {
    sections.push({
      key: "portion", title: "How much?",
      action: <WholePizzaButton on={!partial} onClick={() => slices.onPick(slices.of)} />,
      node: <NativeSlicePicker of={slices.of} picked={slices.picked} onPick={(n) => slices.onPick(Math.min(slices.of, Math.max(1, n)))} />,
    });
  }
  if (combo.eligible) {
    // Side and drink open inside the same card once the combo is picked.
    sections.push({ key: "meal", title: "Combo Option", node: (
      <>
        <NativeMealTypePicker comboType={combo.comboType} onChange={combo.onComboTypeChange} itemImage={p.image} sideImage={combo.selectedSideVariant?.image ?? combo.selectedSide?.image} drinkImage={combo.selectedDrinkVariant?.image ?? combo.selectedDrink?.image} entreeCalories={entreeCalories} comboMinCalories={comboMinCalories} bowl={isBowl} />
        {isCombo ? (
          <div className="pt-6">
            <NativeComboPicker
              sides={combo.sides} drinks={combo.drinks} bundles={combo.bundles}
              sideProps={{ selectedId: combo.selectedSideId, selectedVariantId: combo.selectedSideVariantId, onSelect: combo.onSelectSide, onSelectVariant: combo.onSelectSideVariant }}
              drinkProps={{ selectedId: combo.selectedDrinkId, selectedVariantId: combo.selectedDrinkVariantId, onSelect: combo.onSelectDrink, onSelectVariant: combo.onSelectDrinkVariant }}
              selectedBundleId={combo.selectedBundleId} onSelectBundle={combo.onSelectBundle}
            />
          </div>
        ) : null}
      </>
    ) });
  }
  if (tiles.length > 0 || customizeGroups.length > 0) {
    sections.push({
      key: "ingredients", title: "Ingredients",
      action: customizeGroups.length > 0 ? <NativeEditButton onClick={() => openCustomize()} /> : undefined,
      sub: ingredientsChanged ? <NativeResetLink onReset={resetIngredients} /> : undefined,
      node: <NativeIngredientsGrid tiles={tiles} onOpenTab={customizeGroups.length > 0 ? openCustomize : undefined} />,
    });
  }
  if (pageExtras.length) {
    sections.push({ key: "dip", title: pageExtrasTitle, node: <NativeExtrasPanel title={pageExtrasTitle} groups={pageExtras} handlers={handlers} /> });
  }
  const factsParts = buildFactsParts({
    item, restaurantName: p.restaurantName, total: p.nutrition, addons: p.addons, sauceCounts: p.sauceCounts,
    ...(isCombo ? { side: combo.selectedSide, sideVariant: combo.selectedSideVariant, drink: combo.selectedDrink, drinkVariant: combo.selectedDrinkVariant, bundle: combo.selectedBundle } : {}),
  });
  // Nutrition Facts follow the slices picked: that share of the pizza as built.
  const factsNutrition = partial ? scaleNutrition(p.nutrition, partial.slices / partial.of) : p.nutrition;
  const factsSubtitle = partial ? [subtitle, `${partial.slices} of ${partial.of} slices`].filter(Boolean).join(" · ") : subtitle;
  const openFacts = () => { factsTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setFactsOpen(true); };
  const scorable = canScoreProtein(perItemCoverage);
  const proteinScore = scorable ? getProteinPer100Calories(perItem.protein, perItem.calories) : undefined;

  const closeCustomize = useCallback(() => { setCustomizeOpen(false); window.setTimeout(() => customizeTrigger.current?.focus({ preventScroll: true }), 0); }, []);
  const closeFacts = () => { setFactsOpen(false); window.setTimeout(() => factsTrigger.current?.focus({ preventScroll: true }), 0); };

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface-well dark:bg-app-background">
      <NativeItemTopBar onBack={p.onBack} title={title} image={p.image} presentation={item.imagePresentation} condensed={topBar.condensed} />
      <div onScroll={topBar.onScroll} className="h-full overflow-y-auto overscroll-contain pb-[calc(178px+var(--safe-area-bottom))]">
        <NativeItemHero
          image={p.image} presentation={item.imagePresentation} title={title} subtitle={subtitle}
          combo={comboHero}
          restaurantName={p.restaurantName} restaurantLogo={logo} editing={p.isEditing} macros={perItem} proteinScore={proteinScore}
        />
        {p.estimate?.estimated ? <EstimateNote note={p.estimate.note} /> : null}
        {sections.map((section, index) => (
          <NativeSectionCard key={section.key} step={index + 1} title={section.title} aside={section.aside} action={section.action} sub={section.sub}
            collapsible>{section.node}</NativeSectionCard>
        ))}
        <NativeSectionCard step={sections.length + 1} title="Nutrition Facts" collapsible>
          <NativeFactsCard nutrition={factsNutrition} onOpen={openFacts} />
        </NativeSectionCard>
      </div>
      <NativeOrderIsland
        perItem={perItem} coverage={perItemCoverage} quantity={p.quantity}
        onQuantityChange={(next) => p.onQuantityChange(Math.min(MAX_ORDER_QUANTITY, Math.max(1, next)))}
        portion={partial} estimated={p.estimate?.estimated} changes={changes} onResetChanges={resetChanges}
        label={partial ? `${p.isEditing ? "Update" : "Add"} ${slicesLabel(partial.slices)}` : p.submitLabel} disabled={p.submitDisabled} onSubmit={p.onSubmit} onRemove={p.onRemove}
      />
      <NativeCustomizePage open={customizeOpen} title={title} groups={customizeGroups} handlers={handlers} onClose={closeCustomize} initialTab={customizeTab} fixed={fixedParts} />
      <NativeNutritionFactsSheet open={factsOpen} onClose={closeFacts} nutrition={factsNutrition} title={title} subtitle={factsSubtitle} parts={factsParts} />
    </div>
  );
}
