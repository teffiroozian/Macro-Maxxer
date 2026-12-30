import { resolvePrimaryCategory } from "@/lib/ingredientTabs";
import { ingredientIcon } from "@/lib/foodIcons";
import { withDoublePortions } from "@/lib/ordering/builderInteractions";
import { evaluateOrdering } from "@/lib/ordering/evaluate";
import {
  getIngredientCategoryMaxSelections,
  normalizeIngredientCategory,
  resolveChipotleTacoShellForIngredientId,
  resolveIncludedIngredientIds,
  scaleNutritionValues,
  type ChipotleBuildConfiguration,
  type ChipotleBuilderConfig,
  type ChipotleEntreeId,
  type ChipotleKidsMealId,
  type ChipotleTacoCount,
  type ChipotleTacoShell,
  type SplitPortionMode,
} from "@/lib/restaurantBuilders/chipotle";
import { toUniversalChipotleBuildConfiguration } from "@/lib/restaurantBuilders/chipotle/cartAdapter";
import { buildChipotleIngredientMenuItems } from "@/lib/restaurantBuilders/chipotle/ingredientMenuItems";
import type { CartItem } from "@/types/cart";
import type { IngredientItem, MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import type { OrderingGroup, OrderingOption, OrderingPlan, SavedOrdering } from "@/types/ordering";

// Chipotle on the shared build-your-own engine. Each base (and each taco count
// or kid's meal type) becomes one ordering plan built from the same catalog,
// eligibility and included-ingredient rules as before; selection, portions and
// totals then run through lib/ordering like every other builder restaurant.
// Cart items keep Chipotle's saved build format, so orders, saved meals and
// history read them unchanged.

export const BUILD_ENTREES = ["bowl", "burrito", "quesadilla", "salad", "tacos", "kids-meal"] as const;
export type BuildEntree = (typeof BUILD_ENTREES)[number];
export const isBuildEntree = (value: string | null): value is BuildEntree => BUILD_ENTREES.includes(value as BuildEntree);

export const READY_MADE_GROUPS = ["high-protein-menu", "chips-sides", "drinks"] as const;
export type ReadyMadeGroup = (typeof READY_MADE_GROUPS)[number];
export const isReadyMadeGroup = (value: string | null): value is ReadyMadeGroup => READY_MADE_GROUPS.includes(value as ReadyMadeGroup);

export type ChipotleBuildContext = { entree: BuildEntree; kidsMeal: ChipotleKidsMealId; count: ChipotleTacoCount };
export type ChipotlePlan = { context: ChipotleBuildContext; plan: OrderingPlan; items: Map<string, MenuItem>; sameAs: Map<string, string>; config?: ChipotleBuilderConfig };

const SPLIT = new Set(["proteins", "rice", "beans"]);
const PORTIONED = new Set(["rice", "beans", "toppings"]);
const ORDER = ["proteins", "rice", "beans", "toppings", "side"];
const TITLES: Record<string, string> = { proteins: "Protein", rice: "Rice", beans: "Beans", toppings: "Toppings", side: "Side" };
// Same multipliers as before: Light is half a serving, Extra two.
const SERVINGS: Array<{ id: SplitPortionMode; label: string; multiplier: number }> = [
  { id: "light", label: "Light", multiplier: 0.5 },
  { id: "normal", label: "Regular", multiplier: 1 },
  { id: "extra", label: "Extra", multiplier: 2 },
];
const SERVING_ID: Record<SplitPortionMode, string> = { light: "light", normal: "regular", extra: "extra" };

const titleCase = (text: string) => text.trim().split(/\s+/).map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const categoryOf = (item: Pick<MenuItem, "categories">) => normalizeIngredientCategory(resolvePrimaryCategory(item.categories));
const path = (...parts: string[]) => parts.map((part) => `/${encodeURIComponent(part)}`).join("");

export function nutritionOf(item: MenuItem): Nutrition {
  const variant = item.defaultVariantId ? item.variants?.find((value) => value.id === item.defaultVariantId) : undefined;
  return variant?.nutrition ?? item.nutrition;
}

export function chipotlePlanId({ entree, kidsMeal, count }: ChipotleBuildContext) {
  if (entree === "tacos") return `chipotle-tacos-${count}`;
  if (entree === "kids-meal") return `chipotle-kids-${kidsMeal}`;
  return `chipotle-${entree}`;
}

export function chipotlePlanContexts(entree: BuildEntree): ChipotleBuildContext[] {
  if (entree === "tacos") return [3, 1].map((count) => ({ entree, kidsMeal: "build-your-own", count: count as ChipotleTacoCount }));
  if (entree === "kids-meal") return (["build-your-own", "quesadilla"] as const).map((kidsMeal) => ({ entree, kidsMeal, count: 3 }));
  return [{ entree, kidsMeal: "build-your-own", count: 3 }];
}

const shellChoiceOf = ({ entree, kidsMeal }: ChipotleBuildContext) => entree === "tacos" || (entree === "kids-meal" && kidsMeal === "build-your-own");

function ingredientOption(item: MenuItem, extra: Partial<OrderingOption> = {}): OrderingOption {
  return {
    id: item.id!, label: item.name, itemId: item.id, role: "ingredient", ingredientCategory: categoryOf(item),
    image: item.image || ingredientIcon(item.name), max: 1,
    effect: { kind: "add", nutrition: nutritionOf(item) }, ...extra,
  };
}

function servingOption(item: MenuItem): OrderingOption {
  const nutrition = nutritionOf(item);
  return ingredientOption(item, {
    effect: { kind: "none" },
    groups: [{
      id: "serving", label: "Portion", min: 1, max: 1,
      options: SERVINGS.map(({ id, label, multiplier }) => ({
        id: SERVING_ID[id], label, max: 1, defaultQuantity: id === "normal" ? 1 : 0,
        effect: { kind: "add", nutrition: scaleNutritionValues(nutrition, multiplier) },
      })),
    }],
  });
}

// Exactly half, unrounded, so the engine recognises the pair as two halves of one serving.
const halfOf = (nutrition: Nutrition): Nutrition =>
  Object.fromEntries(Object.entries(nutrition).map(([key, value]) => [key, typeof value === "number" ? value / 2 : value])) as Nutrition;

const sum = (panels: Nutrition[]): Nutrition => {
  const total: Nutrition = { calories: 0, protein: 0, carbs: 0, totalFat: 0 };
  for (const key of ["satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"] as const) {
    if (panels.every((panel) => panel[key] !== undefined)) total[key] = 0;
  }
  for (const panel of panels) for (const key of Object.keys(total) as Array<keyof Nutrition>) (total[key] as number) += panel[key] as number;
  return total;
};

export function buildChipotlePlan(context: ChipotleBuildContext, ingredients: IngredientItem[], config?: ChipotleBuilderConfig): ChipotlePlan {
  const { entree, kidsMeal, count } = context;
  const chipotle = config?.chipotle;
  const shellIds = chipotle?.tacoShellIngredientIds ?? [];
  const removable = new Set(chipotle?.includedRemovableIngredientIds ?? []);
  const shellChoice = shellChoiceOf(context);
  const included = resolveIncludedIngredientIds({ selectedEntree: entree, selectedKidsMeal: kidsMeal, selectedTacoShell: "crispy", selectedTacoCount: count, builderConfig: config });
  const portionMultiplier = config?.entreeOptions?.[entree]?.portionMultiplier ?? 1;
  // Tacos: one taco is a third of the three-taco fillings; shells are per count already.
  const list = buildChipotleIngredientMenuItems({
    restaurantId: "chipotle", ingredients, selectedEntree: entree, selectedTacoCount: count, selectedKidsMeal: kidsMeal,
    selectedIncludedIngredientIds: included, tacoShellIngredientIds: shellIds, builderConfig: config,
    getIngredientPortionMultiplier: (id?: string) => (!id || entree !== "tacos" ? portionMultiplier : portionMultiplier * (shellIds.includes(id) ? 1 : count / 3)),
    getSelectedIngredientPortionMultiplier: () => 1,
  }).filter((item) => item.id).sort((a, b) => (a.defaultOrder ?? 0) - (b.defaultOrder ?? 0));
  const items = new Map(list.map((item) => [item.id!, item]));

  const groups: OrderingGroup[] = [];
  const base: Nutrition[] = [];
  const pinned = list.filter((item) => categoryOf(item) === "included ingredients");
  if (pinned.length && shellChoice) {
    const shell = pinned.find((item) => included.includes(item.id!));
    if (shell) base.push(nutritionOf(shell));
    groups.push({
      id: "shell", label: entree === "tacos" ? "Shell" : "Tortilla", min: 1, max: 1,
      options: pinned.map((item) => ({ ...ingredientOption(item), defaultQuantity: item === shell ? 1 : 0, effect: { kind: "included" as const, nutrition: nutritionOf(item) } })),
    });
  } else if (pinned.length) {
    const ordered = [...pinned].sort((a, b) => included.indexOf(a.id!) - included.indexOf(b.id!));
    base.push(...ordered.map(nutritionOf));
    groups.push({
      id: "included", label: "Included", min: 0, max: null,
      options: ordered.map((item) => ingredientOption(item, { min: removable.has(item.id!) ? 0 : 1, defaultQuantity: 1, effect: { kind: "included", nutrition: nutritionOf(item) } })),
    });
  }

  const byCategory = new Map<string, MenuItem[]>();
  for (const item of list) {
    const category = categoryOf(item);
    if (category === "included ingredients") continue;
    byCategory.set(category, [...(byCategory.get(category) ?? []), item]);
  }
  const categories = [...ORDER.filter((id) => byCategory.has(id)), ...[...byCategory.keys()].filter((id) => !ORDER.includes(id))];
  for (const category of categories) {
    const members = byCategory.get(category)!;
    const max = getIngredientCategoryMaxSelections({ category, selectedEntree: entree, selectedKidsMeal: kidsMeal, builderConfig: config });
    const label = TITLES[category] ?? titleCase(category);
    const id = slug(category);
    if (SPLIT.has(category) && max === 2) {
      // One full serving (portion choice; a single protein can be doubled) or two halves.
      const full = members.map((item) => (PORTIONED.has(category) ? servingOption(item) : ingredientOption(item)));
      const halves = members.map((item) => ingredientOption(item, { effect: { kind: "add", nutrition: halfOf(nutritionOf(item)) } }));
      groups.push({
        id, label, min: 0, max: 1,
        options: [
          { id: "full", label: "One full portion", max: 1, effect: { kind: "none" }, groups: [{ id: `${id}-full`, label, min: 1, max: 1, options: full }] },
          { id: "halves", label: "Two half portions", max: 1, effect: { kind: "none" }, groups: [{ id: `${id}-halves`, label, min: 2, max: 2, options: halves }] },
        ],
      });
      continue;
    }
    groups.push({
      id, label, min: 0, max: typeof max === "number" && max < 99 ? max : null,
      options: members.map((item) => (PORTIONED.has(category) ? servingOption(item) : ingredientOption(item))),
    });
  }

  // A single protein can be doubled (two full servings), as before.
  const plan: OrderingPlan = withDoublePortions({ id: chipotlePlanId(context), label: config?.entreeOptions?.[entree]?.label, baseNutrition: sum(base), groups });
  // Ready-made meals name some parts by another base's id (a single taco's chicken, a burrito's guacamole).
  // Those are the same part here, whose numbers this plan already sizes for the base.
  const sameAs = new Map(ingredients.flatMap((part) => {
    if (!part.id || items.has(part.id)) return [];
    const twin = list.find((item) => item.name === part.name && categoryOf(item) === categoryOf(part));
    return twin ? [[part.id, twin.id!] as const] : [];
  }));
  return { context, plan, items, sameAs, config };
}

// The protein named in a build's title, as before: "Chicken Bowl", "Veggie Tacos".
function proteinNames(chipotlePlan: ChipotlePlan, quantities: SavedOrdering["quantities"]) {
  return selectedIds(chipotlePlan, quantities).filter((id) => categoryOf(chipotlePlan.items.get(id)!) === "proteins")
    .map((id) => titleCase(chipotlePlan.items.get(id)!.name));
}

// Every picked ingredient id, included ones still on first.
export function selectedIds({ plan }: ChipotlePlan, quantities: SavedOrdering["quantities"]) {
  const ids: string[] = [];
  const visit = (groups: ReturnType<typeof evaluateOrdering>["groups"]) => {
    for (const group of groups) {
      if (group.group.id === "serving") continue;
      for (const entry of group.options) {
        if (entry.quantity > 0 && entry.option.itemId && !ids.includes(entry.option.itemId)) ids.push(entry.option.itemId);
        for (const instance of entry.instances) visit(instance.children);
      }
    }
  };
  visit(evaluateOrdering(plan, quantities).groups);
  return ids;
}

// Engine selection -> Chipotle's saved build format (unchanged for cart, saved meals and history).
export function chipotleConfiguration(chipotlePlan: ChipotlePlan, quantities: SavedOrdering["quantities"], shell?: ChipotleTacoShell): ChipotleBuildConfiguration {
  const { context, plan, items } = chipotlePlan;
  const result = evaluateOrdering(plan, quantities);
  const ids = selectedIds(chipotlePlan, quantities);
  const portions: Record<string, SplitPortionMode> = {};
  let double = false;
  const walk = (groups: typeof result.groups) => {
    for (const group of groups) for (const entry of group.options) {
      if (!entry.quantity) continue;
      const id = entry.option.itemId;
      const category = id ? categoryOf(items.get(id)!) : "";
      if (id && category === "proteins" && entry.quantity === 2) double = true;
      if (id && PORTIONED.has(category)) {
        const serving = entry.instances[0]?.children.find((child) => child.group.id === "serving")?.options.find((option) => option.quantity > 0);
        const mode = (Object.entries(SERVING_ID).find(([, value]) => value === serving?.option.id)?.[0] ?? "normal") as SplitPortionMode;
        portions[id] = mode;
      }
      for (const instance of entry.instances) walk(instance.children);
    }
  };
  walk(result.groups);
  const shellGroup = result.groups.find((group) => group.group.id === "shell");
  const pickedShell = shellGroup?.options.find((entry) => entry.quantity > 0)?.option.itemId;
  const selectedShell: ChipotleTacoShell = shell ?? (pickedShell ? resolveChipotleTacoShellForIngredientId(pickedShell, chipotlePlan.config) : "crispy");
  return {
    selectedEntree: context.entree as ChipotleEntreeId,
    selectedIngredientItems: Object.fromEntries(ids.map((id) => [id, { quantity: 1 }])),
    selectedIngredientVariantIds: Object.fromEntries(ids.flatMap((id) => {
      const variantId = items.get(id)?.defaultVariantId;
      return variantId ? [[id, variantId]] : [];
    })),
    proteinPortionMode: double ? "double" : "normal",
    splitPortionModeById: portions,
    selectedTacoShell: selectedShell,
    selectedTacoCount: context.count,
    selectedKidsMeal: context.kidsMeal,
  };
}

// Chipotle's saved build format -> engine selection, for editing an order or a ready-made preset.
export function chipotleQuantities(chipotlePlan: ChipotlePlan, saved: ChipotleBuildConfiguration): SavedOrdering["quantities"] {
  const { plan, items, sameAs, config } = chipotlePlan;
  const here = <T,>(byId: Record<string, T> = {}) => Object.fromEntries(Object.entries(byId).map(([id, value]) => [sameAs.get(id) ?? id, value]));
  const configuration = { ...saved, selectedIngredientItems: here(saved.selectedIngredientItems), splitPortionModeById: here(saved.splitPortionModeById) };
  const chosen = Object.entries(configuration.selectedIngredientItems ?? {}).filter(([, entry]) => entry.quantity > 0);
  const chosenIds = new Set(chosen.map(([id]) => id));
  const quantities: SavedOrdering["quantities"] = {};
  for (const group of plan.groups) {
    if (group.id === "shell") {
      const soft = configuration.selectedTacoShell === "soft";
      const pick = group.options.find((option) => chosenIds.has(option.id)) ?? group.options.find((option) => (resolveChipotleTacoShellForIngredientId(option.id, config) === "soft") === soft);
      for (const option of group.options) quantities[path(group.id, option.id)] = Number(option === pick);
      continue;
    }
    if (group.id === "included") {
      for (const option of group.options) quantities[path(group.id, option.id)] = Number(chosenIds.has(option.id) || (option.min ?? 0) > 0);
      continue;
    }
    const portionOf = (id: string, quantity: number): SplitPortionMode =>
      configuration.splitPortionModeById?.[id] ?? (quantity <= 0.5 ? "light" : quantity >= 2 ? "extra" : "normal");
    const setServing = (prefix: string, option: OrderingOption, quantity: number) => {
      if (!option.groups) return;
      const mode = portionOf(option.id, quantity);
      for (const serving of option.groups[0].options) quantities[`${prefix}${path("serving", serving.id)}`] = Number(serving.id === SERVING_ID[mode]);
    };
    const split = group.options.length === 2 && group.options[0].id === "full" && group.options[1].id === "halves";
    if (split) {
      const [full, halves] = group.options;
      const picked = full.groups![0].options.filter((option) => chosenIds.has(option.id));
      if (!picked.length) continue;
      const two = picked.length >= 2;
      quantities[path(group.id, "full")] = Number(!two);
      quantities[path(group.id, "halves")] = Number(two);
      if (two) {
        for (const option of picked.slice(0, 2)) quantities[path(group.id, "halves", halves.groups![0].id, option.id)] = 1;
      } else {
        const option = picked[0];
        const isProtein = categoryOf(items.get(option.id)!) === "proteins";
        const prefix = path(group.id, "full", full.groups![0].id, option.id);
        quantities[prefix] = isProtein && configuration.proteinPortionMode === "double" ? 2 : 1;
        setServing(prefix, option, configuration.selectedIngredientItems[option.id].quantity);
      }
      continue;
    }
    let picks = 0;
    for (const option of group.options) {
      if (!chosenIds.has(option.id) || (group.max !== null && picks >= group.max)) continue;
      picks += 1;
      const prefix = path(group.id, option.id);
      quantities[prefix] = 1;
      setServing(prefix, option, configuration.selectedIngredientItems[option.id].quantity);
    }
  }
  return evaluateOrdering(plan, quantities).quantities;
}

export function chipotleBuildName(chipotlePlan: ChipotlePlan, quantities: SavedOrdering["quantities"], config?: ChipotleBuilderConfig) {
  const { entree, kidsMeal } = chipotlePlan.context;
  const proteins = [...new Set(proteinNames(chipotlePlan, quantities))];
  const protein = proteins.length === 0 ? "Veggie" : proteins.length === 1 ? proteins[0] : `${proteins[0]} and ${proteins[1]}`;
  if (entree === "kids-meal") return `Kid's ${protein} ${kidsMeal === "quesadilla" ? "Quesadilla" : "Build Your Own"}`;
  return `${protein} ${config?.entreeOptions?.[entree]?.label ?? titleCase(entree)}`;
}

export function chipotleBuildImage(context: ChipotleBuildContext, config?: ChipotleBuilderConfig) {
  const entreeImage = config?.entreeOptions?.[context.entree]?.image ?? "";
  if (context.entree !== "kids-meal") return entreeImage;
  return config?.chipotle?.kidsMealOptions?.find((option) => option.id === context.kidsMeal)?.image ?? entreeImage;
}

// The cart item a Chipotle build saves as. Totals come from the engine; like
// before, each value is rounded and the kid's quesadilla to the nearest 10 cal.
export function chipotleCartItem({ chipotlePlan, quantities, quantity, config, preset }: {
  chipotlePlan: ChipotlePlan;
  quantities: SavedOrdering["quantities"];
  quantity: number;
  config?: ChipotleBuilderConfig;
  preset?: { itemId: string; name: string; image?: string };
}): CartItem | undefined {
  const result = evaluateOrdering(chipotlePlan.plan, quantities);
  if (!result.nutrition) return undefined;
  const { context } = chipotlePlan;
  const totals = Object.fromEntries(Object.entries(result.nutrition).map(([key, value]) => [key, Math.round(value as number)])) as Nutrition;
  if (context.entree === "kids-meal" && context.kidsMeal === "quesadilla") totals.calories = Math.round(result.nutrition.calories / 10) * 10;
  return {
    id: crypto.randomUUID(),
    restaurantId: "chipotle",
    itemId: preset?.itemId ?? "chipotle-build",
    name: preset?.name ?? chipotleBuildName(chipotlePlan, result.quantities, config),
    image: preset?.image || chipotleBuildImage(context, config),
    quantity,
    macrosPerItem: { calories: totals.calories, protein: totals.protein, carbs: totals.carbs, totalFat: totals.totalFat },
    nutritionPerItem: totals,
    selection: { type: "build-your-own", buildConfiguration: toUniversalChipotleBuildConfiguration(chipotleConfiguration(chipotlePlan, result.quantities)) },
  };
}
