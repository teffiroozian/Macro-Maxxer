import { BREAKFAST_HOURS, isOutsideBreakfastHours, type BreakfastHours } from "@/lib/breakfastHours";
import { getProteinScore } from "@/lib/native/fullMenu";
import { findRestaurantImage } from "@/lib/restaurantImages";
import { getCategoryPresets, getSelectedCategoryPreset, selectCategoryPreset, type CategoryPreset } from "@/lib/menuSections/categoryPresets";
import type { Filters } from "@/lib/menuSections/filterOptions";
import { filterMenuItems, getSearchTerms, RANKED_ALL_FILTER_KEYS, type RankedAllFilterKey } from "@/lib/menuSections/filtering";
import { matchesOrderedTerms } from "@/lib/search/matchText";
import { getPrimaryMenuCategory, matchesMenuMembership } from "@/lib/menuSections/memberships";
import { isCateringCategory, isGroupPieces, isGroupSizeItem, isMainCategory, isSideCategory } from "@/lib/menuSections/sectionRoles";
import { getNutritionControlData, reconcileNutritionThresholds } from "@/lib/menuSections/nutritionPresets";
import { readPreferences } from "@/lib/native/preferences";
import { getOfficialRankingItems, selectRankingItems, variantLabelParts } from "@/lib/menuSections/ranking";
import type { CategorySelectionState } from "@/lib/menuSections/resultCounts";
import { getRankState, isDefaultOrderSort, SORT_OPTION_VALUES, type RankMetric, type SortOption } from "@/lib/menuSections/sortOptions";
import { applyRestaurantMenuSectionOrder, getCategoryLabel, hasDeclaredMenuOrder, sortItems } from "@/lib/menuSections/sorting";
import { getRankedMenuItemTitle } from "@/lib/menuItemCard/titlePresentation";
import { getDefaultMenuItemNutrition } from "@/lib/nutrition";
import type { MenuItem } from "@/types/menu";

// Everything that narrows the menu on a native restaurant page.
export type RestaurantMenuView = { filters: Filters; sort: SortOption; goal: GoalId | null };

const NO_GROUPS = Object.fromEntries(RANKED_ALL_FILTER_KEYS.map((key) => [key, new Set<string>()])) as Record<RankedAllFilterKey, Set<string>>;

// The phone lists one row per item until the sizes or flavors are asked for.
export const NATIVE_VARIANT_DEFAULTS = { showServingSizeVariants: false, showRecipeVariants: false, separateSizesInProteinScore: false } as const;
export type VariantKey = keyof typeof NATIVE_VARIANT_DEFAULTS;

const run = (items: MenuItem[], filters: Filters, searchTerms: string[] = []) =>
  filterMenuItems({ items, filters, searchTerms, rankedChildSelections: NO_GROUPS, isRankingView: false });

const scopeOf = (filters: Filters): Filters => ({ categories: filters.categories, categoryTags: filters.categoryTags, categoryExclusions: filters.categoryExclusions });

const NUTRITION_KEYS = ["caloriesMax", "proteinMin", "proteinScoreMin", "carbsMax", "fatMax", "fiberMin", "sodiumMax", "sugarMax"] as const;
export type NutritionFilterKey = (typeof NUTRITION_KEYS)[number];
export const ADVANCED_KEYS: NutritionFilterKey[] = ["carbsMax", "fatMax", "fiberMin", "sodiumMax", "sugarMax"];

export const countActive = (filters: Filters, keys: readonly NutritionFilterKey[] = NUTRITION_KEYS) => keys.filter((key) => filters[key] !== undefined).length;
export const clearNutrition = (filters: Filters): Filters => ({ ...filters, ...Object.fromEntries(NUTRITION_KEYS.map((key) => [key, undefined])) });
const nutritionOf = (filters: Filters): Filters => Object.fromEntries(NUTRITION_KEYS.map((key) => [key, filters[key]]));

