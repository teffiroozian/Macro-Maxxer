# App vs live menus 2026-12-15

The app's items (origin/feature/ios-app: lib/restaurantImports/published.json, and data/restaurants/<id>/generated/restaurant.json for Chick-fil-A, Chipotle, McDonald's, Starbucks) against the live item lists in data/freshness/snapshots. Names are compared after dropping case, ®/™, punctuation and size words; close pairs are listed as possible renames. "Gone" can also mean an item the live source simply does not list (a size, a flavor, a catering portion): read it as "check", not as "remove".

| Restaurant | App source date | App items | Live items | New | Gone | Possible renames |
|---|---|---|---|---|---|---|
| Chick-fil-A | 2026-08-24 | 329 | 99 | 8 | 204 | 4 |
| Starbucks | 2026-09-10 | 260 | 318 | 68 | 10 | 9 |
| Chipotle | 2026-09-14 | 100 | 82 | 5 | 23 | 0 |
| McDonald's | 2026-09-16 | 172 | 160 | 11 | 23 | 7 |
| In-N-Out Burger | 2026-11-25 | 21 | 21 | 0 | 0 | 0 |
| CAVA | 2026-11-25 | 44 | blocked | — | — | — |
| Panda Express | 2026-11-26 | 80 | blocked | — | — | — |
| Taco Bell | 2026-12-03 | 154 | 156 | 9 | 7 | 1 |
| Wendy's | 2026-12-03 | 138 | 145 | 2 | 2 | 0 |
| Five Guys | 2026-12-06 | 34 | 48 | 24 | 10 | 3 |
| Burger King | 2026-12-06 | 129 | 167 | 10 | 2 | 0 |
| Raising Cane's | 2026-12-06 | 37 | blocked | — | — | — |
| Domino's | 2026-12-07 | 65 | 66 | 2 | 1 | 7 |
| Panera Bread | 2026-12-08 | 355 | 245 | 35 | 145 | 2 |
| The Habit Burger Grill | 2026-12-08 | 86 | 128 | 47 | 5 | 7 |
| MOD Pizza | 2026-12-08 | 50 | 43 | 5 | 12 | 1 |
| Subway | 2026-12-08 | 77 | 75 | 7 | 9 | 3 |
| Sweetgreen | 2026-12-09 | 61 | 53 | 0 | 8 | 0 |
| Wingstop | 2026-12-10 | 143 | 51 | 6 | 98 | 14 |
| Dave's Hot Chicken | 2026-12-11 | 71 | 86 | 25 | 10 | 6 |

## Chick-fil-A (chick-fil-a)

App source: 2026-08-24 (raw menu capture date). Live checked 2026-12-15T00:19:52.950Z.

New (live, not in app):
  - Chick-fil-A® Sauce Flavored Waffle Potato Chips
  - Chicken Tortilla Soup
  - Cream Cold Brews
  - Floats
  - Frosted Coffees
  - Hot Coffees
  - Iced Coffees
  - Peppermint Chip Milkshake

