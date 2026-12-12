import type { MenuItem, RestaurantMenu } from "@/types/menu";

// Some restaurants list "With Cheese" or "With Bacon" as their own versions of
// an item. When a version is exactly the default recipe plus add-ons the
// default already offers, it is dropped: the item opens on the restaurant's
// default and people add cheese or bacon themselves. Versions used by a meal,
// bundle or combo elsewhere on the menu are kept.
export function dropAddOnVersions(menu: RestaurantMenu): RestaurantMenu {
  const names = new Map((menu.ingredients ?? []).map((ingredient) => [ingredient.id, ingredient.name.trim().toLowerCase()]));
  const allText = JSON.stringify(menu.items);
  const count = (text: string, needle: string) => text.split(needle).length - 1;
  let changed = false;
  const items = menu.items.map((item) => {
    const drop = addOnVersionIds(item, names).filter((id) => {
      const needle = JSON.stringify(id);
      return count(allText, needle) === count(JSON.stringify(item), needle);
    });
    if (!drop.length) return item;
    changed = true;
    const without = <T,>(record?: Record<string, T>) => record && Object.fromEntries(Object.entries(record).filter(([key]) => !drop.includes(key)));
    return {
      ...item,
      variants: item.variants?.filter((variant) => !drop.includes(variant.id)),
      ingredientsByVariantId: without(item.ingredientsByVariantId),
      customizationByVariantId: without(item.customizationByVariantId),
      comboConfigByVariantId: without(item.comboConfigByVariantId),
      proteinExtraByVariantId: without(item.proteinExtraByVariantId),
    } as MenuItem;
  });
  return changed ? { ...menu, items } : menu;
}

function addOnVersionIds(item: MenuItem, names: Map<string, string>): string[] {
  const variants = item.variants ?? [];
  const baseId = item.defaultVariantId ?? variants[0]?.id;
  const byVariant = item.ingredientsByVariantId;
  if (variants.length < 2 || !baseId || !byVariant?.[baseId]) return [];
  const nameSet = (ids: string[] = []) => new Set(ids.map((id) => names.get(id)).filter((name): name is string => Boolean(name)));
  const base = nameSet(byVariant[baseId]);
  const offered = nameSet((item.customizationByVariantId?.[baseId] ?? item.customization)?.ingredientCategories?.flatMap((category) => category.ingredients ?? []));
  if (!base.size) return [];
  return variants.flatMap((variant) => {
    if (variant.id === baseId || !byVariant[variant.id]) return [];
    const own = nameSet(byVariant[variant.id]);
    const extras = [...own].filter((name) => !base.has(name));
    const keepsBase = [...base].every((name) => own.has(name));
    return keepsBase && extras.length > 0 && extras.every((name) => offered.has(name)) ? [variant.id] : [];
  });
}
