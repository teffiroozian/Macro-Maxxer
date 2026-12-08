// Restaurants name the half portion differently: Taco Bell says "Easy", Wendy's and Subway say "Light".
// Imported ingredient ids start with the restaurant id ("wendys-dave-s-single--3836-mayonnaise").
const HALF_PORTION_LABEL_BY_RESTAURANT: Record<string, string> = { wendys: "Light", subway: "Light" };

export function halfPortionLabel(ingredientId?: string) {
  const restaurantId = Object.keys(HALF_PORTION_LABEL_BY_RESTAURANT).find((id) => ingredientId?.startsWith(`${id}-`));
  return restaurantId ? HALF_PORTION_LABEL_BY_RESTAURANT[restaurantId] : "Easy";
}