Gone (in app, not live):
  - 1/2 Sweet Tea 1/2 Unsweet Tea
  - 6 pack Chocolate Chunk Cookie
  - Bacon
  - Bag of Ice
  - Barq's® Root Beer
  - Barq's® Root Beer Float
  - Berry Parfait w/ Cookie Crumbs
  - Berry Parfait w/ Granola
  - Bowl of Chicken Noodle Soup
  - Breakfast Breads
  - Breakfast Proteins
  - Breakfast Waffle
  - Buttery Biscuit
  - Caramel Cream Cold Brew
  - Caramel Frosted Coffee
  - Caramel Iced Coffee
  - Chick-fil-A® Breakfast Filet
  - Chick-fil-A® Deluxe Meal
  - Chick-fil-A® Deluxe Sandwich w/ American
  - Chick-fil-A® Deluxe Sandwich w/ Colby Jack
  - Chick-fil-A® Deluxe Sandwich w/ No Cheese
  - Chick-fil-A® Deluxe Sandwich w/ Pepper Jack
  - Chick-fil-A® Deluxe w/ American Meal
  - Chick-fil-A® Filet
  - Chick-fil-A® Sandwich Meal
  - Chicken & Waffles Breakfast Sandwich w/ Chick-fil-A® Filet
  - Chicken & Waffles Breakfast Sandwich w/ Chick-fil-A® Filet Meal
  - Chicken & Waffles Breakfast Sandwich w/ Grilled Filet
  - Chicken & Waffles Breakfast Sandwich w/ Grilled Filet Meal
  - Chicken & Waffles Breakfast Sandwich w/ Spicy Filet
  - Chicken & Waffles Breakfast Sandwich w/ Spicy Filet Meal
  - Chicken & Waffles Sandwich w/ Chick-fil-A® Filet
  - Chicken & Waffles Sandwich w/ Chick-fil-A® Filet Meal
  - Chicken & Waffles Sandwich w/ Grilled Filet
  - Chicken & Waffles Sandwich w/ Grilled Filet Meal
  - Chicken & Waffles Sandwich w/ Spicy Filet
  - Chicken & Waffles Sandwich w/ Spicy Filet Meal
  - Chili Lime Pepitas
  - Club w/ Colby Jack Meal
  - Cobb Salad w/ Chick-fil-A Chick-n-Strips®
  - Cobb Salad w/ Chick-fil-A® Filet
  - Cobb Salad w/ Grilled Filet (Cold)
  - Cobb Salad w/ Grilled Filet (Warm)
  - Cobb Salad w/ Grilled Nuggets
  - Cobb Salad w/ No Chicken
  - Cobb Salad w/ Nuggets
  - Cobb Salad w/ Spicy Filet
  - Cobb Salad w/ Spicy Grilled Filet (Cold)
  - Coca-Cola® Cherry
  - Coca-Cola® Cherry Float
  - Coca-Cola® Zero Sugar
  - Coke® Float
  - Coke® Zero Sugar
  - Coke® Zero Sugar Float
  - Crispy Bell Peppers
  - Cup of Chicken Noodle Soup
  - Diet Coke®
  - Diet Coke® Float
  - Diet Dr Pepper®
  - Diet Dr Pepper® Float
  - Dr Pepper® Float
  - English Muffin
  - Filets
  - Float
  - Freshly-Brewed Iced Tea Sweetened
  - Freshly-Brewed Iced Tea Unsweetened
  - Frosted Barq's® Root Beer
  - Frosted Coca-Cola® Cherry
  - Frosted Coke®
  - Frosted Coke® Zero Sugar
  - Frosted Diet Coke®
  - Frosted Diet Dr Pepper®
  - Frosted Dr Pepper®
  - Frosted Hi-C® Fruit Punch
  - Frosted Lemonade w/ Diet Lemonade
  - Frosted Sprite®
  - Gallon Chick-fil-A® Diet Lemonade
  - Gallon Chick-fil-A® Iced Tea (1/2 Sweet Tea, 1/2 Unsweet Tea)
  - Gallon Chick-fil-A® Lemonade
  - Gallon Chick-fil-A® Lemonade (1/2 Lemonade, 1/2 Diet Lemonade)
  - Gallon Freshly-Brewed Iced Tea Sweetened
  - Gallon Freshly-Brewed Iced Tea Unsweetened
  - Gallon Pineapple Dragonfruit Diet Lemonade
  - Gallon Pineapple Dragonfruit Lemonade
  - Gallon Pineapple Dragonfruit Sunjoy® (1/2 Sweet Tea, 1/2 Diet Lemonade)
  - Gallon Pineapple Dragonfruit Sunjoy® (1/2 Sweet Tea, 1/2 Lemonade)
  - Gallon Pineapple Dragonfruit Sunjoy® (1/2 Unsweet Tea, 1/2 Diet Lemonade)
  - Gallon Pineapple Dragonfruit Sunjoy® (1/2 Unsweet Tea, 1/2 Lemonade)
  - Gallon Pineapple Dragonfruit Sweet Tea
  - Gallon Pineapple Dragonfruit Unsweet Tea
  - Gallon Sunjoy® (1/2 Sweet Tea, 1/2 Diet Lemonade)
  - Gallon Sunjoy® (1/2 Sweet Tea, 1/2 Lemonade)
  - Gallon Sunjoy® (1/2 Unsweet Tea, 1/2 Diet Lemonade)
  - Gallon Sunjoy® (1/2 Unsweet Tea, 1/2 Lemonade)
  - Gluten Free Bun
  - Grape Jam
  - Grilled Breakfast Filet
  - Grilled Chicken Club Meal
  - Grilled Chicken Club w/ American
  - Grilled Chicken Club w/ Colby Jack
  - Grilled Chicken Club w/ No Cheese
  - Grilled Chicken Club w/ Pepper Jack
  - Grilled Filet
  - Harvest Nut Granola
  - Hash Brown Scramble Bowl w/ Bacon
  - Hash Brown Scramble Bowl w/ Bacon - no hash browns
  - Hash Brown Scramble Bowl w/ Grilled Filet
  - Hash Brown Scramble Bowl w/ Grilled Filet - no hash browns
  - Hash Brown Scramble Bowl w/ No Meat
  - Hash Brown Scramble Bowl w/ No Meat - no hash browns
  - Hash Brown Scramble Bowl w/ Nuggets
  - Hash Brown Scramble Bowl w/ Nuggets - no hash browns
  - Hash Brown Scramble Bowl w/ Nuggets Meal
  - Hash Brown Scramble Bowl w/ Sausage
  - Hash Brown Scramble Bowl w/ Sausage - no hash browns
  - Hash Brown Scramble Bowl w/ Spicy Chicken
  - Hash Brown Scramble Bowl w/ Spicy Chicken - no hash browns
  - Hash Brown Scramble Burrito w/ Bacon
  - Hash Brown Scramble Burrito w/ Bacon - no hash browns
  - Hash Brown Scramble Burrito w/ Grilled Filet
  - Hash Brown Scramble Burrito w/ Grilled Filet - no hash brown
  - Hash Brown Scramble Burrito w/ No Meat
  - Hash Brown Scramble Burrito w/ No Meat - no hash browns
  - Hash Brown Scramble Burrito w/ Nuggets
  - Hash Brown Scramble Burrito w/ Nuggets - no hash browns
  - Hash Brown Scramble Burrito w/ Nuggets Meal
  - Hash Brown Scramble Burrito w/ Sausage
  - Hash Brown Scramble Burrito w/ Sausage - no hash browns
  - Hash Brown Scramble Burrito w/ Spicy Chicken
  - Hash Brown Scramble Burrito w/ Spicy Chicken - no hash browns
  - Hi-C® Fruit Punch
  - Hi-C® Fruit Punch Float
  - Honey
  - Hot Sauce
  - Ice Products
  - Ketchup
  - Market Salad w/ Chick-fil-A Chick-n-Strips®
  - Market Salad w/ Chick-fil-A® Filet
  - Market Salad w/ Grilled Filet (Cold)
  - Market Salad w/ Grilled Filet (Warm)
  - Market Salad w/ Grilled Nuggets
  - Market Salad w/ No Chicken
  - Market Salad w/ Nuggets
  - Market Salad w/ Spicy Filet
  - Market Salad w/ Spicy Grilled Filet (Cold)
  - Mayo
  - Mocha Cream Cold Brew
  - Mocha Frosted Coffee
  - Mocha Iced Coffee
  - No Toy
  - Pepper
  - Pineapple Dragonfruit & Sprite®
  - Pineapple Dragonfruit Diet Lemonade
  - Pineapple Dragonfruit Frosted Lemonade w/ Diet Lemonade
  - Pineapple Dragonfruit Lemonade
  - Pineapple Dragonfruit Sunjoy®
  - Pineapple Dragonfruit Sunjoy® (Sweet Tea, Diet Lemonade)
  - Pineapple Dragonfruit Sunjoy® (Sweet Tea, Lemonade)
  - Pineapple Dragonfruit Sunjoy® (Unsweet Tea, Diet Lemonade)
  - Pineapple Dragonfruit Sunjoy® (Unsweet Tea, Lemonade)
  - Pineapple Dragonfruit Sweet Tea
  - Pineapple Dragonfruit Teas
  - Pineapple Dragonfruit Unsweet Tea
  - POWERADE®
  - Powerade® Mountain Berry Blast Float
  - Prize (3 & under) - While supplies last
  - Prize (4 & up) - While supplies last
  - Roasted Almonds
  - S'mores Frosted Coffee
  - S'mores Milkshake
  - Salsa
  - Salt Packet
  - Saltines
  - Sausage Patty
  - Seasoned Tortilla Strips
  - Southwest Veggie Wrap
  - Southwest Veggie Wrap Meal
  - Spicy Breakfast Filet
  - Spicy Chicken Sandwich Deluxe Meal
  - Spicy Deluxe Sandwich w/ American
  - Spicy Deluxe Sandwich w/ Colby Jack
  - Spicy Deluxe Sandwich w/ No Cheese
  - Spicy Deluxe Sandwich w/ Pepper Jack
  - Spicy Deluxe w/ Pepper Jack Meal
  - Spicy Filet
  - Spicy Southwest Salad w/ Chick-fil-A Chick-n-Strips®
  - Spicy Southwest Salad w/ Chick-fil-A® Filet
  - Spicy Southwest Salad w/ Grilled Filet (Cold)
  - Spicy Southwest Salad w/ Grilled Filet (Warm)
  - Spicy Southwest Salad w/ Grilled Nuggets
  - Spicy Southwest Salad w/ No Chicken
  - Spicy Southwest Salad w/ Nuggets
  - Spicy Southwest Salad w/ Spicy Filet
  - Spicy Southwest Salad w/ Spicy Grilled Filet (Cold)
  - Sprite Float®
  - Sprite®
  - Strawberry Jam
  - Toasted Marshmallow Cream Cold Brew
  - Toasted Marshmallow Hot Coffee
  - Toasted Marshmallow Iced Coffee
  - Vanilla Cream Cold Brew
  - Vanilla Frosted Coffee
  - Vanilla Iced Coffee
  - Waffle

