import {
  INGREDIENT_SECTION_ORDER,
  MENU_SECTION_ORDER,
} from "@/data/menuCategoryConfig";
import type { MenuItem } from "@/types/menu";
import { sectionFor } from "@/lib/menuSections/memberships";
import {
  getDefaultMenuItemNutrition,
  getProteinPer100Calories,
} from "@/lib/nutrition";
import { isDefaultOrderSort, type SortOption } from "@/lib/menuSections/sortOptions";
import { MCDONALDS_MENU_SECTION_ORDER } from "@/lib/restaurantBuilders/mcdonalds/generatedRuntimeAdapter";
import { getImportedRestaurant } from "@/lib/restaurantImports/catalog";

export type CategoryMode = "menu" | "ingredients";

export function normalizeCategory(category: string) {
  return category.trim().toLowerCase();
}

export function getItemCategories(item: MenuItem) {
  const categories = item.category ? [item.category] : item.categories?.length ? item.categories : ["Other"];
  return categories.map((category) => sectionFor(category, item.name));
}

// How many items belong to each category — used for the small count badge
// on the category sidebar. Mirrors the grouping MenuSections actually
// renders (item categories *and* variant-level category overrides, e.g. a
// "Kids" section populated only via a kids-size variant on an otherwise
// uncategorized-for-Kids item), so the count matches what a user sees when
// they open that category rather than just the item's own `categories`.
export function countItemsByCategory(items: MenuItem[]) {
  const counts: Record<string, number> = {};

  items.forEach((item) => {
    const itemCategories = new Set(getItemCategories(item));
    const categoryKeys = new Set(itemCategories);
    item.variants?.forEach((variant) => {
      variant.categories?.forEach((category) => {
        categoryKeys.add(normalizeCategory(category));
      });
    });

    categoryKeys.forEach((key) => {
      if (!item.variants || item.variants.length === 0) {
        if (itemCategories.has(key)) {
          counts[key] = (counts[key] ?? 0) + 1;
        }
        return;
      }

      const visibleVariants = getVisibleVariants(item, key);
      if (visibleVariants && visibleVariants.length > 0) {
        counts[key] = (counts[key] ?? 0) + 1;
      }
    });
  });

  return counts;
}

export function getVisibleVariants(item: MenuItem, section: string) {
  if (!item.variants || item.variants.length === 0) {
    return item.variants;
  }

  const itemCategories = new Set(getItemCategories(item));

  return item.variants.filter((variant) => {
    if (variant.categories && variant.categories.length > 0) {
      return variant.categories.some(
        (category) => normalizeCategory(category) === section
      );
    }

    return itemCategories.has(section);
  });
}

export function categorySectionId(category: string) {
  return `menu-section-${normalizeCategory(category).replace(/[^a-z0-9]+/g, "-")}`;
}

function buildSectionPriorityLookup(sectionOrder: readonly string[]) {
  return new Map(
    sectionOrder.map((section, index) => [normalizeCategory(section), index] as const)
  );
}

const menuSectionPriorityLookup = buildSectionPriorityLookup(MENU_SECTION_ORDER);
const ingredientSectionPriorityLookup = buildSectionPriorityLookup(
  INGREDIENT_SECTION_ORDER
);

function categoryPriority(category: string, mode: CategoryMode) {
  const lookup =
    mode === "ingredients"
      ? ingredientSectionPriorityLookup
      : menuSectionPriorityLookup;
  return lookup.get(category) ?? Number.POSITIVE_INFINITY;
}