export type RestaurantMenu = {
  restaurantId: string;
  items: MenuItem[];
  // Every size and flavor as its own row, the way the web app ranks them.
  official: MenuItem[];
  presets: CategoryPreset[];
  main: CategoryPreset;
  allIds: string[];
  sizePreference?: string;
  hasFiber: boolean;
  // Official chain-wide breakfast hours, when the restaurant states them.
  breakfastHours?: BreakfastHours;
};

export function createRestaurantMenu(restaurantId: string, items: MenuItem[], sizePreference?: string, breakfastHours: BreakfastHours | undefined = BREAKFAST_HOURS[restaurantId]): RestaurantMenu {
  const presets = getCategoryPresets(items, restaurantId).filter((preset) => preset.ids.length > 0 || preset.tags?.length);
  const all = presets.find((preset) => preset.id === "all") ?? presets[0] ?? { id: "all" as const, label: "All items", ids: [] };
  return {
    restaurantId,
    breakfastHours,
    items,
    official: getOfficialRankingItems(items),
    presets,
    main: presets.find((preset) => preset.id === "main") ?? all,
    allIds: all.ids,
    sizePreference,
    hasFiber: items.some((item) => (getDefaultMenuItemNutrition(item).fiber ?? 0) > 0),
  };
}

export const defaultView = (menu: RestaurantMenu): RestaurantMenuView => ({
  filters: selectCategoryPreset({ ...NATIVE_VARIANT_DEFAULTS }, menu.main),
  // Most people are here for protein: rank by it unless they picked another default sort in Profile.
  sort: readPreferences().defaultSort,
  goal: null,
});

// The chosen part of the menu, one row per listed item or size, before any
// nutrition limit.
export type RowOptions = { splitCounts?: boolean };

export function poolRows(menu: RestaurantMenu, view: Pick<RestaurantMenuView, "filters" | "sort">, options: RowOptions = {}): MenuItem[] {
  const scoped = run(menu.official, scopeOf(view.filters));
  const one = selectRankingItems(scoped, view.sort, view.filters, menu.sizePreference);
  const rows = options.splitCounts && splitsCounts(view) ? splitCountSizes(menu, scoped, one, view) : one;
  // The main menu is food for one: party packs, catering and "Meal for 2"
  // stay in their own sections (Explore), never in the main Full menu.
  return view.filters.categoryPreset === "main" ? rows.filter((item) => !isGroupSizeItem(item.name)) : rows;
}

// ── Sizes and counts (Tef, 2026-12-15) ──────────────────────────────────
// The Full menu ranked by an amount (protein, calories, carbs, fat, fiber) lists every piece count
// on its own card (5, 8 and 12 ct rank where they belong), labeled with a small grey size pill.
// Protein Score is a ratio (every count scores the same), cup sizes (Small/Medium/Large) would fill a
// "lowest" list with Smalls, and Explore is for browsing: those keep one card per item.
const COUNT_SIZE = /\b(\d+)\s*(?:ct|count|pc|pcs|piece|pieces)\b/i;
const rowVariantLabel = (row: MenuItem) => (row.variants?.length === 1 ? row.variants[0].label : "");
const piecesOf = (row: MenuItem) => { const match = COUNT_SIZE.exec(rowVariantLabel(row)); return match ? Number(match[1]) : undefined; };

export function splitsCounts(view: Pick<RestaurantMenuView, "filters" | "sort">): boolean {
  if (isDefaultOrderSort(view.sort) || view.filters.showServingSizeVariants) return false;
  return getRankState(view.sort).metric !== "protein-score";
}

function splitCountSizes(menu: RestaurantMenu, scoped: MenuItem[], one: MenuItem[], view: Pick<RestaurantMenuView, "filters" | "sort">): MenuItem[] {
  const every = selectRankingItems(scoped, view.sort, { ...view.filters, showServingSizeVariants: true }, menu.sizePreference);
  const counts = new Map<string, MenuItem[]>();
  for (const row of every) {
    const pieces = piecesOf(row);
    // A group size (over 12 nuggets, 10 wings, 6 tenders) stays out.
    if (pieces === undefined || isGroupPieces(row.name, pieces)) continue;
    const key = row.id ?? row.name;
    counts.set(key, [...(counts.get(key) ?? []), row]);
  }
  return one.flatMap((row) => {
    if (piecesOf(row) === undefined) return [row];
    const sizes = counts.get(row.id ?? row.name);
    return sizes && sizes.length > 1 ? sizes : [row];
  });
}