Possible renames (app → live):
  - Hot Coffee → Peppermint Hot Coffee
  - Iced Coffee → Peppermint Iced Coffee
  - Frosted Coffee → Peppermint Chip Frosted Coffee
  - Chick-fil-A® Spicy Chicken Sandwich Meal → Spicy Chick-fil-A® Sauce

## Starbucks (starbucks)

App source: 2026-09-10 (raw menu capture date). Live checked 2026-12-15T00:20:06.846Z.

New (live, not in app):
  - Aerocano
  - Apple Crumble Mini Pie
  - Apple Pomegranate Energy Refresher
  - Apple Pomegranate Lemonade Refresher
  - Apple Pomegranate Refresher
  - Braised Short Rib Grilled Cheese
  - Caffè Verona®
  - Caramel Aerocano
  - Caramel Brulée Chai
  - Caramel Brulée Latte
  - Cranberry Bliss® Bar
  - Cranberry Bliss® Bar Tray
  - Decaf Pike Place® Roast
  - Decaf Sumatra
  - Espresso Roast
  - Featured Dark Roast - Starbucks® Christmas Blend
  - Gingerbread Chai
  - Gingerbread Latte
  - Guatemala Antigua
  - Half-Caff – Pike Place® Roast
  - Iced Caramel Brulée Cream Chai
  - Iced Caramel Brulée Latte
  - Iced Gingerbread Latte
  - Iced Peppermint Mocha
  - Iced Peppermint White Chocolate Mocha
  - Iced Snowcap Marshmallow Hot Chocolate
  - Iced Snowcap Marshmallow Matcha
  - Iced Snowcap Marshmallow Mocha
  - Iced Sugar Cookie Latte
  - Iced Tiramisu Velvet Latte
  - Italian Roast
  - Komodo Dragon Blend®
  - Organic Yukon Blend®
  - Pecan Mini Pie
  - Peppermint Hot Chocolate
  - Peppermint Mocha
  - Peppermint White Chocolate Mocha
  - Peppermint White Hot Chocolate
  - Pike Place® Roast
  - Pumpkin Mini Pie
  - Shopping Bag
  - Snowcap Marshmallow Hot Chocolate
  - Snowcap Marshmallow Matcha
  - Snowcap Marshmallow Mocha
  - Snowman Cookie
  - Snowy Apple Drink
  - Snowy Apple Energy Drink
  - Starbucks 1971 Roast™ Clover Vertica™
  - Starbucks Siren's Blend™
  - Starbucks VIA® Instant Decaf Italian Roast
  - Starbucks VIA® Instant Italian Roast
  - Starbucks VIA® Instant Pike Place® Roast
  - Starbucks VIA® Instant Sweetened Iced Coffee
  - Starbucks VIA® Instant Veranda Blend®
  - Starbucks® Blonde Espresso Roast
  - Starbucks® Christmas Blend
  - Starbucks® Green Apron Blend™
  - Starbucks® Holiday Blend
  - Starbucks® Sunsera Blend
  - Starbucks® Thanksgiving Blend
  - Sugar Cookie Latte
  - Sugar Cookie Pink Drink
  - Sugar Plum Cheese Danish
  - Sumatra
  - Tiramisu Velvet Cold Brew
  - Tiramisu Velvet Latte
  - Turkey & Stuffing Sandwich
  - Veranda Blend®

Gone (in app, not live):
  - Dubai Chocolate Bite
  - Iced Horchata Shaken Espresso
  - ImpossibleTM Breakfast Sandwich
  - Island Colada Drink
  - Island Colada Energy Drink
  - Orange Cream Cold Brew
  - Orange Cream Frappuccino® Blended Beverage
  - Passionfruit Guava Energy Refresher
  - Passionfruit Guava Lemonade Refresher
  - Passionfruit Guava Refresher

Possible renames (app → live):
  - Apples & Cheese Trio Protein Box → Honeycrisp Apples & Cheese Trio Protein Box
  - Blonde Roast - Starbucks® Sunsera → Blonde Roast - Starbucks® Christmas Blonde
  - Iced Orange Cream Chai → Iced Gingerbread Cream Chai
  - Featured Dark Roast - Starbucks 1971 RoastTM → Starbucks 1971 Roast™
  - Unicorn Cake Pop → Bearista™ Cake Pop
  - Horchata Frappuccino® Blended Beverage → Caramel Brulée Frappuccino® Blended Beverage
  - Iced Orange Cream Matcha → Iced Sugar Cookie Cream Matcha
  - Passionfruit Guava Lemonade Energy Refresher → Apple Pomegranate Lemonade Energy Refresher
  - Horchata Crème Frappuccino® Blended Beverage → Peppermint Mocha Frappuccino® Blended Beverage

