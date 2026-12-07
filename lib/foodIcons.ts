// Shared food icons (public/icons/food, drawn by scripts/food-icons). One icon set serves
// every restaurant: an ingredient's name picks an icon key, and the key picks the file.
//
// Keys go general to specific ("chicken" -> "chicken.crispy" -> "chicken.crispy.spicy").
//  1. NAME_OVERRIDES: exact names that the rules would get wrong.
//  2. RULES: ordered keyword rules, first match wins (put specific names first).
//  3. Prep words in the name (spicy, grilled, diced...) extend the key when that variant
//     is drawn, so "Spicy Chicken Nugget" finds "chicken.nugget.spicy" with no new rule.
//  4. A key with no drawing falls back one level at a time, then to the dot.
// Data may also carry an exact key (ingredientIcon(name, iconKey)).

import { FOOD_ICON_KEYS } from "./foodIconKeys.generated";

const BASE = "/icons/food/";
export const FOOD_ICON_FALLBACK = `${BASE}dot.svg`;
const DRAWN = new Set(FOOD_ICON_KEYS);

type Rule = [key: string, pattern: RegExp];

// Normalized name -> key. For names whose words point at the wrong food.
const NAME_OVERRIDES: Record<string, string> = {
  "fish filet patty": "fish.fillet",
  "filet-o-fish patty": "fish.fillet",
  "harissa honey chicken": "chicken.glazed",
  "chicken al pastor": "chicken.al-pastor",
  "sweet onion": "onion.diced",
  "wrapped in lettuce": "lettuce.wrap",
  "mac sauce": "sauce.big-mac",
  "supreme": "sauce.sour-cream.supreme",
  "black beans and corn": "beans.corn",
  "egg patty": "egg.folded",
};