// The size a row stands for ("8 ct", "Large") when its item comes in more than one size, shown as a
// small grey label under the name wherever the item stands on its own (L2, Tef 2026-12-15).
export function rowSizeLabel(row: MenuItem, family: MenuItem | undefined): string | undefined {
  if ((family?.variants?.length ?? 0) < 2 || family?.variantGroupKind === "component") return undefined;
  const label = rowVariantLabel(row).trim();
  return label && variantLabelParts(label).size ? label.replace(/\bCt\b/g, "ct") : undefined;
}
// A row's count label when the Full menu lists counts apart.
export const countSizeLabel = (row: MenuItem) => (piecesOf(row) !== undefined ? rowVariantLabel(row).trim().replace(/\bCt\b/g, "ct") : undefined);
// The item's name alone, for cards that carry the size label.
export const bareTitle = (row: MenuItem) => getRankedMenuItemTitle(row.name, undefined);

export function menuRows(menu: RestaurantMenu, view: Pick<RestaurantMenuView, "filters" | "sort">, options: RowOptions = {}): { rows: MenuItem[]; pool: number } {
  const pool = poolRows(menu, view, options);
  const rows = run(pool, nutritionOf(view.filters));
  return { rows: isDefaultOrderSort(view.sort) ? sortItems(rows, view.sort, "menu") : sortItems([...rows].sort((a, b) => a.name.localeCompare(b.name)), view.sort, "menu"), pool: pool.length };
}

export type MenuGroup = { id: string; title: string; rows: MenuItem[] };

// Menu order keeps the restaurant's sections; a ranking is one flat list.
// keepSections ranks inside each section instead (the long Explore menu).
export function groupRows(menu: RestaurantMenu, rows: MenuItem[], sort: SortOption, keepSections = false, now: Date = new Date()): MenuGroup[] {
  if (!rows.length) return [];
  if (!isDefaultOrderSort(sort) && !keepSections) return [{ id: "ranked", title: "", rows }];
  const byCategory = new Map<string, MenuItem[]>();
  for (const row of rows) {
    const category = getPrimaryMenuCategory(row);
    byCategory.set(category, [...(byCategory.get(category) ?? []), row]);
  }
  // Same order as Explore the menu, so its tabs and the list agree.
  const order = browseOrder(menu);
  const listed = breakfastLast(menu, [...order.filter((id) => byCategory.has(id)), ...[...byCategory.keys()].filter((id) => !order.includes(id))], now);
  return listed.map((id) => ({ id, title: getCategoryLabel(id, "menu", menu.restaurantId), rows: byCategory.get(id) ?? [] }));
}

// Outside a restaurant's official breakfast hours, Breakfast moves below the
// last main entrée section (still above sides, drinks, treats and sauces).
function breakfastLast(menu: RestaurantMenu, ids: string[], now: Date): string[] {
  const at = ids.indexOf("breakfast");
  if (at < 0 || !isOutsideBreakfastHours(menu.breakfastHours, now)) return ids;
  const rest = ids.filter((id) => id !== "breakfast");
  let lastMain = -1;
  rest.forEach((id, index) => { if (!isSideSection(id)) lastMain = index; });
  rest.splice(lastMain + 1, 0, "breakfast");
  return rest;
}

export function searchRows(menu: RestaurantMenu, query: string): MenuItem[] {
  const terms = getSearchTerms(query);
  if (!terms.length) return [];
  const rows = run(selectRankingItems(run(menu.official, {}), SORT_OPTION_VALUES.DEFAULT_ORDER, { ...NATIVE_VARIANT_DEFAULTS }, menu.sizePreference), {}, terms);
  const first = query.trim().toLowerCase();
  // Names holding the typed text come first, then names holding every term in order ("egg b" finds
  // "Egg & Cheese Biscuit"), the way the all-restaurants search counts matches; looser matches follow.
  const place = (item: MenuItem) => {
    const name = item.name.toLowerCase();
    const at = name.indexOf(first);
    if (at >= 0) return at;
    return matchesOrderedTerms(name, terms) ? 1000 + name.indexOf(terms[0]) : Infinity;
  };
  return rows.map((item, index) => ({ item, index, at: place(item) })).sort((a, b) => (a.at === b.at ? a.index - b.index : a.at - b.at)).map((entry) => entry.item);
}