## Chipotle (chipotle)

App source: 2026-09-14 (raw data last committed). Live checked 2026-12-15T00:20:05.133Z.

New (live, not in app):
  - 2 Large Chips & 3 Large Sides
  - Family Meal
  - Ingredient: Smoked Brisket
  - Ingredient: Soft Flour Tortillas (10)
  - Soda/Iced Tea

Gone (in app, not live):
  - 6 Serving Bowls
  - Bardi Bowl with Chili Lime Chips
  - Double High Protein Bowl
  - Double High Protein Burrito
  - Fountain Drink
  - High Protein - Low Calorie Bowl
  - High Protein Taco
  - High Protein-High Fiber Bowl
  - Hunter Woodhall's High Protein Bowl
  - Ingredient: Cilantro Lime Sauce
  - Ingredient: Double Wrap with Tortilla
  - Ingredient: Pollo Asado
  - Ingredient: Supergreens Salad Mix
  - Ingredient: Tortilla
  - Ingredient: Veggie
  - Josh Hart's High Protein Burrito
  - Mikal Bridges High Protein Bowl
  - Napkins & Utensils
  - Serving Utensils
  - Side of Cilantro Lime Sauce
  - Side of Pollo Asado
  - Tara Davis-Woodhall High Protein Bowl
  - The Salish Matter Meal

Possible renames (app → live):
  - none

## McDonald's (mcdonalds)

App source: 2026-09-16 (raw data last committed). Live checked 2026-12-15T00:20:06.409Z.

New (live, not in app):
  - Coca-Cola® Zero Sugar
  - Cookie Butter Frappé
  - Cookie Butter Iced Coffee
  - Cookie Butter Iced Latte
  - Cookie Butter Latte
  - Everything Sundae McFlurry®
  - Frosted Cranberry Splash with Sprite®
  - Little Nero's Pizza McShaker® Fries
  - Lovely Cheese Pizza Sauce
  - Red Bull® Frosted Cranberry Energizer
  - Reduced Sugar Red Bull® Frosted Cranberry Energizer

Gone (in app, not live):
  - Cheeseburger (Second Included)
  - Coca-Cola® (Small) No Ice
  - Diet Dr Pepper®
  - Fanta® Orange
  - Hot Mustard Sauce
  - Limited Time Only 10 Piece Spicy Chicken McNuggets®
  - Limited Time Only Mighty Hot Sauce
  - McCafé® Caramel Apple Pie Frappé
  - McCafé® Caramel Apple Pie Iced Coffee
  - McCafé® Caramel Apple Pie Latte
  - McCafé® Iced Caramel Apple Pie Latte
  - McCafé® Iced French Vanilla Latte
  - McCafé® Iced Sugar Free Vanilla Coffee
  - McCafé® Iced Sugar Free Vanilla Latte
  - McCafé® Sugar Free Vanilla Cappuccino
  - McCafé® Sugar Free Vanilla Latte
  - Ranch Snack Wrap (Second Included)
  - Red Bull Zero®
  - Red Bull®
  - Sausage Burrito (Second Included)
  - Spicy Snack Wrap (Second Included)
  - Sweet Tea Lemonade
  - Unsweetened Tea Lemonade

Possible renames (app → live):
  - Reduced Sugar^ Low Fat Chocolate Milk Jug → Reduced Sugar^ Low Fat Chocolate Milk Carton
  - Now Crispier McCrispy® Strips Ranch & Spicy Snack Wrap® Meal → Ranch & Spicy Snack Wrap® Meal
  - 1% Low Fat Milk Jug → 1% Low Fat Milk Carton
  - Now Crispier McCrispy® Strip Ranch Snack Wrap® → Ranch Snack Wrap®
  - Now Crispier McCrispy® Strips Ranch Snack Wrap® Meal → Ranch Snack Wrap® Meal
  - Now Crispier McCrispy® Strip Spicy Snack Wrap® → Spicy Snack Wrap®
  - Now Crispier McCrispy® Strips Spicy Snack Wrap® Meal → Spicy Snack Wrap® Meal

## In-N-Out Burger (in-n-out)

App source: 2026-11-25 (published entry lastUpdated). Live checked 2026-12-15T00:18:27.943Z.

New (live, not in app):
  - none

Gone (in app, not live):
  - none

Possible renames (app → live):
  - none

## CAVA (cava)

App source: 2026-11-25 (published entry lastUpdated). Live list unavailable: HTTP 403: Cloudflare human check.

## Panda Express (panda-express)

App source: 2026-11-26 (import config retrievedAt). Live list unavailable: HTTP 403: DataDome captcha.

## Taco Bell (tacobell)

App source: 2026-12-03 (import config retrievedAt). Live checked 2026-12-15T00:18:56.591Z.

New (live, not in app):
  - Birria Dipping Quesadilla
  - Chicken Enchilada Burrito
  - Ghost Pepper Quesarito
  - Ghost Pepper Sauce
  - Onion and Cilantro Blend
  - Shredded Beef Nacho Fries
  - Supreme Nacho Fries
  - Vanilla Spiced Horchata Freeze
  - Vanilla Spiced Horchata Refresca

Gone (in app, not live):
  - Dirty Soda with BAJA BLAST® Zero Sugar
  - Lipton® Unsweetened Iced Tea
  - Naked Chicken Chalupa
  - Pineapple Dragonfruit Dream Refresca
  - Pineapple Dragonfruit Dream Refresca Freeze
  - Pineapple Freeze
  - Steak & Jalapeño Nacho Fries

Possible renames (app → live):
  - Strawberry Dream Refresca → Strawberry Horchata Refresca

## Wendy's (wendys)

App source: 2026-12-03 (import config retrievedAt). Live checked 2026-12-15T00:18:31.923Z.

New (live, not in app):
  - 10 PC. Chicken Nugget Combo
  - Physical Frosty® Key Tag

