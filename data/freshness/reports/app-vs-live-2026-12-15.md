# App vs live menus 2026-12-15

The app's items (origin/feature/ios-app at 0d96c218: lib/restaurantImports/published.json, or data/restaurants/<id>/generated/restaurant.json for a restaurant not published there) against the live item lists in data/freshness/snapshots. Names are compared after dropping case, ®/™, punctuation and size words; close pairs are listed as possible renames. "Gone" can also mean an item the live source simply does not list (a size, a flavor, a catering portion): read it as "check", not as "remove".

## App behind the live menu

Not counting differences already reviewed (app-known-diffs.json).

- **Taco Bell**: missing from the app: Build Your Own Luxe Box, Butter Chicken Chalupa, Butter Chicken Quesadilla, Cherry Pepsi®, Dirty Soda with BAJA BLAST® Zero Sugar, Lipton® Unsweetened Iced Tea, Pineapple Freeze
- **Domino's**: missing from the app: Coca-Cola Zero Sugar, Lemonade Bottle, Mild Buffalo Wings, Mr. Pibb, Pink Lemonade
- **Subway**: missing from the app: Miss Vickie's® Spicy Dill Pickle
- **Dave's Hot Chicken**: missing from the app: Frozen Hi-C Orange LavaBurst, Orange Creme Slusher

## Waiting on nutrition

On the live menu, left out of the app on purpose.

