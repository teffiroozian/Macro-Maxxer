// Parts of an item are listed the way the item is stacked, read from the top:
// bun, then cheese, then protein, then toppings, then sauce. The Ingredients grid,
// the Included tab and the order of the Customize tabs all follow it.
const LAYERS: RegExp[] = [
  /\b(buns?|bread|breads|muffins?|biscuits?|bagels?|tortillas?|wraps?|flatbreads?|croissants?|toast|rolls?|brioche|bases?)\b/i,
  /\b(cheeses?|cheddar|american|pepper jack|colby|swiss|provolone|mozzarella|parmesan|feta)\b/i,
  /\b(proteins?|chicken|filets?|nuggets?|strips?|tenders?|eggs?|egg whites|bacon|sausage|beef|patty|patties|steak|turkey|ham|pork|fish|shrimp|tofu|carnitas|barbacoa|chorizo)\b/i,
  /\b(toppings?|veggies?|vegetables?|lettuce|tomato(es)?|pickles?|onions?|peppers?|jalape(n|ñ)os?|avocado|guacamole|greens|slaw|corn|beans|salsa|kale|cabbage|cucumbers?|hash browns?)\b/i,
];
const SAUCE = /\b(sauces?|dressings?|mayo|mayonnaise|ketchup|mustard|aioli|spread|butter|syrup|jam|jelly|honey|vinaigrette|dips?|condiments?|queso|ranch)\b/i;

// 0 bun · 1 cheese · 2 protein · 3 toppings · 4 sauce. Sauce wins first so "Cheese Sauce"
// and "Honey Mustard" don't read as cheese or toppings. Undefined when nothing matches.
export function layerOf(name: string): number | undefined {
  if (SAUCE.test(name)) return 4;
  const index = LAYERS.findIndex((pattern) => pattern.test(name));
  return index < 0 ? undefined : index;
}

const TOPPINGS = 3;

// Stable sort by layer; anything unrecognized sits with the toppings.
export function byLayer<T>(items: T[], name: (item: T) => string, fallback?: (item: T) => string): T[] {
  const rank = (item: T) => layerOf(name(item)) ?? (fallback ? layerOf(fallback(item)) : undefined) ?? TOPPINGS;
  return items.map((item, index) => ({ item, index, rank: rank(item) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.item);
}