Gone (in app, not live):
  - Wendy's® Holiday Box, 10 PC. Chicken Nuggets
  - Wendy's® Holiday Box, Dave's Double®

Possible renames (app → live):
  - none

## Five Guys (fiveguys)

App source: 2026-12-06 (import config retrievedAt). Live checked 2026-12-15T00:19:20.803Z.

New (live, not in app):
  - A1 Sauce
  - Bacon
  - Bananas
  - Bar-B-Que Sauce
  - Coffee
  - Green Peppers
  - Grilled Mushrooms
  - Grilled Onions
  - Hot Sauce
  - Jalapeño Peppers
  - Ketchup
  - Lettuce
  - Mayo
  - Mustard
  - Onions
  - Oreo® Cookies
  - Oreo® Crème
  - Peanut Butter
  - Pickles
  - REESE'S Cups
  - Relish
  - Salted Caramel
  - Strawberries
  - Tomatoes

Gone (in app, not live):
  - Apple Juice
  - Cajun Peanuts
  - Cheese Sauce
  - Five Guys Sauce
  - Fry Sauce
  - Low Fat Milk
  - Malt Vinegar
  - Milkshake
  - Orange Juice Blend
  - Peanuts

Possible renames (app → live):
  - Five Guys Style Fries → Five Guys Style
  - Cajun Style Fries → Cajun Style
  - Chocolate Milk → Chocolate

## Burger King (bk)

App source: 2026-12-06 (import config retrievedAt). Live checked 2026-12-15T00:19:18.813Z.

New (live, not in app):
  - Chocolate Chip Cookies
  - Chocolate Oreo® Shake
  - Chocolate Shake
  - Classic Oreo® Shake
  - French Toast Sticks With Syrup Meals
  - Jalapeño Cheddar Bites
  - Pancake & Sausage Platter
  - Pancake Platter
  - Strawberry Shake
  - Vanilla Shake

Gone (in app, not live):
  - Bacon and Sausage, Egg, and Cheese Croissan'wich
  - Value Sprite Zero

Possible renames (app → live):
  - none

## Raising Cane's (canes)

App source: 2026-12-06 (import config retrievedAt). Live list unavailable: HTTP 403: Cloudflare block page.

## Domino's (dominos)

App source: 2026-12-07 (import config retrievedAt). Live checked 2026-12-15T00:19:30.843Z.

New (live, not in app):
  - Parmesan Cheese Packets
  - Red Pepper Packets

Gone (in app, not live):
  - Cheese Pizza

Possible renames (app → live):
  - Chicken Bacon Ranch Sandwich → Chicken Bacon Ranch
  - Philly Cheese Steak → Philly Cheese Steak (Pizza)
  - Buffalo Chicken Sandwich → Buffalo Chicken
  - Chicken Caesar Salad → Chicken Caesar
  - Chicken Parm Sandwich → Chicken Parm
  - Classic Garden Salad → Classic Garden
  - Italian Sandwich → Italian

## Panera Bread (panera)

App source: 2026-12-08 (import config retrievedAt). Live checked 2026-12-15T00:24:11.963Z.

New (live, not in app):
  - Agave Lemonade - Half Gallon
  - Autumn Squash Soup - Group
  - Autumn Squash Soup Bread Bowl
  - Bacon Mac & Cheese - Group
  - Bacon Mac & Cheese Bread Bowl
  - Bistro French Onion Soup - Group
  - Bistro French Onion Soup Bread Bowl
  - Blackberry Hibiscus Iced Tea - Naturally Flavored Herbal Tea - Half Gallon
  - Broccoli Cheddar Soup - Group
  - Broccoli Cheddar Soup Bread Bowl
  - Cafe Blend Dark Roast Coffee Tote
  - Cafe Blend Iced Coffee - Half Gallon
  - Cafe Blend Light Roast
  - Cafe Blend Light Roast Coffee Tote
  - Cherry Lime Fresca - Half Gallon
  - Cream of Chicken & Wild Rice Soup - Group
  - Cream of Chicken & Wild Rice Soup Bread Bowl
  - Creamy Tomato Soup - Group
  - Creamy Tomato Soup Bread Bowl
  - Decaf Coffee Tote
  - Hazelnut Coffee Tote
  - Homestyle Chicken Noodle Soup - Group
  - Homestyle Chicken Noodle Soup Bread Bowl
  - Hot Tea Tote
  - Iced Unsweet Tea
  - Iced Unsweetened Tea - Half Gallon
  - Mac & Cheese - Group
  - Mac & Cheese Bread Bowl
  - Passion Papaya Iced Green Tea - Naturally Flavored - Half Gallon
  - Rustic Baked Potato Soup - Group
  - Rustic Baked Potato Soup Bread Bowl
  - Signature Hot Chocolate Tote
  - Strawberry Basil Lemonade Fresca - Half Gallon
  - Three Cheese Lasagna Soup - Group
  - Three Cheese Lasagna Soup Bread Bowl