// A size other than the item's usual one is named on the card.
export function rowTitle(item: MenuItem, variantsShown: boolean): string {
  const variant = item.variants?.length === 1 ? item.variants[0] : undefined;
  const unusual = variant && item.rankingFamilyDefaultVariantId !== undefined && item.rankingFamilyDefaultVariantId !== variant.id;
  return getRankedMenuItemTitle(item.name, variant && (unusual || variantsShown) ? variant.label : undefined);
}
export const rowKey = (item: MenuItem) => `${item.id ?? item.name}:${item.defaultVariantId ?? ""}`;

export type MenuCategory = { id: string; label: string; count: number; state: CategorySelectionState };

// Counts follow the nutrition limits, like the web filters.
export function menuCategories(menu: RestaurantMenu, filters: Filters): MenuCategory[] {
  const totals = new Map<string, number>();
  for (const row of countRows(menu, filters, {})) totals.set(getPrimaryMenuCategory(row), (totals.get(getPrimaryMenuCategory(row)) ?? 0) + 1);
  return browseOrder(menu).map((id) => {
    const rows = menu.official.filter((row) => getPrimaryMenuCategory(row) === id);
    const included = rows.filter((row) => matchesMenuMembership(row, filters.categories, filters.categoryTags, filters.categoryExclusions)).length;
    return { id, label: getCategoryLabel(id, "menu", menu.restaurantId), count: totals.get(id) ?? 0, state: included === 0 ? "none" : included === rows.length ? "all" : "some" };
  });
}

// One row per item in each category, so a family shows up wherever it has a size.
function countRows(menu: RestaurantMenu, filters: Filters, scope: Filters): MenuItem[] {
  const seen = new Set<string>();
  const settings = { showServingSizeVariants: filters.showServingSizeVariants, showRecipeVariants: filters.showRecipeVariants };
  const inScope = run(menu.official, scope);
  const perCategory = menu.allIds.flatMap((id) => selectRankingItems(inScope.filter((row) => getPrimaryMenuCategory(row) === id), SORT_OPTION_VALUES.DEFAULT_ORDER, settings, menu.sizePreference));
  return run(perCategory, nutritionOf(filters)).filter((row) => {
    const key = `${rowKey(row)}:${getPrimaryMenuCategory(row)}`;
    return !seen.has(key) && Boolean(seen.add(key));
  });
}

export const presetCount = (menu: RestaurantMenu, preset: CategoryPreset, view: RestaurantMenuView) =>
  menuRows(menu, { filters: selectCategoryPreset(view.filters, preset), sort: SORT_OPTION_VALUES.DEFAULT_ORDER }).rows.length;

export const selectedPreset = (menu: RestaurantMenu, filters: Filters) => getSelectedCategoryPreset(filters, menu.presets);

export const hasCategories = (filters: Filters) => Boolean(filters.categories?.length || filters.categoryTags?.length);

export const nutritionControlsFor = (items: MenuItem[], filters: Filters) =>
  getNutritionControlData({ items, filters, searchTerms: [], rankedChildSelections: NO_GROUPS, isRankingView: false });
export const nutritionControls = (menu: RestaurantMenu, filters: Filters) => nutritionControlsFor(menu.items, filters);

// Keeps limits inside what the chosen categories can show.
export const reconcile = (menu: RestaurantMenu, filters: Filters): Filters => reconcileNutritionThresholds(filters, nutritionControls(menu, filters));

export const METRIC_LABELS: Record<RankMetric, string> = { protein: "Protein", calories: "Calories", "protein-score": "Protein Score", carbs: "Carbs", fat: "Fat", fiber: "Fiber" };