function titleCase(text: string) {
  return text
    .split(/([\s&-]+)/)
    .map((part) => {
      if (/^[\s&-]+$/.test(part)) return part;
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join("");
}

function getSortNutrition(item: MenuItem) {
  return item.rankingNutrition ?? getDefaultMenuItemNutrition(item);
}

function compareNumericWithMissingLast(
  left: number | undefined,
  right: number | undefined,
  direction: "asc" | "desc"
) {
  const leftMissing = left === undefined || Number.isNaN(left);
  const rightMissing = right === undefined || Number.isNaN(right);

  if (leftMissing && rightMissing) return 0;
  if (leftMissing) return 1;
  if (rightMissing) return -1;

  return direction === "asc" ? left - right : right - left;
}

export function sortItems(
  items: MenuItem[],
  sort: SortOption,
  categoryMode: CategoryMode = "menu"
) {
  const sorted = [...items];

  if (isDefaultOrderSort(sort)) {
    const groupedByCategory = sorted.reduce<Record<string, MenuItem[]>>((acc, item) => {
      const primaryCategory = getItemCategories(item)[0] ?? "";
      if (!acc[primaryCategory]) {
        acc[primaryCategory] = [];
      }
      acc[primaryCategory].push(item);
      return acc;
    }, {});

    Object.values(groupedByCategory).forEach((group) => {
      group.sort((a, b) => {
        const orderDiff = compareNumericWithMissingLast(
          a.defaultOrder,
          b.defaultOrder,
          "asc"
        );
        if (orderDiff !== 0) return orderDiff;
        return a.name.localeCompare(b.name);
      });
    });

    const orderedCategories = getOrderedMenuSections(sorted, categoryMode);
    const orderedUncategorizedItems = groupedByCategory[""] ?? [];

    return [
      ...orderedCategories.flatMap((category) => groupedByCategory[category] ?? []),
      ...orderedUncategorizedItems,
    ];
  } else {
    const direction = sort.startsWith("lowest-") ? "asc" : "desc";
    const metric = sort.replace(/^(highest|lowest)-/, "");
    sorted.sort((a, b) => {
      const left = getSortNutrition(a);
      const right = getSortNutrition(b);
      const value = (nutrition: typeof left) => {
        if (metric === "protein-score") return getProteinPer100Calories(nutrition.protein, nutrition.calories);
        if (metric === "fat") return nutrition.totalFat;
        return nutrition[metric as "protein" | "calories" | "carbs" | "fiber"];
      };
      return compareNumericWithMissingLast(value(left), value(right), direction);
    });
  }

  return sorted;
}

export function getOrderedMenuSections(
  items: MenuItem[],
  mode: CategoryMode = "menu"
) {
  const sectionSet = new Set<string>();

  items.forEach((item) => {
    getItemCategories(item).forEach((category) => sectionSet.add(category));
    item.variants?.forEach((variant) => {
      variant.categories?.forEach((category) => {
        sectionSet.add(normalizeCategory(category));
      });
    });
  });

  return [...sectionSet].sort((a, b) => {
    const priorityDiff = categoryPriority(a, mode) - categoryPriority(b, mode);
    if (priorityDiff !== 0) return priorityDiff;
    return a.localeCompare(b);
  });
}

const STARBUCKS_MENU_SECTION_ORDER = [
  "protein drinks",
  "hot coffee",
  "iced coffee",
  "espresso drinks",
  "frappuccino",
  "tea & chai",
  "matcha",
  "refreshers",
  "other drinks",
  "breakfast",
  "bakery & treats",
  "lunch",
  "snacks",
] as const;

// Each restaurant's menu sections, in the order its own website lists them
// (chick-fil-a.com/menu: Breakfast, Entrées, Salads, Sides, Kid's Meals,
// Family Style Meals, Treats, Beverages, Coffee, Dipping Sauces & Dressings).
// Our finer sections sit where their website section sits. "other" is
// always last, for every restaurant.
const CHICKFILA_MENU_SECTION_ORDER = [
  "breakfast",
  "sandwiches",
  "wraps",
  "chicken",
  "salads",
  "sides",
  "kid's meals",
  "shareables",
  "treats",
  "beverages",
  "coffee",
  "sauces",
  "dressings",
  "condiments",
] as const;

const MENU_SECTION_ORDERS: Record<string, readonly string[]> = {
  chickfila: CHICKFILA_MENU_SECTION_ORDER,
  starbucks: STARBUCKS_MENU_SECTION_ORDER,
  mcdonalds: MCDONALDS_MENU_SECTION_ORDER,
};
// An imported restaurant carries its own section order (menu.categoryOrder) from the import config.
const menuSectionOrder = (restaurantId: string): readonly string[] | undefined =>
  MENU_SECTION_ORDERS[restaurantId] ?? getImportedRestaurant(restaurantId)?.menu.categoryOrder?.map(normalizeCategory);
export const hasDeclaredMenuOrder = (restaurantId: string) => Boolean(menuSectionOrder(restaurantId));

// Section names as the restaurant's website writes them, where ours differ.
const RESTAURANT_SECTION_LABELS: Record<string, Record<string, string>> = {
  chickfila: { sauces: "Dipping Sauces", shareables: "Family Style Meals" },
};

const CHICKFILA_INGREDIENT_SECTION_ORDER = [
  "proteins",
  "buns & bread",
  "cheese",
  "toppings",
  "salad & fruit toppings",
  "milk & creamers",
  "syrups & sweeteners",
  "dessert toppings & mix-ins",
] as const;

export function applyRestaurantMenuSectionOrder(
  sections: string[],
  restaurantId: string,
  mode: CategoryMode = "menu",
): string[] {
  if (restaurantId === "chickfila" && mode === "ingredients") {
    const priority = new Map<string, number>(
      CHICKFILA_INGREDIENT_SECTION_ORDER.map((section, index) => [section, index]),
    );
    return [...sections].sort(
      (left, right) =>
        (priority.get(normalizeCategory(left)) ?? Number.POSITIVE_INFINITY) -
          (priority.get(normalizeCategory(right)) ?? Number.POSITIVE_INFINITY) ||
        left.localeCompare(right),
    );
  }
  const restaurantOrder = mode === "menu" ? menuSectionOrder(restaurantId) : undefined;
  if (!restaurantOrder) return sections;
  const priority = new Map<string, number>(restaurantOrder.map((section, index) => [section, index]));
  priority.set("other", Number.MAX_SAFE_INTEGER);
  return [...sections].sort(
    (left, right) =>
      (priority.get(normalizeCategory(left)) ?? Number.POSITIVE_INFINITY) -
        (priority.get(normalizeCategory(right)) ?? Number.POSITIVE_INFINITY) ||
      left.localeCompare(right),
  );
}

export function getCategoryLabel(category: string, mode: CategoryMode = "menu", restaurantId?: string) {
  const normalized = normalizeCategory(category);
  const restaurantLabel = mode === "menu" && restaurantId ? RESTAURANT_SECTION_LABELS[restaurantId]?.[normalized] : undefined;
  if (restaurantLabel) return restaurantLabel;
  const labelOverrides: Record<string, string> = {
    "mccafé": "McCafé",
    "mcnuggets & strips": "McNuggets & Strips",
  };
  return labelOverrides[normalized] ?? titleCase(normalized);
}