- **Domino's**: Side Jalapenos (Domino's doesn't publish how much comes in the side cup)
- **Dave's Hot Chicken**: Dave's Mini Sliders, Dave's NOT Chicken Mini Sliders (Cauli), Mini Slider Hot Boxes, Dave's XL Slider, Mac Loaded Slider, Fried Pickles, Spicy Buffalo Mac & Cheese, Build Your Own Big Trio, Rickmas Meal - Bites, Rickmas Meal - Slider, Lemon Pepper Bites, Lemon Pepper Bites w/ Fries, Lemon Pepper Slider, Lemon Pepper Slider w/ Fries, Lemon Pepper Tender, Lemon Pepper Tender w/ Fries (Dave's publishes no usable nutrition for them)
- **Starbucks**: Sugar Cookie Pink Drink (no panel published for its Grande size)

## All differences

| Restaurant | App source date | App items | Live items | New | Gone | Possible renames |
|---|---|---|---|---|---|---|
| In-N-Out Burger | 2026-11-25 | 21 | 21 | 0 | 0 | 0 |
| Panda Express | 2026-11-26 | 80 | blocked | — | — | — |
| Raising Cane's | 2026-12-05 | 37 | 56 | 30 | 11 | 6 |
| Five Guys | 2026-12-06 | 34 | 48 | 4 | 10 | 3 |
| Domino's | 2026-12-07 | 65 | 75 | 11 | 1 | 7 |
| Panera Bread | 2026-12-08 | 355 | 245 | 35 | 145 | 2 |
| The Habit Burger Grill | 2026-12-08 | 86 | 128 | 32 | 5 | 7 |
| MOD Pizza | 2026-12-08 | 50 | 48 | 6 | 8 | 1 |
| Subway | 2026-12-08 | 77 | 76 | 4 | 9 | 3 |
| Wingstop | 2026-12-11 | 143 | 51 | 3 | 98 | 14 |
| Dave's Hot Chicken | 2026-12-11 | 71 | 103 | 36 | 5 | 6 |
| Chick-fil-A | 2026-12-14 | 324 | 99 | 0 | 192 | 0 |
| Starbucks | 2026-12-15 | 291 | 318 | 27 | 0 | 0 |
| McDonald's | 2026-12-15 | 178 | 160 | 2 | 22 | 23 |
| Chipotle | 2026-12-15 | 97 | 82 | 3 | 19 | 0 |
| CAVA | 2026-12-15 | 49 | 93 | 5 | 7 | 27 |
| Burger King | 2026-12-15 | 136 | 171 | 8 | 3 | 0 |
| Taco Bell | 2026-12-15 | 156 | 162 | 7 | 1 | 0 |
| Wendy's | 2026-12-15 | 136 | 145 | 2 | 0 | 0 |
| Sweetgreen | 2026-12-15 | 57 | 56 | 0 | 1 | 0 |

## In-N-Out Burger (in-n-out)

App source: 2026-11-25 (published entry lastUpdated). Live checked 2026-12-15T21:39:42.562Z.

New (live, not in app):
  - none

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - none

Possible renames (app → live):
  - none

## Panda Express (panda-express)

App source: 2026-11-26 (published entry lastUpdated). Live list unavailable: HTTP 403: DataDome captcha.

## Raising Cane's (canes)

App source: 2026-12-05 (published entry lastUpdated). Live checked 2026-12-15T21:40:35.240Z.

New (live, not in app):
  - Black Pepper Packet
  - Box Combo - The Posty Way
  - Coca-Cola Cherry
  - Coca-Cola Zero
  - Diet Mountain Dew
  - Diet Pepsi
  - Equal Packet
  - Fanta Fruit Punch
  - Gatorade Fruit Punch
  - Honey Mustard
  - Iodized Salt Packet
  - Ketchup (Dip N Squeeze Cup)
  - Kid's Combo (Louisville, KY)
  - Kid's Combo (Maryland)
  - Kraft Mayonnaise Packet
  - Lemon Wedge
  - Louisiana Hot Sauce Packet
  - Mello Yello
  - Mountain Dew
  - Mug Root Beer
  - Orange Crush
  - Pepsi
  - Pepsi Zero
  - Pibb Xtra
  - Powerade Mtn Berry Blast
  - Splenda Packet
  - Starry
  - Sugar Packet
  - Sweet 'N Low Packet
  - Tropicana Fruit Punch

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - 100-Finger Tailgate
  - 200-Finger Tailgate
  - 25-Finger Tailgate
  - 300-Finger Tailgate
  - 50-Finger Tailgate
  - 75-Finger Tailgate
  - Bottled Water
  - Coke Zero
  - Combo Fries
  - Ketchup
  - Kids Fries

Possible renames (app → live):
  - Half Sweet Tea / Half Lemonade → Half Sweet/Half Lemonade
  - Half Sweet Tea / Half Unsweet Tea → Half Sweet/Half Unsweet
  - Half Unsweet Tea / Half Lemonade → Half Unsweet/Half Lemonade
  - Hi-C Fruit Punch → Hi-C Flashin Fruit Punch
  - Apple Juice → Apple Juice Drink Pouch
  - 1% Milk → Milk 1% Box

## Five Guys (fiveguys)

App source: 2026-12-06 (published entry lastUpdated). Live checked 2026-12-15T21:40:36.709Z.

New (live, not in app):
  - A1 Sauce
  - Bar-B-Que Sauce
  - Oreo® Cookies
  - REESE'S Cups

In the app as an option or version of another item:
  - Bacon
  - Bananas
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
  - Oreo® Crème
  - Peanut Butter
  - Pickles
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

## Domino's (dominos)

App source: 2026-12-07 (published entry lastUpdated). Live checked 2026-12-15T22:33:39.663Z.

New (live, not in app):
  - Coca-Cola Zero Sugar
  - Fork
  - Grated Parmesan Cheese
  - Lemonade Bottle
  - Mild Buffalo Wings
  - Mr. Pibb
  - Parmesan Cheese Packets
  - Pink Lemonade
  - Red Pepper Packets
  - Red Pepper Seasoning Flakes
  - Side Jalapenos

In the app as an option or version of another item:
  - none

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

App source: 2026-12-08 (published entry lastUpdated). Live checked 2026-12-15T21:40:52.716Z.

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

In the app as an option or version of another item:
  - none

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

App source: 2026-12-08 (published entry lastUpdated). Live checked 2026-12-15T21:40:50.944Z.

New (live, not in app):
  - Ahi Tuna Filet
  - Ahi Tuna Filet on Seeded Bun
  - American Cheese (1 slice)
  - Beef Patty
  - Chicken Breast
  - Chicken Club on Sourdough
  - Chunky Avocado (1 scoop)
  - Croutons (2TBS)
  - Crumbled Cheddar Cheese (1 slice)
  - Egg, Hardboiled
  - Iceberg Lettuce
  - Lettuce Wrap Charburger
  - Margarine (2 Tsp)
  - Mayo (1 TBSP)
  - Mug RootBeer
  - Orange Dreamsicle Shake
  - Pepsi Zero
  - Plain Bun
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

In the app as an option or version of another item:
  - Ahi Tuna
  - Avocado Half
  - Bacon (2 strips)
  - Caramelized Onions
  - Classic Ranch Dressing
  - Corn & Black Bean Salsa
  - Drink
  - Garden Ranch
  - Mango Salsa
  - Onion Tanglers
  - Parmesan Cheese
  - Pickled Red Onion
  - Pineapple Slice
  - Portabella Mushrooms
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

App source: 2026-12-08 (published entry lastUpdated). Live checked 2026-12-15T22:33:45.265Z.

New (live, not in app):
  - 2 for $5 Cake Pops
  - Crushed Red Pepper Flake Packet
  - Fountain Drink - PICKUP ONLY
  - Pepper Packet
  - Salt Packet
  - Wrapped Fork & Knife Pack

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - Caramelized Pear Iced Tea
  - Coca-Cola
  - Coke Zero
  - Dr Pepper
  - Fanta Orange
  - Marionberry Lemonade
  - Powerade Mountain Berry Blast
  - Vintage Lemonade

Possible renames (app → live):
  - OG Pepperoni → OG Pepperoni Pizza

## Subway (subway)

App source: 2026-12-08 (published entry lastUpdated). Live checked 2026-12-15T22:33:46.521Z.

New (live, not in app):
  - 6 Pack Cookie Box
  - Cookies
  - Fountain Beverage
  - Miss Vickie's® Spicy Dill Pickle

In the app as an option or version of another item:
  - Bacon, Egg & Cheese Wrap
  - Black Forest Ham, Egg & Cheese Wrap
  - Egg & Cheese Wrap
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

## Wingstop (wingstop)

App source: 2026-12-11 (published entry lastUpdated). Live checked 2026-12-15T22:33:53.151Z.

New (live, not in app):
  - 70 Cent Boneless Wings
  - Sizzlin' Sichuan 3 pc
  - Soft Drinks

In the app as an option or version of another item:
  - 10 pc Wing Combo
  - 6 pc Wing Combo
  - 8 pc Wing Combo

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

App source: 2026-12-11 (published entry lastUpdated). Live checked 2026-12-15T22:33:33.604Z.

New (live, not in app):
  - (Not Chicken) Kids Meal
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
  - Frozen Hi-C Orange LavaBurst
  - Fruity Pebbles Top Loaded Shake
  - Hot Box of Minis
  - Lemon Pepper Bites
  - Lemon Pepper Bites w/ Fries
  - Lemon Pepper Slider
  - Lemon Pepper Slider w/ Fries
  - Lemon Pepper Tender
  - Lemon Pepper Tender w/ Fries
  - Mac Loaded Slider
  - Mac Loaded Slider w/ Fries
  - NOT CKN Mini Slider HotBox
  - Orange Creme Slusher
  - Peppermint Oreo Top-Loaded Shake
  - Potato Roll
  - Rickmas Meal - Bites
  - Rickmas Meal - Slider
  - Side of Daves Sauce Dipper
  - Side of Fried Pickles
  - Side of Ranch
  - Side of Ranch Dipper
  - Sliced Bread
  - Spicy Buffalo Mac & Cheese
  - Top-Loaded Spicy Buffalo Cauli Mac

In the app as an option or version of another item:
  - Dave's Kids' Meal

Gone (in app, not live):
  - Combo Cauli Slider
  - Combo Cauli Tender
  - Combo Slider
  - Combo Tender
  - Ketchup Packet

Possible renames (app → live):
  - Mike's Hot Honey Dipper → Side of Mike's Hot Honey Dipper
  - Dave's Sauce Dipper → Side of Dave's Sauce Dipper
  - Reaper Ranch Dipper → Side of Reaper Ranch Dipper
  - Spicy BBQ Dipper → Side of Spicy BBQ Dipper
  - Spicy Buffalo Dipper → Side of Spicy Buffalo Dipper
  - French Fries → Fries

## Chick-fil-A (chick-fil-a)

App source: 2026-12-14 (raw menu capture date). Live checked 2026-12-15T21:41:06.202Z.

New (live, not in app):
  - none

In the app as an option or version of another item:
  - Floats

Gone (in app, not live):
  - 1/2 Sweet Tea 1/2 Unsweet Tea
  - 4 ct Mini Yeast Rolls
  - 6 pack Chocolate Chunk Cookie
  - Bacon
  - Bag of Ice
  - Barq's® Root Beer
  - Barq's® Root Beer Float
  - Berry Parfait w/ Cookie Crumbs
  - Berry Parfait w/ Granola
  - Bowl of Chicken Noodle Soup
  - Bowl of Chicken Tortilla Soup
  - Breakfast Breads
  - Breakfast Proteins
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
  - Chick-fil-A® Spicy Chicken Sandwich Meal
  - Chili Lime Pepitas
  - Club w/ Colby Jack Meal
  - Cobb Salad w/ Chick-fil-A Chick-n-Strips®
  - Cobb Salad w/ Chick-fil-A® Filet
  - Cobb Salad w/ Grilled Filet
  - Cobb Salad w/ Grilled Filet (Cold)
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
  - Cup of Chicken Tortilla Soup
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
  - Frosted Coffee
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
  - Hot Coffee
  - Hot Sauce
  - Ice Products
  - Iced Coffee
  - Ketchup
  - Market Salad w/ Chick-fil-A Chick-n-Strips®
  - Market Salad w/ Chick-fil-A® Filet
  - Market Salad w/ Grilled Filet
  - Market Salad w/ Grilled Filet (Cold)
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
  - Pepper Packet
  - Peppermint Cream Cold Brew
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
  - Prize (4 & up) - While supplies last
  - Roasted Almonds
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
  - Spicy Southwest Salad w/ Grilled Filet
  - Spicy Southwest Salad w/ Grilled Filet (Cold)
  - Spicy Southwest Salad w/ Grilled Nuggets
  - Spicy Southwest Salad w/ No Chicken
  - Spicy Southwest Salad w/ Nuggets
  - Spicy Southwest Salad w/ Spicy Filet
  - Spicy Southwest Salad w/ Spicy Grilled Filet (Cold)
  - Sprite Float®
  - Sprite®
  - Strawberry Jam
  - Vanilla Cream Cold Brew
  - Vanilla Frosted Coffee
  - Vanilla Iced Coffee

Possible renames (app → live):
  - none

## Starbucks (starbucks)

App source: 2026-12-15 (published entry lastUpdated). Live checked 2026-12-15T21:41:20.038Z.

New (live, not in app):
  - Caffè Verona®
  - Decaf Pike Place® Roast
  - Decaf Sumatra
  - Espresso Roast
  - Guatemala Antigua
  - Italian Roast
  - Komodo Dragon Blend®
  - Organic Yukon Blend®
  - Pike Place® Roast
  - Shopping Bag
  - Starbucks 1971 Roast™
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
  - Sugar Cookie Pink Drink
  - Sumatra
  - Veranda Blend®

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - none

Possible renames (app → live):
  - none

## McDonald's (mcdonalds)

App source: 2026-12-15 (published entry lastUpdated). Live checked 2026-12-15T21:41:19.663Z.

New (live, not in app):
  - Hamburger: The Classic McDonald's Burger
  - World Famous Fries®

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - Cheeseburger (Second Included)
  - Coca-Cola® (Small) No Ice
  - Diet Dr Pepper®
  - Fanta® Orange
  - French Fries
  - Hamburger
  - Happy Meal Toy
  - Hot Mustard Sauce
  - Iced French Vanilla Latte
  - Iced Sugar Free Vanilla Coffee
  - Iced Sugar Free Vanilla Latte
  - McCrispy® Strips Ranch Snack Wrap® Meal
  - McCrispy® Strips Spicy Snack Wrap® Meal
  - Ranch Snack Wrap (Second Included)
  - Red Bull Zero®
  - Red Bull®
  - Sausage Burrito (Second Included)
  - Spicy Snack Wrap (Second Included)
  - Sugar Free Vanilla Cappuccino
  - Sugar Free Vanilla Latte
  - Sweet Tea Lemonade
  - Unsweetened Tea Lemonade

Possible renames (app → live):
  - Iced French Vanilla Coffee → McCafé® Iced French Vanilla Coffee
  - Premium Roast Decaf Coffee → McCafé® Premium Roast Decaf Coffee
  - French Vanilla Cappuccino → McCafé® French Vanilla Cappuccino
  - French Vanilla Latte → McCafé® French Vanilla Latte
  - Iced Black Coffee → McCafé® Iced Black Coffee
  - Iced Caramel Coffee → McCafé® Iced Caramel Coffee
  - Iced Caramel Latte → McCafé® Iced Caramel Latte
  - Iced Caramel Macchiato → McCafé® Iced Caramel Macchiato
  - Iced Mocha Latte → McCafé® Iced Mocha Latte
  - Premium Roast Coffee → McCafé® Premium Roast Coffee
  - McCrispy® Strips Ranch & Spicy Snack Wrap® Meal → Ranch & Spicy Snack Wrap® Meal
  - Caramel Cappuccino → McCafé® Caramel Cappuccino
  - Caramel Frappé → McCafé® Caramel Frappé
  - Caramel Latte → McCafé® Caramel Latte
  - Caramel Macchiato → McCafé® Caramel Macchiato
  - Hot Chocolate → McCafé® Hot Chocolate
  - Iced Coffee → McCafé® Iced Coffee
  - Iced Latte → McCafé® Iced Latte
  - Mocha Frappé → McCafé® Mocha Frappé
  - Mocha Latte → McCafé® Mocha Latte
  - Americano → McCafé® Americano
  - Cappuccino → McCafé® Cappuccino
  - Latte → McCafé® Latte

## Chipotle (chipotle)

App source: 2026-12-15 (raw data last committed). Live checked 2026-12-15T21:41:18.392Z.

New (live, not in app):
  - 2 Large Chips & 3 Large Sides
  - Family Meal
  - Ingredient: Soft Flour Tortillas (10)

In the app as an option or version of another item:
  - Soda/Iced Tea

Gone (in app, not live):
  - 6 Serving Bowls
  - Double High Protein Bowl
  - Double High Protein Burrito
  - Fan Favorite Chicken Bowl
  - Fan Favorite Steak Salad
  - Fan Favorite Veggie Burrito
  - Fountain Drink
  - High Protein - Low Calorie Bowl
  - High Protein Taco
  - High Protein-High Fiber Bowl
  - Ingredient: Double Wrap with Tortilla
  - Ingredient: Supergreens Salad Mix
  - Ingredient: Tortilla
  - Ingredient: Veggie
  - Napkins & Utensils
  - Serving Utensils
  - Smoked Brisket Burrito
  - Smoked Brisket Burrito Bowl
  - Smoked Brisket Fajita Quesadilla

Possible renames (app → live):
  - none

## CAVA (cava)

App source: 2026-12-15 (published entry lastUpdated). Live checked 2026-12-15T22:17:47.995Z.

New (live, not in app):
  - Baby Spinach
  - Black Tea Unsweetened
  - Classic Lemonade (CA)
  - Kids Chicken
  - Whisked! Apricot Honey (DMV)

In the app as an option or version of another item:
  - Arugula
  - Avocado
  - Balsamic Date Vinaigrette
  - Black Lentils
  - Braised Lamb
  - Brown Rice
  - Crumbled Feta
  - Falafel
  - Fiery Broccoli
  - Fire-Roasted Corn
  - Garlic Dressing
  - Glazed Salmon
  - Greek Goddess
  - Greek Vinaigrette
  - Grilled Chicken
  - Grilled Steak
  - Harissa Honey Chicken
  - Hot Harissa Vinaigrette
  - Kalamata Olives
  - Kids Black Lentils
  - Kids Braised Lamb
  - Kids Brown Rice
  - Kids Falafel
  - Kids Grilled Steak
  - Kids Harissa Honey Chicken
  - Kids Roasted Vegetables
  - Kids Saffron Basmati Rice
  - Kids Spicy Lamb Meatballs
  - Lemon Herb Tahini
  - Persian Cucumber
  - Pickled Onions
  - Pita Crisps
  - Power Greens
  - Roasted Vegetables
  - Romaine
  - Saffron Basmati Rice
  - Salt-Brined Pickles
  - Shredded Romaine
  - Skhug
  - Spicy Lamb Meatballs
  - Sumac Cabbage Slaw
  - Super Greens
  - Tomato + Cucumber
  - Tomato + Onion
  - Whole Pita
  - Yogurt Dill

Gone (in app, not live):
  - Grains Bowl
  - Greens + Grains Bowl
  - Kids Meal
  - Open Water Sparkling
  - Open Water Still
  - Salad Bowl
  - Unsweet Tea

Possible renames (app → live):
  - Kids Milk → 1% Milk
  - Spindrift Half Tea & Half Lemon → Spindrift Half Tea + Half Lemon
  - Greek Goddess Salmon → Greek Goddess Salmon Bowl
  - Pomegranate Glazed Salmon → Pomegranate Glazed Salmon Bowl
  - Side Red Pepper Hummus → Red Pepper Hummus
  - Salmon + Yogurt Dill → Salmon + Yogurt Dill Bowl
  - Spicy Lamb + Avocado → Spicy Lamb + Avocado Bowl
  - Chicken + Rice → Chicken + Rice Bowl
  - Side Crazy Feta® → Crazy Feta ®
  - Falafel Crunch → Falafel Crunch Bowl
  - Greek Salad → Greek Salad Bowl
  - Harissa Avocado → Harissa Avocado Bowl
  - Kids Apple Juice → Honest Apple Juice
  - Classic Pita Chips → Kids Pita Chips
  - Side Roasted Eggplant → Roasted Eggplant
  - Side Pita → Side Quarter Pita
  - Steak + Feta → Steak + Feta Pita
  - Steak + Harissa → Steak + Harissa Bowl
  - Salted Chocolate Oat Cookie → Whisked! Salted Dark Chocolate Oat Cookie
  - Diet Fountain Soda → Maine Root Diet Soda (Fountain)
  - Greyston Blondie → Greyston Chocolate Chip Blondie
  - Side Harissa → Harissa
  - Side Hummus → Hummus
  - Bottled Soda → Maine Root Soda (Bottled)
  - Fountain Soda → Maine Root Soda (Fountain)
  - Pita → Pita Chips
  - Side Tzatziki → Tzatziki

## Burger King (bk)

App source: 2026-12-15 (published entry lastUpdated). Live checked 2026-12-15T22:33:30.866Z.

New (live, not in app):
  - Chocolate Oreo® Shake
  - Chocolate Shake
  - Classic Oreo® Shake
  - French Toast Sticks With Syrup Meals
  - Pancake & Sausage Platter
  - Pancake Platter
  - Strawberry Shake
  - Vanilla Shake

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - Bacon and Sausage, Egg, and Cheese Croissan'wich
  - Crispy Tacos
  - Value Sprite Zero

Possible renames (app → live):
  - none

## Taco Bell (tacobell)

App source: 2026-12-15 (published entry lastUpdated). Live checked 2026-12-15T22:26:25.575Z.

New (live, not in app):
  - Build Your Own Luxe Box
  - Butter Chicken Chalupa
  - Butter Chicken Quesadilla
  - Cherry Pepsi®
  - Dirty Soda with BAJA BLAST® Zero Sugar
  - Lipton® Unsweetened Iced Tea
  - Pineapple Freeze

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - Savory Beef Broth

Possible renames (app → live):
  - none

## Wendy's (wendys)

App source: 2026-12-15 (published entry lastUpdated). Live checked 2026-12-15T21:39:47.122Z.

New (live, not in app):
  - 10 PC. Chicken Nugget Combo
  - Physical Frosty® Key Tag

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - none

Possible renames (app → live):
  - none

## Sweetgreen (sweetgreen)

App source: 2026-12-15 (published entry lastUpdated). Live checked 2026-12-15T22:33:50.735Z.

New (live, not in app):
  - none

In the app as an option or version of another item:
  - none

Gone (in app, not live):
  - Individually Packaged Entrée (catering, per person)

Possible renames (app → live):
  - none