export function rankText(sort: SortOption): string {
  if (isDefaultOrderSort(sort)) return "in menu order";
  const { metric, direction } = getRankState(sort);
  const name = metric === "protein-score" ? "Protein Score" : METRIC_LABELS[metric].toLowerCase();
  return `${direction} ${name} first`;
}

export type FilterChip = { key: NutritionFilterKey; label: string };
export function filterChips(filters: Filters): FilterChip[] {
  const label: Record<NutritionFilterKey, (value: string) => string> = {
    caloriesMax: (v) => `Under ${v} cal`,
    proteinMin: (v) => `${v}g+ protein`,
    proteinScoreMin: (v) => `Protein Score ${v}+`,
    carbsMax: (v) => `${v}g carbs or less`,
    fatMax: (v) => `${v}g fat or less`,
    fiberMin: (v) => `${v}g+ fiber`,
    sodiumMax: (v) => `${v}mg sodium or less`,
    sugarMax: (v) => `${v}g sugar or less`,
  };
  return NUTRITION_KEYS.flatMap((key) => {
    const value = filters[key];
    return value === undefined ? [] : [{ key, label: label[key](value.toLocaleString("en-US")) }];
  });
}

export function isNarrowed(menu: RestaurantMenu, view: RestaurantMenuView): boolean {
  return view.sort !== defaultView(menu).sort || countActive(view.filters) > 0 || selectedPreset(menu, view.filters)?.id !== menu.main.id;
}

// ── Explore by goal ──────────────────────────────────────────────────────

export type GoalId = "high-protein" | "lean-protein" | "low-calorie" | "low-carb" | "high-fiber" | "low-fat";
type GoalRule = { id: GoalId; label: string; sort: SortOption; limits: Filters; photo: SortOption };

const GOALS: GoalRule[] = [
  { id: "high-protein", label: "High protein", sort: "highest-protein", limits: {}, photo: "highest-protein" },
  { id: "lean-protein", label: "Lean protein", sort: "highest-protein-score", limits: {}, photo: "highest-protein-score" },
  { id: "low-calorie", label: "Low calorie", sort: "highest-protein", limits: { caloriesMax: 400 }, photo: "lowest-calories" },
  { id: "low-carb", label: "Low carb", sort: "highest-protein", limits: { carbsMax: 20 }, photo: "lowest-carbs" },
  { id: "high-fiber", label: "High fiber", sort: "highest-fiber", limits: {}, photo: "highest-fiber" },
  { id: "low-fat", label: "Low fat", sort: "highest-protein", limits: { fatMax: 15 }, photo: "lowest-fat" },
];

export function applyGoal(menu: RestaurantMenu, view: RestaurantMenuView, id: GoalId): RestaurantMenuView {
  const rule = GOALS.find((goal) => goal.id === id);
  if (!rule) return view;
  const filters = selectCategoryPreset({ ...clearNutrition(view.filters), cardDisplayOverride: undefined, ...rule.limits }, menu.main);
  return { filters, sort: rule.sort, goal: id };
}

export type Goal = { id: GoalId; label: string; photo?: MenuItem };

// Goals nothing on the menu can meet are left out. Each shows its own photo.
export function exploreGoals(menu: RestaurantMenu): Goal[] {
  const used = new Set<string>();
  const base = defaultView(menu);
  return GOALS.filter((goal) => goal.id !== "high-fiber" || menu.hasFiber).flatMap((goal) => {
    const applied = applyGoal(menu, base, goal.id);
    if (!menuRows(menu, applied).rows.length) return [];
    const ranked = menuRows(menu, { filters: applied.filters, sort: goal.photo }).rows.filter((row) => row.image);
    const photo = ranked.find((row) => !used.has(row.image ?? "")) ?? ranked[0];
    if (photo?.image) used.add(photo.image);
    return [{ id: goal.id, label: goal.label, photo }];
  });
}

export const goalLabel = (id: GoalId) => GOALS.find((goal) => goal.id === id)?.label ?? "";

// ── Featured picks ───────────────────────────────────────────────────────