Gone (in app, not live):
  - Almond Pastry Boxed Breakfast
  - Asiago Bagel Boxed Breakfast
  - Asiago Croissant Twists Dozen
  - Asiago Everything Bagel Boxed Breakfast
  - Asian Sesame Chicken Salad Boxed Lunch
  - Asian Sesame Chicken Salad Platter
  - Asian Sesame Salad
  - Asian Sesame Salad Boxed Lunch
  - Asian Sesame Salad Platter
  - Assorted Bagel Stacks
  - Bacon Double Take Sandwich
  - Bacon Double Take Sandwich Boxed Breakfast
  - Bacon Turkey Bravo® Boxed Lunch
  - Bagels & Morning Pastries
  - Blueberry Bagel Boxed Breakfast
  - Blueberry Muffin Boxed Breakfast
  - Bottled Panera Iced Green Tea
  - Brownies Dozen
  - Butter Pat
  - Caesar Salad Boxed Lunch
  - Caesar Salad Platter
  - Caesar Salad with Chicken Boxed Lunch
  - Caesar Salad with Chicken Platter
  - Cherry Pastry Boxed Breakfast
  - Chicken Bacon Rancher Boxed Lunch
  - Chicken Caesar Wrap
  - Chicken Pesto Ciabatta Dipper Boxed Lunch
  - Chicken Roma Asiago Bagel Stack Boxed Lunch
  - Chipotle Chicken Avo Melt Boxed Lunch
  - Chipotle Chicken, Egg & Avo Sandwich Boxed Breakfast
  - Chocolate Chip Bagel Boxed Breakfast
  - Chocolate Chip Muffie Boxed Breakfast
  - Chocolate Croissant Boxed Breakfast
  - Ciabatta Bacon, Egg & Cheese Sandwich Boxed Breakfast
  - Ciabatta Cheesesteak Boxed Lunch
  - Ciabatta Egg & Cheese Sandwich Boxed Breakfast
  - Ciabatta Ham, Egg & Cheese Sandwich Boxed Breakfast
  - Ciabatta Sausage, Egg & Cheese Sandwich Boxed Breakfast
  - Cinnamon Croissant Bites 24-Pack
  - Cinnamon Crunch Bagel Boxed Breakfast
  - Cinnamon Roll Boxed Breakfast
  - Cinnamon Swirl & Raisin Bagel Boxed Breakfast
  - Cocoa Marshmallow Cake Slice Boxed Breakfast
  - Cold Assorted Sandwiches
  - Cookies
  - Cookies & Brownies
  - Cranberry Orange Slice Boxed Breakfast
  - Cranberry Walnut Chicken Salad Sandwich Boxed Lunch
  - Croissant Bacon, Egg & Cheese Sandwich Boxed Breakfast
  - Croissant Egg & Cheese Sandwich Boxed Breakfast
  - Croissant Sausage, Egg & Cheese Sandwich Boxed Breakfast
  - Deluxe Assortment
  - Diet Pepsi 2-Liter
  - Dubai Style Chocolate Pistachio Cookies Dozen
  - Entertaining Assortment
  - Everything Bagel Boxed Breakfast
  - Farmhouse Crunch Salad Boxed Lunch
  - Farmhouse Crunch Salad Platter
  - Farmhouse Duo Asiago Bagel Stack Boxed Breakfast
  - Four Cheese Soufflé Boxed Breakfast
  - French Ciabatta Dipper Boxed Lunch
  - Frontega Chicken Wrap
  - Fruit Bowl
  - Fuji Apple Chicken Salad Boxed Lunch
  - Fuji Apple Chicken Salad Platter
  - Fuji Apple Salad
  - Fuji Apple Salad Boxed Lunch
  - Fuji Apple Salad Platter
  - Garden Avo & Egg White Sandwich Boxed Breakfast
  - Greek Salad Boxed Lunch
  - Greek Salad Platter
  - Greek Salad with Chicken Boxed Lunch
  - Greek Salad with Chicken Platter
  - Greek Yogurt with Berries Parfait - 5 Pack
  - Green Goddess Chicken Cobb Salad Boxed Lunch
  - Green Goddess Chicken Cobb Salad Platter
  - Green Goddess Chicken Wrap
  - Grilled Chicken & Avo BLT Boxed Lunch
  - Ham & Cheddar Sandwich
  - Ham & Cheddar Sandwich Boxed Lunch
  - Ham Croissant Benny Boxed Breakfast
  - Hard Boiled Eggs
  - Harvest Medley Chicken Salad Boxed Lunch
  - Harvest Medley Chicken Salad Platter
  - Harvest Medley Salad Boxed Lunch
  - Harvest Medley Salad Platter
  - Heart Cookie 12-Pack
  - Hot Assorted Sandwiches
  - Hot Deluxe Assortment
  - Kids Assorted Sandwiches
  - Mediterranean Veggie Boxed Lunch
  - Mitten Cookie 12-Pack
  - Mix & Match
  - Morning Continental
  - Morning Pastries
  - Multigrain Bagel Flat Boxed Breakfast
  - Orange Scone Boxed Breakfast
  - Organic Chocolate Milk
  - Organic White Milk
  - PB&J Cookies 6-Pack
  - Pecan Braid Boxed Breakfast
  - Pepsi 2-Liter
  - Pickle Spear
  - Plain Bagel Boxed Breakfast
  - Ranch Parm BLT Salad Boxed Lunch
  - Ranch Parm BLT Salad Platter
  - Salad Stuffer - Asian Sesame Chicken
  - Salad Stuffer - Caesar
  - Salad Stuffer - Caesar with Chicken
  - Salad Stuffer - Farmhouse Crunch
  - Salad Stuffer - Fuji Apple Chicken
  - Salad Stuffer - Greek
  - Salad Stuffer - Green Goddess Cobb with Chicken
  - Salad Stuffer - Harvest Medley
  - Salad Stuffer - Harvest Medley Chicken
  - Salad Stuffer - Ranch Parm BLT
  - Salad Stuffer - Southwest Chicken Ranch
  - Salad Stuffer - Ultimate Garden Steak
  - Sausage & Egg Asiago Bagel Stack Boxed Breakfast
  - Seasonal Cookies
  - Seasonal Pastries
  - Sesame Bagel Boxed Breakfast
  - Smokehouse BBQ Chicken Boxed Lunch
  - Southwest Chicken Ranch Salad Boxed Lunch
  - Southwest Chicken Ranch Salad Platter
  - Spicy Fiesta Chicken Boxed Lunch
  - Spicy Steak Asiago Bagel Stack Boxed Lunch
  - Spinach & Bacon Soufflé Boxed Breakfast
  - Starry 2-Liter
  - Steak & Wake Sandwich
  - Steak & Wake Sandwich Boxed Breakfast
  - Steel Cut Oatmeal with Strawberries & Pecans Boxed Breakfast
  - Toasted Caprese Focaccia Boxed Lunch
  - Toasted Frontega Chicken® Boxed Lunch
  - Toasted Italiano Boxed Lunch
  - Tomato Basil BLT Boxed Lunch
  - Tuna Salad Sandwich Boxed Lunch
  - Turkey & Cheddar Sandwich Boxed Lunch
  - Turkey & Cheddar Wrap
  - Ultimate Garden Steak Salad Boxed Lunch
  - Ultimate Garden Steak Salad Platter
  - Wake-Up BLT Asiago Everything Bagel Stack Boxed Breakfast
  - White Icing Cup
  - You Pick Two
  - You Pick Two Boxed Lunch

