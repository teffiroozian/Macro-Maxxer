// Shared food icons (public/icons/food, drawn by scripts/food-icons). An ingredient
// gets its icon from keywords in its name, so one icon set serves every restaurant.
// Rules run in order and the first match wins: put specific names before general ones.

import { sauceLidIcon } from "./sauceLid";

const BASE = "/icons/food/";
export const FOOD_ICON_FALLBACK = `${BASE}dot.svg`;

type Rule = [icon: string, pattern: RegExp];

const RULES: Rule[] = [
  // Things whose name also contains a food word ("Creamy Jalapeño Sauce", "Honey Butter Spread").
  // Words that would otherwise hit a broader rule ("Potato Bun", "Applewood Smoked Bacon").
  // Whole sandwiches named for what they are ("Little Bacon Cheeseburger", "Bacon Cheese Dog", "Egg & Bacon").
  ["burger", /^(little )?(bacon )?(hamburger|cheeseburger|burger)$/],
  ["hot-dog", /hot dog|^(bacon )?(cheese )?dog$/],
  ["breakfast-sandwich", /^(bacon )?egg (&|and) (cheese|bacon)$|^egg sandwich$/],
  ["shake-vanilla", /milkshake|shake base/],
  ["nuts", /peanut butter|reese/],
  ["bun", /\bbun\b|\brolls?\b|brioche|english muffin/],
  ["texas-toast", /texas toast/],
  ["bacon", /bacon|\bblt\b/],
  ["croutons", /crouton/],
  ["butter", /\bbutter(y)? spread\b|\bbutter\b/],
  ["sweetener", /sweetener|splenda|stevia/],
  ["sugar-packet", /\bsugar packet|^sugar$|cane sugar|pure sugar|raw sugar/],
  ["salt-pepper", /^salt$|sea salt|salt (&|and) (black )?pepper|salt packet|pepper packet|^pepper$|black pepper/],
  ["crackers", /saltine|cracker/],
  ["creamer", /creamer|half (and|&) half|sweet cream$/],
  ["milk-chocolate", /chocolate milk/],
  ["milk-white", /\bmilk\b|(soy|coconut|almond|oat)milk/],
  ["water", /\bwater\b/],
  // Teas (a tea/lemonade half-and-half is still a tea) and fountain sodas, before juice.
  ["iced-tea", /\btea\b|matcha/],
  ["soda-root-beer", /root beer/],
  ["soda-orange", /fanta orange|orange soda|sunkist|hi-c orange/],
  ["soda-lemon-lime", /sprite|\b7 ?up\b|lemon-lime|starry|sierra mist/],
  ["soda-lemonade", /hi-c pink lemonade/],
  ["soda-fruit-punch", /\bhi-c\b/],
  ["soda-cola", /coca-cola|\bcoke\b|\bcola\b|pepsi|dr pepper/],
  ["juice", /juice|fruit punch|lemonade/],
  // Sub breads named by kind (Subway): before "jalapeno" and "herbs" catch their flavor words.
  ["bun", /^(artisan italian|hearty multigrain|italian herbs (&|and) cheese|jalapeno cheddar)$/],
  // Syrups and drizzles (coffee, shakes, desserts).
  ["syrup-caramel", /caramel (syrup|sauce|drizzle)|caramel$/],
  ["syrup-chocolate", /chocolate (syrup|sauce|drizzle)|hershey|fudge|brownie batter sauce|mocha|^chocolate$/],
  ["coffee", /^coffee$/],
  ["syrup-vanilla", /vanilla (syrup|sauce)|vanilla creamer/],
  ["syrup-peppermint", /peppermint/],
  ["jam-strawberry", /strawberry (jam|jelly|preserves)/],
  ["syrup-strawberry", /strawberry (puree|syrup|sauce)/],
  ["jam-grape", /grape (jam|jelly|preserves)/],
  ["jam-generic", /\bjam\b|jelly|preserves/],
  ["syrup-generic", /^honey$|honey packet|hot honey/],
  ["syrup-generic", /\bsyrup\b|\bpuree\b|drizzle/],
  // Sauces, dressings and dips: one cup, tinted.
  ["sauce-canes", /cane'?s sauce/],
  ["sauce-creamy-dressing", /blue cheese (dipping|dip\b|sauce)/],
  ["sauce-mango-habanero", /mango habanero (sauce|dipping)/],
  ["sauce-garlic-butter", /^garlic (dipping cup|sauce|butter)/],
  ["sauce-icing", /\bicing\b/],
  ["sauce-creamy-dressing", /alfredo sauce|garlic parm(esan)? sauce|slice sauce/],
  ["herbs", /garlic (crust )?seasoning|garlic herb/],
  ["sauce-honey-mustard", /honey mustard/],
  ["sauce-sweet-sour", /sweet (&|and|n) sour|polynesian/],
  ["sauce-sweet-chili", /sweet chili/],
  ["sauce-buffalo", /buffalo/],
  ["sauce-bbq", /\bbbq\b|barbe(c|q)ue|bar-b-q/],
  ["sauce-honey-mustard", /chick-fil-a sauce/],
  ["sauce-ketchup", /ketchup|catsup/],
  ["sauce-mustard", /mustard/],
  ["sauce-ranch", /ranch/],
  ["sauce-tartar", /tartar/],
  ["sauce-marinara", /^salsa$|salsa packet|marinara|pizza sauce|tomato sauce|red sauce|picante|enchilada sauce/],
  ["sauce-harissa", /harissa(?! honey chicken)/],
  ["sauce-green-sauce", /green sauce|skhug|chimichurri|salsa verde|pesto|avocado verde/],
  ["sauce-cheese-sauce", /cheese sauce|queso|nacho cheese/],
  ["sauce-sour-cream", /sour cream/],
  ["sauce-tzatziki", /tzatziki|yogurt dill|yogurt sauce/],
  ["sauce-tahini", /tahini/],
  ["hummus", /hummus|eggplant dip|baba|\bdip\b(?! cup)|\bspread\b/],
  ["sauce-vinaigrette", /vinaigrette|balsamic|italian dressing|vinegar|^oil$|olive oil/],
  ["sauce-hot-sauce", /hot sauce|hot dipping sauce|cholula|tabasco|sriracha|diablo|fire sauce/],
  ["sauce-spicy-mayo", /spicy (mayo|sauce)|creamy spicy|chipotle (sauce|mayo)|creamy jalape|zesty|savory royal|lava/],
  ["sauce-mayo", /\bmayo|mayonnaise|aioli/],
  ["sauce-creamy-dressing", /caesar|goddess|creamy|garlic dressing|signature (dipping )?sauce|gravy|dressing|salsa dressing/],
  ["pico-de-gallo", /tomato salsa|pico/],
  ["corn", /corn salsa/],
  ["sauce-green-sauce", /tomatillo-green|green chili|cilantro lime/],
  ["sauce-hot-sauce", /red chili|tomatillo-red/],
  ["whipped-cream", /whipped/],
  ["sauce-generic", /\bsauce\b|\bsalsa\b/],
  ["sauce-sour-cream", /supreme/],
  // Pizza toppings (MOD) named in ways the general rules miss.
  ["spicy", /red pepper flake|chili flake/],
  ["garlic", /^garlic( -)? (chopped|roasted|rub)$/],
  ["roasted-veggies", /artichoke|red peppers? - roasted|roasted red pepper/],
  ["jalapeno", /hot peppas/],
  ["crumbled-cheese", /gorgonzola|ricotta/],
  ["beans", /chickpea|garbanzo/],
  ["salmon", /anchov/],
  ["herbs", /\bbasil\b|rosemary/],
  // Produce.
  ["red-onion", /pickled onion|red onion/],
  ["onion-rings", /onion ring/],
  ["crispy-onions", /crispy onion|fried onion|onion straw/],
  ["onion", /\bonions?\b/],
  ["pickles", /pickle|relish/],
  ["jalapeno", /jalape|chile pepper|chili pepper|banana pepper|pepperoncini/],
  ["guacamole", /guac/],
  ["avocado", /avocado/],
  ["pico-de-gallo", /pico/],
  ["cucumber", /cucumber/],
  ["tomato", /tomato/],
  ["cabbage", /cabbage|slaw/],
  ["spinach", /spinach|kale|power greens|super greens/],
  ["lettuce", /lettuce|romaine|salad blend|greens|arugula|spring mix|iceberg/],
  ["taco", /crispy corn tortilla|taco shell|hard shell/],
  ["corn", /\bcorn\b/],
  ["olives", /olive/],
  ["broccoli", /broccoli/],
  ["eggplant", /eggplant/],
  ["berries", /berr(y|ies)|cherr(y|ies)|\bfruit\b/],
  ["mushroom", /mushroom/],
  ["banana", /banana(?! pepper)/],
  ["pepperoni", /pepperoni|salami/],
  ["pineapple", /pineapple/],
  ["garlic", /^(roasted |minced |fresh )?garlic( cloves?)?$/],
  ["roasted-veggies", /bell pepper|green peppers?|vegetable|veggie|pepper(s)? (and|&) onion|fajita veg/],
  ["herbs", /chive|cilantro|parsley|herb|scallion|green onion|oregano/],
  ["apple", /\bapples?\b/],
  ["hash-brown", /hash ?brown/],
  ["fries", /\bfries\b|french fry/],
  ["potato", /potato/],
  // Proteins.
  ["plant-patty", /impossible|beyond|plant[- ]based|veggie patty/],
  ["sausage-patty", /sausage/],
  ["nuggets", /nugget/],
  ["tenders", /tender|strips?\b(?=.*chicken)|chicken strip/],
  ["tenders", /chick-n-strip/],
  ["chicken-sandwich", /chicken sandwich/],
  ["tenders", /\bfingers?\b/],
  ["grilled-chicken", /grilled (breakfast )?fill?et/],
  ["crispy-chicken", /\bfill?et\b|crispy chicken|fried chicken|chicken fillet|classic fillet|spicy chicken|chicken patty|breakfast chicken|\bfillet\b/],
  ["patty", /\bpatt(y|ies)\b|\bburger\b|whopper/],
  ["grilled-chicken", /chicken/],
  ["steak", /steak|carne asada/],
  ["ground-beef", /seasoned beef|ground beef|\bbeef\b|barbacoa/],
  ["meatballs", /meatball/],
  ["lamb", /lamb|gyro|shawarma|carnitas|al pastor|\bpork\b/],
  ["sofritas", /sofritas|tofu/],
  ["salmon", /salmon|fish|tuna/],
  ["falafel", /falafel/],
  ["ham", /\bham\b|turkey/],
  ["chili", /\bchili\b(?! lime)/],
  ["lentils", /lentil/],
  ["beans", /\bbeans?\b/],
  ["egg", /\beggs?\b/],
  // Dairy.
  ["swiss-cheese", /swiss/],
  ["crumbled-cheese", /feta|crumble(d|s)? (cheese|feta)|blue cheese|cotija|goat cheese/],
  ["shredded-cheese", /shredded|three[- ]cheese|cheese blend|asiago|parmesan|mozzarella|monterey|cheddar/],
  ["cheese-slice", /cheese|pepper ?jack|provolone/],
  // Breads and grains.
  ["biscuit", /biscuit/],
  ["croissant", /croissant/],
  ["french-toast", /french toast/],
  ["pita", /\bpita\b|flatbread|naan/],
  ["tortilla-strips", /tortilla strip|fiesta strip|chip|fritos|doritos/],
  ["tortilla", /tortilla|taco shell|wrap\b/],
  ["saffron-rice", /saffron|basmati|yellow rice/],
  ["brown-rice", /brown rice/],
  ["rice", /\brice\b/],
  // Sweets.
  ["cookie-crumbles", /oreo|cookies? (and|&|n) cream|cookie crumb/],
  ["cookie-dough", /cookie dough/],
  ["sugar-cookie", /sugar cookie/],
  ["cookie", /cookie/],
  ["brownie", /brownie/],
  ["toffee", /toffee|heath|butterfinger/],
  ["nuts", /pepita|\bnuts?\b|granola|pecan|walnut|almond|peanut|cashew/],
  ["sugar-packet", /\bsugar\b/],
  // Panera breads, bagels and coffee add-ins (last, so earlier rules keep their matches).
  ["bun", /\bbagel\b|^(artisan ciabatta|classic white loaf|country rustic sourdough|french baguette)$/],
  ["coffee", /espresso shot/],
  ["whipped-cream", /cold foam/],
  // Sweetgreen and Panera bowl toppings, seasonings and breads.
  ["brown-rice", /quinoa/],
  ["roasted-veggies", /carrots?/],
  ["croutons", /breadcrumbs?/],
  ["tortilla-strips", /crispy noodles?/],
  ["nuts", /sesame crunch/],
  ["mushroom", /portobello/],
  ["sauce-vinaigrette", /miso sesame ginger/],
  ["juice", /^(lime|lemon) squeeze$/],
  ["spicy", /crushed red pepper/],
  ["herbs", /seasoning/],
  ["bun", /^bread$|focaccia/],
  ["bowl", /^no bases?$/],
  // McDonald's breakfast parts.
  ["french-toast", /hotcakes?|griddle cakes?|mcgriddles? cakes?/],
  ["bowl", /oatmeal/],
  ["creamer", /^light cream$/],
];

export function normalizeFoodName(name: string): string {
  return name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[®™©]/g, "")
    .replace(/[^a-z0-9&'+-]+/g, " ").replace(/\s+/g, " ").trim();
}

export function matchFoodIcon(name: string): string | undefined {
  const n = normalizeFoodName(name);
  if (!n) return undefined;
  for (const [icon, pattern] of RULES) if (pattern.test(n)) return `${BASE}${icon}.svg`;
  return undefined;
}

// Ingredient rows: shared icon when the name matches, else a colored dot. Restaurant
// ingredient photos are replaced on purpose so every row uses the same icon style.
// Sauces get a sealed-lid cup with their own name on it; round where the restaurant's
// cups are round (Domino's names them "... Dipping Cup").
export function ingredientIcon(name: string): string {
  const icon = matchFoodIcon(name);
  const sauce = icon?.match(/\/sauce-([a-z-]+)\.svg$/)?.[1];
  if (sauce) return sauceLidIcon(name, sauce, /dipping cup/.test(normalizeFoodName(name)));
  return icon ?? FOOD_ICON_FALLBACK;
}