export type PickReason = "score" | "protein" | "breakfast" | "fiber" | "carbs" | "calories";
export type FeaturedPick = { item: MenuItem; reason: PickReason; label: string; size?: string };

const PICK_LIMIT = 4;
// Side-type sections (sides, drinks, treats, sauces, Other) versus mains.
// Universal: the same section names the main menu uses (lib/menuSections/sectionRoles.ts).
export const isSideSection = isSideCategory;
// Smart default per section: mains follow the menu's sort; side-type
// sections follow it too, except a protein ranking, which they rank by
// lowest calories instead (nobody wants the most-protein lemonade).
export function smartSectionSort(id: string, main: SortOption): SortOption {
  return isSideSection(id) && (main === "highest-protein" || main === "highest-protein-score") ? "lowest-calories" : main;
}
// Kids meals can sit in an adult section (Chick-fil-A files them under Chicken).
const KIDS_ITEM = /\bkid'?s?\b|\bkid’s\b|happy meal/i;
// Enough protein for a low number to still be a meal.
const MEAL_PROTEIN = 15;

// A label is only used for the item it is true of. When that item is already
// featured, the next strength is tried instead of naming a runner-up.
export function featuredPicks(menu: RestaurantMenu): FeaturedPick[] {
  // Main menu items only, never group-size ones (already off the main menu).
  // A bundle features only when it is the main menu itself (Wingstop sells
  // wings by the piece as bundles); combos and meals elsewhere never do.
  const shown = menuRows(menu, defaultView(menu)).rows.filter((item) => !item.bundle || menu.main.ids.includes(getPrimaryMenuCategory(item)));
  // Build-your-own items are blank templates: where a restaurant also has
  // ready-made items (Panda, Sweetgreen, MOD), those are the picks.
  const ready = shown.filter((item) => !item.orderingPlan);
  const rows = ready.length ? ready : shown;
  const n = getDefaultMenuItemNutrition;
  const best = (items: MenuItem[], value: (item: MenuItem) => number | undefined, lowest = false) => {
    const measured = items.flatMap((item) => { const v = value(item); return v === undefined || !Number.isFinite(v) ? [] : [{ item, v }]; });
    return measured.sort((a, b) => (lowest ? a.v - b.v : b.v - a.v) || a.item.name.localeCompare(b.item.name))[0];
  };
  const meals = rows.filter((item) => (n(item).protein ?? 0) >= MEAL_PROTEIN);
  // Main entrées only: no drinks, sides, dips, desserts or kids meals.
  const entrees = rows.filter((item) => isMainCategory(getPrimaryMenuCategory(item)) && !KIDS_ITEM.test(item.name ?? ""));
  const picks: FeaturedPick[] = [];
  const unpicked = (items: MenuItem[]) => items.filter((item) => !picks.some((pick) => pick.item.id === item.id));
  // Every restaurant gets the same four slots, in this order: Best Protein
  // Score, Most protein, Lowest calorie entrée, Most fiber. When the top item
  // for a slot is already featured (common on small menus), the slot takes the
  // next one and says so honestly ("High protein" instead of "Most protein").
  const slot = (reason: PickReason, top: string, next: string, items: MenuItem[], value: (item: MenuItem) => number | undefined, lowest = false) => {
    const leader = best(items, value, lowest);
    if (!leader || (!lowest && leader.v <= 0)) return;
    const taken = picks.some((pick) => pick.item.id === leader.item.id);
    const found = taken ? best(unpicked(items), value, lowest) : leader;
    if (!found || (!lowest && found.v <= 0)) return;
    picks.push({ item: found.item, reason, label: taken ? next : top });
  };
  slot("score", "Best Protein Score", "High Protein Score", meals, getProteinScore);
  slot("protein", "Most protein", "High protein", rows, (item) => n(item).protein);
  slot("calories", "Lowest calorie entrée", "Light entrée", entrees, (item) => n(item).calories, true);
  slot("fiber", "Most fiber", "High fiber", rows, (item) => n(item).fiber);
  // A slot with nothing true to say (no fiber data, no entrées) falls back to these.
  const extras: { reason: PickReason; label: string; find: () => { item: MenuItem; v: number } | undefined }[] = [
    { reason: "breakfast", label: "Leanest breakfast", find: () => best(meals.filter((item) => getPrimaryMenuCategory(item) === "breakfast"), getProteinScore) },
    { reason: "carbs", label: "Lowest carb meal", find: () => best(meals, (item) => n(item).carbs, true) },
  ];
  for (const { reason, label, find } of extras) {
    if (picks.length >= PICK_LIMIT) break;
    const found = find();
    if (!found || picks.some((pick) => pick.item.id === found.item.id)) continue;
    picks.push({ item: found.item, reason, label });
  }
  const families = new Map(menu.items.map((item) => [item.id ?? item.name, item]));
  return picks.map((pick) => ({ ...pick, size: rowSizeLabel(pick.item, families.get(pick.item.id ?? pick.item.name)) }));
}