const RULES: Rule[] = [
  // Things whose name also contains a food word ("Creamy Jalapeño Sauce", "Honey Butter Spread").
  // Whole sandwiches named for what they are ("Little Bacon Cheeseburger", "Bacon Cheese Dog", "Egg & Bacon").
  ["burger", /^(little )?(bacon )?(hamburger|cheeseburger|burger)$/],
  ["hot-dog", /hot dog|^(bacon )?(cheese )?dog$/],
  ["breakfast-sandwich", /^(bacon )?egg (&|and) (cheese|bacon)$|^egg sandwich$/],
  ["shake.vanilla", /milkshake|shake base/],
  ["nuts", /peanut butter|reese/],
  ["muffin.english", /english muffin/],
  ["bun.sesame", /sesame/],
  ["bun.brioche", /brioche/],
  ["bun.potato", /potato (bun|roll)/],
  ["bun", /\bbun\b|\brolls?\b/],
  ["texas-toast", /texas toast/],
  ["bacon.crumbles", /bacon (crumbles|bits|pieces)/],
  ["bacon", /bacon|\bblt\b/],
  ["croutons", /crouton/],
  ["butter", /\bbutter(y)? spread\b|\bbutter\b/],
  ["sweetener", /sweetener|splenda|stevia/],
  ["sugar-packet", /\bsugar packet|^sugar$|cane sugar|pure sugar|raw sugar/],
  ["salt-pepper", /^salt$|sea salt|salt (&|and) (black )?pepper|salt packet|pepper packet|^pepper$|black pepper/],
  ["crackers", /saltine|cracker/],
  ["creamer", /creamer|half (and|&) half/],
  ["milk.chocolate", /chocolate milk/],
  ["milk.white", /\bmilk\b/],
  ["water", /\bwater\b/],
  // Teas (a tea/lemonade half-and-half is still a tea) and fountain sodas, before juice.
  ["iced-tea", /\btea\b/],
  ["soda.root-beer", /root beer/],
  ["soda.orange", /fanta orange|orange soda|sunkist|hi-c orange/],
  ["soda.lemon-lime", /sprite|\b7 ?up\b|lemon-lime|starry|sierra mist/],
  ["soda.lemonade", /hi-c pink lemonade/],
  ["soda.fruit-punch", /\bhi-c\b/],
  ["soda.cola", /coca-cola|\bcoke\b|\bcola\b|pepsi|dr pepper/],
  ["juice", /juice|fruit punch|lemonade/],
  // Syrups and drizzles (coffee, shakes, desserts).
  ["syrup.caramel", /caramel (syrup|sauce|drizzle)|caramel$/],
  ["syrup.chocolate", /chocolate (syrup|sauce|drizzle)|hershey|fudge|brownie batter sauce|mocha|^chocolate$/],
  ["coffee", /^coffee$/],
  ["syrup.vanilla", /vanilla (syrup|sauce)|vanilla creamer/],
  ["syrup.peppermint", /peppermint/],
  ["syrup.strawberry", /strawberry (puree|syrup|sauce|jam|jelly)/],
  ["syrup.grape", /grape (jam|jelly)/],
  ["syrup.generic", /^honey$|honey packet|\bjam\b|jelly/],
  ["syrup.generic", /\bsyrup\b|\bpuree\b|drizzle/],
  // Sauces, dressings and dips: a name card and a dish. The card says what the sauce is,
  // so each sauce gets the key whose label is true for it.
  ["sauce.canes", /cane'?s sauce/],
  ["sauce.chick-fil-a", /chick-fil-a sauce/],
  ["sauce.big-mac", /big mac sauce/],
  ["sauce.polynesian", /polynesian/],
  ["sauce.signature", /signature (dipping )?sauce/],
  ["sauce.honey-mustard", /honey mustard/],
  ["sauce.sweet-sour", /sweet (&|and|n) sour/],
  ["sauce.sweet-chili", /sweet chili/],
  ["sauce.sriracha", /sriracha/],
  ["sauce.buffalo", /buffalo/],
  ["sauce.bbq.honey", /honey (roasted )?(bbq|barbe(c|q)ue)/],
  ["sauce.bbq", /\bbbq\b|barbe(c|q)ue|bar-b-q/],
  ["sauce.ketchup", /ketchup|catsup/],
  ["sauce.mustard", /mustard/],
  ["sauce.ranch.avocado", /avocado (lime )?ranch/],
  ["sauce.ranch.spicy", /spicy ranch/],
  ["sauce.ranch", /ranch/],
  ["sauce.tartar", /tartar/],
  ["sauce.a1", /\ba\.?1\b/],
  ["sauce.pizza", /pizza sauce/],
  ["sauce.red", /^red sauce$/],
  ["sauce.picante", /picante/],
  ["sauce.marinara", /marinara/],
  ["sauce.harissa.vinaigrette", /harissa vinaigrette/],
  ["sauce.harissa", /harissa(?! honey chicken)/],
  ["sauce.avocado-verde", /avocado verde/],
  ["sauce.skhug", /skhug/],
  ["sauce.cilantro-lime", /cilantro lime/],
  ["sauce.tomatillo-green", /tomatillo-green|green chili salsa/],
  ["sauce.tomatillo-red", /tomatillo-red|red chili salsa/],
  ["sauce.green", /green sauce|chimichurri|salsa verde|pesto/],
  ["sauce.cheese.queso-blanco", /queso blanco/],
  ["sauce.cheese.swiss", /swiss cheese sauce/],
  ["sauce.cheese", /cheese sauce|queso|nacho cheese/],
  ["sauce.sour-cream", /sour cream/],
  ["sauce.yogurt-dill", /yogurt dill/],
  ["sauce.tzatziki", /tzatziki|yogurt sauce/],
  ["sauce.tahini", /tahini/],
  ["hummus", /hummus|eggplant dip|baba|\bdip\b(?! cup)|\bspread\b/],
  ["sauce.vinaigrette.balsamic", /balsamic/],
  ["sauce.vinaigrette.greek", /greek vinaigrette/],
  ["sauce.vinaigrette.italian", /italian dressing/],
  ["sauce.vinaigrette.pomegranate", /pomegranate/],
  ["sauce.vinaigrette.apple-cider", /apple cider/],
  ["sauce.vinaigrette", /vinaigrette|vinegar/],
  ["sauce.hot", /hot sauce|hot dipping sauce|cholula|tabasco|diablo|fire sauce/],
  ["sauce.creamy-jalapeno", /creamy jalape/],
  ["sauce.creamy-spicy", /creamy spicy/],
  ["sauce.royal", /royal sauce/],
  ["sauce.zesty", /^zesty (dipping )?sauce$/],
  ["sauce.spicy-glaze", /spicy glaze/],
  ["sauce.spicy-pepper", /spicy pepper sauce/],
  ["sauce.spicy-mayo", /spicy (mayo|sauce)|chipotle (sauce|mayo)|lava/],
  ["sauce.mayo", /\bmayo|mayonnaise|aioli/],
  ["sauce.caesar", /caesar/],
  ["sauce.goddess", /goddess/],
  ["sauce.garlic", /garlic dressing/],
  ["sauce.creamy-salsa", /creamy salsa/],
  ["sauce.gravy", /gravy/],
  ["sauce.creamy-dressing", /creamy|dressing/],
  ["pico-de-gallo", /tomato salsa|pico/],
  ["corn", /corn salsa/],
  ["whipped-cream", /whipped/],
  ["sauce.salsa", /^salsa$|salsa packet|enchilada sauce/],
  ["sauce.generic", /\bsauce\b|\bsalsa\b/],
  // Produce. Onion cuts: the cut picks the drawing ("slivered", "diced", "grilled").
  ["onion.red", /\bred onion/],
  ["onion.pickled", /pickled onion/],
  ["onion.ring", /onion ring/],
  ["onion.crispy", /crispy onion|fried onion|onion straw/],
  ["onion.green", /green onion|scallion/],
  ["onion", /\bonions?\b/],
  ["pickles.relish", /relish/],
  ["pickles", /pickle/],
  ["pepper.banana", /banana pepper|pepperoncini/],
  ["pepper.jalapeno.sliced", /jalape/],
  ["pepper.jalapeno", /chile pepper|chili pepper/],
  ["pepper.bell.crispy", /crispy bell pepper/],
  ["guacamole", /guac/],
  ["avocado", /avocado/],
  ["cucumber", /cucumber/],
  ["tomato.grape", /grape tomato|cherry tomato/],
  ["tomato", /tomato/],
  ["cabbage.slaw", /slaw/],
  ["cabbage", /cabbage/],
  ["spinach", /spinach|kale|power greens|super greens/],
  ["lettuce.romaine", /romaine/],
  ["lettuce.arugula", /arugula/],
  ["lettuce", /lettuce|salad blend|greens|spring mix|iceberg/],
  ["taco", /crispy corn tortilla|taco shell|hard shell/],
  ["corn.roasted", /roasted corn|fire-roasted corn/],
  ["corn", /\bcorn\b/],
  ["olives", /olive/],
  ["broccoli", /broccoli/],
  ["eggplant", /eggplant/],
  ["fruit.strawberry", /strawberr/],
  ["fruit.blueberry", /blueberr/],
  ["berries", /berr(y|ies)|cherr(y|ies)|\bfruit\b/],
  ["mushroom", /mushroom/],
  ["banana", /banana/],
  ["pepper.green", /green peppers?$/],
  ["roasted-veggies", /bell pepper|vegetable|veggie|pepper(s)? (and|&) onion|fajita veg/],
  ["herbs", /chive|cilantro|parsley|herb/],
  ["apple", /\bapples?\b/],
  ["hash-brown", /hash ?brown/],
  ["fries", /\bfries\b|french fry/],
  ["potato", /potato/],
  // Proteins. Prep words (grilled, crispy, spicy) are added after the match.
  ["patty.plant", /impossible|beyond|plant[- ]based|veggie patty/],
  ["sausage", /sausage/],
  ["fish.fillet", /\bfish\b|filet-o-fish/],
  ["chicken.nugget", /nugget/],
  ["chicken.tender", /tender|strips?\b(?=.*chicken)|chicken strip|chick-n-strip|\bfingers?\b/],
  ["chicken-sandwich", /chicken sandwich/],
  ["chicken.grilled", /grilled (breakfast )?fill?et/],
  ["chicken.crispy", /\bfill?et\b|crispy chicken|fried chicken|chicken patty|breakfast chicken|mcchicken/],
  ["patty.quarter", /quarter pound|1\/4 lb/],
  ["patty", /\bpatt(y|ies)\b|\bburger\b|whopper|1\/10 lb beef/],
  ["chicken.grilled", /grilled chicken/],
  ["chicken.chopped", /^chicken$|slow[- ]roasted chicken|chopped chicken|diced chicken/],
  ["chicken.shredded", /shredded chicken|pulled chicken/],
  ["chicken.grilled", /chicken/],
  ["beef.steak", /steak|carne asada/],
  ["beef.barbacoa", /barbacoa/],
  ["beef.ground", /seasoned beef|ground beef|\bbeef\b/],
  ["meatballs", /meatball/],
  ["pork.carnitas", /carnitas|pulled pork/],
  ["lamb", /lamb|gyro|shawarma|al pastor|\bpork\b/],
  ["sofritas", /sofritas|tofu/],
  ["salmon", /salmon|tuna/],
  ["falafel", /falafel/],
  ["ham", /\bham\b/],
  ["chili", /\bchili\b(?! lime)/],
  ["lentils", /lentil/],
  ["beans", /\bbeans?\b(?! powder)/],
  ["egg.white", /egg whites?/],
  ["egg.sliced", /sliced egg|hard[- ]boiled/],
  ["egg.folded", /folded egg|egg patty|scrambled/],
  ["egg", /\beggs?\b/],
  // Dairy.
  ["cheese.swiss", /swiss/],
  ["cheese.pepper-jack", /pepper jack/],
  ["cheese.colby-jack", /colby/],
  ["cheese.blue", /blue cheese/],
  ["cheese.feta", /feta/],
  ["cheese.parmesan", /parmesan|asiago|parm crisp/],
  ["cheese.crumbled", /crumble(d|s)? (cheese|feta)|cotija|goat cheese/],
  ["cheese.shredded", /shredded|three[- ]cheese|cheese blend|mozzarella|monterey|cheddar/],
  ["cheese", /cheese/],
  // Breads and grains.
  ["biscuit", /biscuit/],
  ["croissant", /croissant/],
  ["french-toast", /french toast/],
  ["pita", /\bpita\b|flatbread|naan/],
  ["tortilla-strips", /tortilla strip|fiesta strip|chip|fritos|doritos/],
  ["tortilla", /tortilla|taco shell|wrap\b/],
  ["rice.saffron", /saffron|basmati|yellow rice/],
  ["rice.brown", /brown rice/],
  ["rice", /\brice\b/],
  // Sweets and crunch.
  ["cookie-crumbles", /oreo|cookies? (and|&|n) cream|cookie crumb/],
  ["cookie-dough", /cookie dough/],
  ["sugar-cookie", /sugar cookie/],
  ["cookie", /cookie/],
  ["brownie", /brownie/],
  ["toffee", /toffee|heath|butterfinger/],
  ["seeds.pepitas", /pepita|pumpkin seed/],
  ["granola", /granola/],
  ["nuts", /\bnuts?\b|pecan|walnut|almond|peanut|cashew/],
  ["sugar-packet", /\bsugar\b/],
];

// Prep words that pick a drawn variant of the matched food.
const PREP: [word: string, pattern: RegExp][] = [
  ["spicy", /spicy|hot\b|fiery|flamin/],
  ["grilled", /grilled/],
  ["crispy", /crispy|fried|breaded/],
  ["diced", /diced|chopped/],
  ["slivered", /slivered|sliced onion/],
  ["shredded", /shredded/],
  ["pickled", /pickled/],
  ["sliced", /sliced|slices/],
];

// Labels the McDonald's data uses for "this whole item" rows, not ingredients.
const NOT_INGREDIENT = /^(extra|remove) (for|from) /;
const MODIFIER = /^(add|extra|no|light|easy|remove|sub|substitute)( x?\d+)?( slc| half strips?)? /;

export function normalizeFoodName(name: string): string {
  return name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[®™©]/g, "")
    .replace(/\((add-on|on the side)\)/g, "").replace(/[^a-z0-9&'+./-]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/[.]+$/, "");
}

/** The most specific icon key for an ingredient name, drawn or not. */
export function foodIconKey(name: string): string | undefined {
  let n = normalizeFoodName(name);
  if (!n || NOT_INGREDIENT.test(n)) return undefined;
  if (NAME_OVERRIDES[n]) return NAME_OVERRIDES[n];
  const stripped = n.replace(MODIFIER, "");
  if (NAME_OVERRIDES[stripped]) return NAME_OVERRIDES[stripped];
  n = stripped;
  let key = RULES.find(([, pattern]) => pattern.test(n))?.[0];
  if (!key) return undefined;
  for (let grew = true; grew;) {
    grew = false;
    for (const [word, pattern] of PREP) {
      if (key.split(".").includes(word) || !pattern.test(n) || !DRAWN.has(`${key}.${word}`)) continue;
      key = `${key}.${word}`;
      grew = true;
      break;
    }
  }
  return key;
}

/** The drawn key a key resolves to: itself, else its nearest drawn parent. */
export function drawnIconKey(key: string): string | undefined {
  for (let k: string | undefined = key; k; k = k.includes(".") ? k.slice(0, k.lastIndexOf(".")) : undefined) {
    if (DRAWN.has(k)) return k;
  }
  return undefined;
}

export const foodIconPath = (key: string) => `${BASE}${key.replace(/\./g, "-")}.svg`;

export function matchFoodIcon(name: string, iconKey?: string): string | undefined {
  const key = iconKey ?? foodIconKey(name);
  const drawn = key && drawnIconKey(key);
  return drawn ? foodIconPath(drawn) : undefined;
}

// Ingredient rows: shared icon when the name matches, else a colored dot. Restaurant
// ingredient photos are replaced on purpose so every row uses the same icon style.
export function ingredientIcon(name: string, iconKey?: string): string {
  return matchFoodIcon(name, iconKey) ?? FOOD_ICON_FALLBACK;
}
