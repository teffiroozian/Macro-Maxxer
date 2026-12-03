export type MenuMembership = { name?: string; category?: string; categories?: string[]; tags?: string[] };
// Universal rule: take-home bottles of sauces, dressings and condiments
// ("8oz Polynesian Sauce", "16 oz bottle") are not something you add to a
// meal, so they leave the dipping-sauce style sections for "Other", which
// every restaurant lists last.
const CONDIMENT_SECTION = /sauce|dressing|condiment|dip/;
const BULK_SIZE = /\b\d+(\.\d+)?\s?(oz|fl oz|ounce)\b|\bbottle(d)?\b/i;
export function sectionFor(category: string, name?: string): string {
  const normalized = category.trim().toLowerCase();
  return name && CONDIMENT_SECTION.test(normalized) && BULK_SIZE.test(name) ? "other" : normalized;
}
export function getPrimaryMenuCategory(item: MenuMembership): string {
  return sectionFor(item.category ?? item.categories?.[0] ?? "Other", item.name);
}
// Category/tag selections are a union of memberships, not an intersection.
export function matchesMenuMembership(item: MenuMembership, categories?: string[], tags?: string[], exclusions?: string[]): boolean {
  if (exclusions?.some((category) => category.trim().toLowerCase() === getPrimaryMenuCategory(item))) return false;
  if (categories === undefined && tags === undefined) return true;
  return Boolean(categories?.some((category) => category.trim().toLowerCase() === getPrimaryMenuCategory(item)) || tags?.some((tag) => item.tags?.some((value) => value.trim().toLowerCase() === tag.trim().toLowerCase())));
}