// Explore the menu: one card per real menu category, in menu order.
export type ExploreCategory = { id: string; label: string; count: number; photo?: MenuItem };
// Restaurants without a declared section order fall back to a natural browse
// flow: bowls, pitas/wraps, other mains, sides, drinks, desserts.
const EXPLORE_FALLBACK: RegExp[] = [/bowl/i, /pita|wrap|sandwich|burrito|taco/i, /salad|plate|entree|main/i, /kid/i, /side|dip/i, /drink|beverage/i, /dessert|treat|sweet/i];
const exploreRank = (id: string) => { if (id === "other") return 99; const i = EXPLORE_FALLBACK.findIndex((re) => re.test(id)); return i === -1 ? 3.5 : i; };
// The order categories are browsed in: Explore the menu and the Refine
// sheet's category list use the same one.
// Catering, tailgates and party packs always come last, in every restaurant.
export function browseOrder(menu: Pick<RestaurantMenu, "allIds" | "restaurantId">): string[] {
  const order = hasDeclaredMenuOrder(menu.restaurantId)
    ? applyRestaurantMenuSectionOrder(menu.allIds, menu.restaurantId, "menu")
    : [...menu.allIds].sort((a, b) => exploreRank(a) - exploreRank(b));
  return [...order.filter((id) => !isCateringCategory(id)), ...order.filter(isCateringCategory)];
}
// The automatic thumbnail: the item that best stands for its category, not
// just the first one. Plain single items beat meals, kids meals, counts,
// trays and bottles, and an item named after its category ("Chicken
// Sandwich" for Sandwiches, but not a grouping like "Breakfast Proteins")
// beats one that is not. Ties keep menu order.
const NOT_TYPICAL = /\bmeal\b|\bkid|family|\bw\/|\bct\b|\bcount\b|\d+\s?oz\b|\bbottle|\btray\b|\bcombo\b|\bbox\b|\bgallon|\bjug\b/i;
function typicalItem(categoryId: string, rows: MenuItem[]): MenuItem | undefined {
  const pictured = rows.filter((item) => item.image && item.image !== "/logo.svg");
  const stem = categoryId.replace(/(es|s)$/i, "").split(/[^a-z]+/i).find((word) => word.length > 2)?.toLowerCase();
  const score = (item: MenuItem) => (NOT_TYPICAL.test(item.name) ? 0 : 2) + (stem && item.name.toLowerCase().indexOf(stem) > 0 ? 1 : 0);
  return pictured.reduce<MenuItem | undefined>((best, item) => (!best || score(item) > score(best) ? item : best), undefined);
}
export function exploreCategories(menu: RestaurantMenu): ExploreCategory[] {
  const ids = browseOrder(menu);
  return ids.flatMap((id) => {
    const rows = menu.items.filter((item) => getPrimaryMenuCategory(item) === id);
    if (!rows.length) return [];
    const artwork = findRestaurantImage(menu.restaurantId, "category", id);
    const photo = artwork
      ? { ...(rows.find(item => item.image === artwork.path) ?? rows[0]), image: artwork.path }
      : typicalItem(id, rows);
    return [{ id, label: getCategoryLabel(id, "menu", menu.restaurantId), count: rows.length, photo }];
  });
}