Possible renames (app → live):
  - Cinnamon Croissant Bites 4-Pack → Cinnamon Croissant Bites
  - Cinnamon Rolls 4-Pack → Cinnamon Rolls

## The Habit Burger Grill (habit)

App source: 2026-12-08 (import config retrievedAt). Live checked 2026-12-15T00:19:37.404Z.

New (live, not in app):
  - Ahi Tuna
  - Ahi Tuna Filet
  - Ahi Tuna Filet on Seeded Bun
  - American Cheese (1 slice)
  - Avocado Half
  - Bacon (2 strips)
  - Beef Patty
  - Caramelized Onions
  - Chicken Breast
  - Chicken Club on Sourdough
  - Chunky Avocado (1 scoop)
  - Classic Ranch Dressing
  - Corn & Black Bean Salsa
  - Croutons (2TBS)
  - Crumbled Cheddar Cheese (1 slice)
  - Drink
  - Egg, Hardboiled
  - Garden Ranch
  - Iceberg Lettuce
  - Lettuce Wrap Charburger
  - Mango Salsa
  - Margarine (2 Tsp)
  - Mayo (1 TBSP)
  - Mug RootBeer
  - Onion Tanglers
  - Orange Dreamsicle Shake
  - Parmesan Cheese
  - Pepsi Zero
  - Pickled Red Onion
  - Pineapple Slice
  - Plain Bun
  - Portabella Mushrooms
  - Seeded Bun
  - Side Garden Ranch
  - Sirloin Steak Sandwich on Sourdough
  - Sourdough with Butter
  - Strawberry Sundae
  - Sundaes
  - Teriyaki Char with Cheese
  - Tropicana Original Lemonade
  - Vanilla Sundae
  - Veggie Burger on Wheat Bun with Cheese
  - Veggie Patty
  - Wheat Bun
  - Whipped Cream (2 TBS)
  - White American (1 slice)
  - Wonton Almond Mix

Gone (in app, not live):
  - Parmesan-Crusted Mozz Tots
  - Patty Melt
  - Peppermint Bark Shake
  - Steakhouse Peppercorn Char
  - Steakhouse Peppercorn Salad

Possible renames (app → live):
  - Brisk Raspberry Iced Tea → Brisk Iced Tea Raspberry
  - Sirloin Steak Sandwich → Sirloin Steak
  - Sweet Mustard → Sweet Mustard (Vegan)
  - Tropical Iced Tea → Tropical Tea
  - Grilled Chicken Sandwich → Grilled Chicken Sandwich on Wheat
  - Sundae → Chocolate Sundae
  - Tartar Sauce → Tartar

## MOD Pizza (mod)

App source: 2026-12-08 (import config retrievedAt). Live checked 2026-12-15T00:19:38.886Z.

New (live, not in app):
  - Crushed Red Pepper Flake Packet
  - Fountain Drink - PICKUP ONLY
  - Pepper Packet
  - Salt Packet
  - Wrapped Fork & Knife Pack

Gone (in app, not live):
  - Caramelized Pear Iced Tea
  - Coca-Cola
  - Coke Zero
  - Dr Pepper
  - Fanta Orange
  - Marionberry Lemonade
  - Pink Vanilla Cake Pop
  - Powerade Mountain Berry Blast
  - Pumpkin Spice Cake Pop
  - Strawberry Lemonade No Name Cake
  - The Honor Roll
  - Vintage Lemonade

Possible renames (app → live):
  - OG Pepperoni → OG Pepperoni Pizza

## Subway (subway)

App source: 2026-12-08 (import config retrievedAt). Live checked 2026-12-15T00:19:34.757Z.

New (live, not in app):
  - 6 Pack Cookie Box
  - Bacon, Egg & Cheese Wrap
  - Black Forest Ham, Egg & Cheese Wrap
  - Cookies
  - Egg & Cheese Wrap
  - Fountain Beverage
  - Steak, Egg & Cheese Wrap

Gone (in app, not live):
  - Caramel Apple Cookie
  - Chocolate Chip Cookie
  - Double Chocolate Cookie
  - Dr Pepper
  - Oatmeal Raisin Cookie
  - Raspberry Cheesecake Cookie
  - Tropicana Lemonade
  - Turkey & Ham Protein Pocket
  - White Chip Macadamia Nut Cookie

Possible renames (app → live):
  - Peppercorn Ranch Chicken Protein Pocket → Peppercorn Ranch Chicken
  - Baja Chicken Protein Pocket → Baja Chicken
  - Italian Trio Protein Pocket → Italian Trio

## Sweetgreen (sweetgreen)

App source: 2026-12-09 (import config retrievedAt). Live checked 2026-12-15T00:19:47.231Z.

New (live, not in app):
  - none

Gone (in app, not live):
  - Chicky Chicky Parm Parm
  - Individually Packaged Entrée (catering, per person)
  - JJ's Diner
  - Literally The Best Ever
  - Meat Tornado
  - Mediterranean Market
  - Mezze Medley
  - Mott's Apple Juice

Possible renames (app → live):
  - none

## Wingstop (wingstop)

App source: 2026-12-10 (import config retrievedAt). Live checked 2026-12-15T00:19:47.658Z.

New (live, not in app):
  - 10 pc Wing Combo
  - 6 pc Wing Combo
  - 70 Cent Boneless Wings
  - 8 pc Wing Combo
  - Sizzlin' Sichuan 3 pc
  - Soft Drinks

