// What a menu section is for, read from its name so every restaurant gets
// the same answer without a hand-written list. Restaurants with a configured
// main menu (data/restaurantControlPresets.ts) keep their own list.

// Sides, drinks, sweets and sauces: things you add to a meal.
const SIDE_WORDS = /side|fries|dip|sauce|dressing|condiment|spread|extra|add-on|snack|appetizer|bread|bases|drink|beverage|coffee|espresso|tea\b|chai|lemonade|smoothie|refresher|soda|shake|frosty|frozen|dessert|sweet|treat|bakery|cookie|ice cream|soft serve|flavors/i;
// Meals and group orders built from other items, and kids menus.
const GROUP_WORDS = /kid|cub meal|happy meal|bundle|combo|meal|charbox|catering|famil|feast|crowd|tailgate|party|group|pack|deal|grab & go|pick two|mix & match/i;

export const isSideCategory = (id: string) => id === "other" || SIDE_WORDS.test(id);
export const isGroupCategory = (id: string) => GROUP_WORDS.test(id);
// Main menu: the restaurant's own entrées, without add-ons, meals or kids menus.
export const isMainCategory = (id: string) => !isSideCategory(id) && !isGroupCategory(id);
export const isDrinkCategory = (id: string) => /drink|beverage|coffee|espresso|tea\b|chai|lemonade|smoothie|refresher|soda|shake|frosty|frozen/i.test(id) && !/dessert|sweet|treat/i.test(id) || /^drinks? &|& drinks?$/i.test(id);
// The main-menu sections of a restaurant's own section list, in its order.
export const mainSections = (labels: readonly string[]) => labels.filter((label) => isMainCategory(label.toLowerCase()));
