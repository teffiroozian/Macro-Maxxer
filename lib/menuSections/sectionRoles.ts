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

// Sections for a crowd: catering, tailgates, party and group packs. They stay
// browsable (someone may log their share) but sit last in Explore.
const CATERING_WORDS = /catering|tailgate|group pack|party|feast|famil|crowd|platter|crew/i;
export const isCateringCategory = (id: string) => CATERING_WORDS.test(id);

// An item sized for a group, read from its name: party/crew/group packs,
// catering, "Meal for 2", family meals, dozens, per-person shares, or 13+
// pieces by type ("30 Classic Wings", "25-Finger Tailgate", "30 for $30"). These never
// show as featured picks or in the main Full menu, wherever they are filed.
const GROUP_ITEM = /party pack|crew pack|group pack|watch party|catering|tailgate|\bfeast\b|platter|\bfamily\b|per person|\bdozen\b|\b(?:meal|feast|bundle|box|pack|deal|combo)s? for (?:\d+|two|four)\b/i;
const PIECE_COUNT = /(\d+)\s*(?:-\s*)?(?:pc\b|pcs\b|piece|ct\b|count\b|(?:classic |boneless |mix & match |spicy |chicken |crispy )*(?:wings?|tenders?|fingers?|nuggets?|nuggs?|strips?)\b)|^(\d+) for \$/i;
// How many pieces one person orders depends on the piece (Tef, 2026-12-15): small pieces (nuggets,
// bites, boneless) up to 12; bone-in wings up to 10; tenders, strips, fingers and mini sandwiches up
// to 6, so Chick-fil-A's 10 ct Chick-n-Strips and Chick-n-Minis are for sharing, a Cane's 6-finger
// Caniac is not. More than that is a group size.
export const GROUP_PIECES = 13;
const BIG_PIECE = /tenders?|strips?|fingers?|minis?\b|sliders?/i;
const BONE_IN_WING = /wings?\b/i;
export function personalPieceLimit(name: string | undefined): number {
  if (!name) return GROUP_PIECES - 1;
  if (BIG_PIECE.test(name)) return 6;
  if (BONE_IN_WING.test(name) && !/boneless/i.test(name)) return 10;
  return GROUP_PIECES - 1;
}
// A count of an item ("10 ct" of Chick-n-Strips) sized for a group.
export const isGroupPieces = (name: string | undefined, pieces: number) => pieces > personalPieceLimit(name);
export function isGroupSizeItem(name: string | undefined): boolean {
  if (!name) return false;
  if (GROUP_ITEM.test(name)) return true;
  const count = PIECE_COUNT.exec(name);
  const n = count ? Number(count[1] ?? count[2]) : 0;
  return n > 0 && isGroupPieces(name, n);
}