Gone (in app, not live):
  - 10 Mix & Match Wings
  - 10 pc Boneless Combo
  - 10 pc Classic Combo
  - 10 pc Mix & Match Combo
  - 100 Classic Wings
  - 100 Mix & Match Wings
  - 100 pc Mix & Match Pack
  - 15 Classic Wings
  - 15 Mix & Match Wings
  - 15 pc Classic Meal for 2
  - 15 pc Mix & Match Meal for 2
  - 20 Classic Wings
  - 20 Mix & Match Wings
  - 30 Classic Wings
  - 30 for $30 Classic Wings
  - 30 for $30 Mix & Match Wings
  - 30 Mix & Match Wings
  - 30 pc Classic Crew Pack
  - 30 pc Mix & Match Crew Pack
  - 40 pc Classic Group Pack
  - 40 pc Mix & Match Group Pack
  - 50 Classic Wings
  - 50 Mix & Match Wings
  - 50 pc Classic Party Pack
  - 50 pc Mix & Match Party Pack
  - 6 pc Boneless Combo
  - 6 pc Classic Combo
  - 6 pc Mix & Match Combo
  - 75 Classic Wings
  - 75 Mix & Match Wings
  - 75 pc Boneless Pack
  - 75 pc Classic Pack
  - 75 pc Mix & Match Pack
  - 8 pc Boneless Combo
  - 8 pc Classic Combo
  - 8 pc Mix & Match Combo
  - Atomic Boneless Wing
  - Atomic Chicken Sandwich
  - Atomic Classic Wing
  - Atomic Crispy Tender
  - Barq's Root Beer
  - Cajun Boneless Wing
  - Cajun Chicken Sandwich
  - Cajun Classic Wing
  - Cajun Crispy Tender
  - Coke
  - Coke Zero
  - Diet Coke
  - Dr Pepper
  - Fanta Orange
  - Garlic Parmesan Boneless Wing
  - Garlic Parmesan Chicken Sandwich
  - Garlic Parmesan Classic Wing
  - Garlic Parmesan Crispy Tender
  - Hawaiian Boneless Wing
  - Hawaiian Chicken Sandwich
  - Hawaiian Classic Wing
  - Hawaiian Crispy Tender
  - Hickory Smoked BBQ Boneless Wing
  - Hickory Smoked BBQ Chicken Sandwich
  - Hickory Smoked BBQ Classic Wing
  - Hickory Smoked BBQ Crispy Tender
  - Hot Honey Rub Boneless Wing
  - Hot Honey Rub Chicken Sandwich
  - Hot Honey Rub Classic Wing
  - Hot Honey Rub Crispy Tender
  - Lemon Pepper Boneless Wing
  - Lemon Pepper Chicken Sandwich
  - Lemon Pepper Classic Wing
  - Lemon Pepper Crispy Tender
  - Louisiana Rub Boneless Wing
  - Louisiana Rub Chicken Sandwich
  - Louisiana Rub Classic Wing
  - Louisiana Rub Crispy Tender
  - Mango Habanero Boneless Wing
  - Mango Habanero Chicken Sandwich
  - Mango Habanero Classic Wing
  - Mango Habanero Crispy Tender
  - Mild Boneless Wing
  - Mild Chicken Sandwich
  - Mild Classic Wing
  - Mild Crispy Tender
  - Minute Maid Lemonade
  - No Dip
  - Original Hot Boneless Wing
  - Original Hot Chicken Sandwich
  - Original Hot Classic Wing
  - Original Hot Crispy Tender
  - Plain Boneless Wing
  - Plain Chicken Sandwich
  - Plain Classic Wing
  - Plain Crispy Tender
  - Powerade Mountain Berry Blast
  - Spicy Korean Q Boneless Wing
  - Spicy Korean Q Chicken Sandwich
  - Spicy Korean Q Classic Wing
  - Spicy Korean Q Crispy Tender
  - Sprite

Possible renames (app → live):
  - 30 for $30 Boneless Wings → 30 Wings for $30
  - 10 Classic Wings → 10 Wings
  - 100 Boneless Wings → 100 Wings
  - 15 pc Boneless Meal for 2 → 15 pc Meal for 2
  - 15 Boneless Wings → 15 Wings
  - 20 Boneless Wings → 20 Wings
  - 30 pc Boneless Crew Pack → 30 pc Crew Pack
  - 30 Boneless Wings → 30 Wings
  - 40 pc Boneless Group Pack → 40 pc Group Pack
  - 50 pc Boneless Party Pack → 50 pc Party Pack
  - 50 Boneless Wings → 50 Wings
  - 75 Boneless Wings → 75 Wings
  - 100 pc Boneless Pack → 100 pc Pack
  - 100 pc Classic Pack → 75 pc Pack

## Dave's Hot Chicken (daves-hot-chicken)

App source: 2026-12-11 (import config retrievedAt). Live checked 2026-12-15T00:19:48.838Z.

New (live, not in app):
  - Build Your Own Big Trio
  - Cauli Bites Hot Box
  - Cauliflower Top Loaded Fries
  - Cheese Sauce
  - Dave's Mini Sliders
  - Dave's Mini Sliders w/ Fries
  - Dave's NOT Chicken Mini Sliders (Cauli)
  - Dave's NOT Chicken Mini Sliders (Cauli) with fries
  - Dave's XL Slider
  - Dave's XL Slider w/ Fries
  - Fried Pickles
  - Fruity Pebbles Top Loaded Shake
  - Hot Box of Minis
  - Mac Loaded Slider
  - Mac Loaded Slider w/ Fries
  - NOT CKN Mini Slider HotBox
  - Peppermint Oreo Top-Loaded Shake
  - Potato Roll
  - Side of Daves Sauce Dipper
  - Side of Fried Pickles
  - Side of Ranch
  - Side of Ranch Dipper
  - Sliced Bread
  - Spicy Buffalo Mac & Cheese
  - Top-Loaded Spicy Buffalo Cauli Mac

Gone (in app, not live):
  - Combo Cauli Slider
  - Combo Cauli Tender
  - Combo Slider
  - Combo Tender
  - Frozen Hi-C Flashin' Fruit Punch
  - Frozen Minute Maid Strawberry Lemonade
  - Frozen Powerade Mountain Berry Blast
  - Ketchup Packet
  - Rocket Creme Slusher
  - Strawberries and Creme Slusher

Possible renames (app → live):
  - Mike's Hot Honey Dipper → Side of Mike's Hot Honey Dipper
  - Dave's Sauce Dipper → Side of Dave's Sauce Dipper
  - Reaper Ranch Dipper → Side of Reaper Ranch Dipper
  - Spicy BBQ Dipper → Side of Spicy BBQ Dipper
  - Spicy Buffalo Dipper → Side of Spicy Buffalo Dipper
  - French Fries → Fries
