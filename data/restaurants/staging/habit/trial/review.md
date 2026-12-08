# The Habit Burger Grill trial import

Nutrition from Habit's own table at habitburger.com/nutritional-information/ ("All of the information used herein has been provided by our suppliers and is current as of June 2026."), read 2026-12-08. Menu and printed calories from habitburger.com/menu.

## Score

- 71 menu items (77 versions) and 15 bundles (meals, kids meals, CharBoxes): 71 full panel, 0 partial, 6 calories only, 0 none.
- Add-ons on 18 items (309 ingredient records): 17 on every burger and sandwich, 17 on every salad. All start off.

## Checks

- Table vs habitburger.com/menu: 21 of 40 match within label rounding. 12 conflict, 7 close. The table is shown (source rule below).
  - Charburger (On a Bun): menu page 500, table 480 — close
  - Charburger with Cheese: menu page 570, table 540 — close
  - Double Charburger: menu page 730, table 630 — conflict
  - Double Char with Cheese: menu page 870, table 750 — conflict
  - Santa Barbara Char: menu page 1210, table 1070 — conflict
  - Portabella Char: menu page 820, table 700 — conflict
  - Chicken Club: menu page 880, table 900 — close
  - Ahi Tuna Filet Sandwich: menu page 430, table 400 — close
  - Veggie Burger with Cheese: menu page 690, table 480 — conflict
  - Santa Barbara Cobb: menu page 820, table 770 — close
  - Mango Miso Crunch: menu page 650, table 550 — conflict
  - Grilled Chicken Caesar: menu page 610, table 580 — close
  - Vanilla Shake: menu page 640, table 520 — conflict
  - Chocolate Shake: menu page 690, table 670 — close
  - Strawberry Shake: menu page 670, table 580 — conflict
  - Cookies & Cream Shake: menu page 800, table 670 — conflict
  - Sundae (Vanilla): menu page 750, table 490 — conflict
  - Sundae (Chocolate): menu page 860, table 670 — conflict
  - Classic Ranch (1 oz): menu page 110, table 130 — conflict
- Table consistency: Double Charburger = Charburger + Beef Patty: 630 vs 630 (match); Charburger with Cheese = Charburger + American Cheese: 540 vs 540 (match); Double Char with Cheese = Double Charburger + 2 American Cheese: 750 vs 750 (match); Crispy Chicken Bites 10 pc = 2 × 5 pc: 480 vs 480 (match).
- No ice options: none emitted. Every table row used or explained: yes.
- App structure: OK.

## Decisions

- Source rule: Habit's nutrition table (current as of June 2026, full panels) is the number shown. habitburger.com/menu prints its own calories, which differ on 19 of 36 checks (12 beyond the conflict rule, 11 of them higher, by up to 260 cal); those numbers look like the older ones (they match the app's old placeholder, e.g. Santa Barbara Char 1210, Double Char with Cheese 870) and the table is internally consistent (Double Charburger = Charburger + one 150-cal patty; with Cheese = + one 60-cal American slice). The menu page is only a cross-check, and the source of what Habit sells.
- Fountain drinks: Habit's table gives one serving per fountain drink without a size. It is 8 fl oz: Pepsi, Starry and Dr Pepper print 100 cal and Mug Root Beer 110, the makers' 12 fl oz labels scaled to 8 fl oz (150 → 100, 160 → 107). Habit's Regular and Large cup sizes are not published, so only the 8 fl oz serving is offered.
- Teriyaki Char: The table's Teriyaki Char (580) is the one without cheese (menu page: 570 without, 640 with); cheese is an add-on (+60 = 640).
- Grilled Cheese: Uses the table's Grilled Cheese row (510, listed under Kid's Meals; the menu page prints 500 for the sandwich). Habit's description gives the sandwich 3 American slices and the kids' one 2; the row is exactly Sourdough with Butter 390 + 2 x 60, so a 3-slice build would be 570.
- Garden Ranch Salad: With Chicken = the salad + Habit's Chicken Breast row (420 + 180 = 600; the menu page prints 600).
- Fifty Fifty: Habit: 'Half onion rings, half fries.' Half of each table row (220 + 250 = 470), inside the menu page's 440-500.
- Sweet Potato Fries & Fries: Half of each table row (220 + 187 = 407), inside the menu page's 370-440.
- Tempura Green Beans & Fries: Half of each table row (220 + 125 = 345), inside the menu page's 250-440.
- '<1' in the table counts as 0. Tropical Tea prints 0 cal with '<2' g carbs: the engine's zero-calorie drink rule makes it 0.

## Bundles

Meals, kids meals and CharBoxes are bundles of items already on the menu; each total is the sum of the picks. The card is the default build. Habit says 'includes fries and a regular drink' but publishes no cup size, so the drink starts empty and each pick is Habit's 8 fl oz serving.

Meal check: on 8 of 10 meals the menu page's low end is its own sandwich number + 440 fries, so a meal is the sandwich + fries + drink.

- Charburger Meal: Charburger + French Fries = 920 (shown 920); menu page 940-1250
- Double Char Meal: Double Charburger + French Fries = 1070 (shown 1070); menu page 1170-1550
- Teriyaki Char Meal: Teriyaki Char + French Fries = 1020 (shown 1020); menu page 1010-1250
- BBQ Bacon Char Meal: BBQ Bacon Char + French Fries = 1090 (shown 1090); menu page 1090-1480
- Portabella Char Meal: Portabella Char + French Fries = 1140 (shown 1140); menu page 1260-1500
- Santa Barbara Char Meal: Santa Barbara Char + French Fries = 1510 (shown 1510); menu page 1650-1890
- Grilled Chicken Meal: Grilled Chicken Sandwich + French Fries = 990 (shown 990); menu page 1350-1590 (its sandwich 550 + 440 ≠ 1350)
- Chicken Club Meal: Chicken Club + French Fries = 1340 (shown 1340); menu page 1320-1560
- Veggie Burger Meal: Veggie Burger with Cheese + French Fries = 920 (shown 920); menu page 1060-1300 (its sandwich 690 + 440 ≠ 1060)
- Ahi Tuna Filet Sandwich Meal: Ahi Tuna Filet Sandwich + French Fries = 840 (shown 840); menu page 870-1110
- Kids Charburger Meal: Kids Charburger + Kids Fries = 520 (shown 520); menu page 500-790
- Kids Grilled Cheese Meal: Kids Grilled Cheese + Kids Fries = 700 (shown 700); menu page 575-865
- Kids Crispy Chicken Bites Meal: Kids Crispy Chicken Bites + Kids Fries = 430 (shown 430); menu page 320-630
- Classic Family CharBox: 4 x Charburger with Cheese + 4 x French Fries + 4 x Classic Ranch = 4440 (shown 4440); menu page 4000-4840
- Build Your Own Family CharBox: 4 x Charburger with Cheese + 4 x French Fries + 4 x Classic Ranch = 4440 (shown 4440); menu page 3240-6000
- Classic Family CharBox: Habit: 'Four Charburgers with cheese, four french fries, and four housemade ranch sauces.' Ranch is the 1 oz cup.
- Build Your Own Family CharBox: Habit: 'Your choice of four burgers, four sides, and four sauces.'

## Removable ingredients

Habit lists each burger's and salad's toppings on its menu page and prints a number for most of them as its own row, but not how much of each goes on the item (and nothing for tomato or pickles). A part is removable only where the parts with rows add up to no more than the item's printed total. Cheese on the Charburger and Double Char is exact (Habit's own rows prove it: Charburger 480, with Cheese 540; Double 630, with Cheese 750). Patties are not removable (a single is the Charburger). Any other removal subtracts Habit's row for that part and the app marks the total Estimated. Adding one more serving (Extra) is Habit's own optional-item number and stays exact.

- Charburger: Plain Bun 170 + Beef Patty 150 + Lettuce 10 + Caramelized Onions 25 + Mayo 100 = 455 of 480
- Charburger with Cheese: Plain Bun 170 + Beef Patty 150 + Lettuce 10 + American Cheese 60 + Caramelized Onions 25 + Mayo 100 = 515 of 540
- Double Charburger: Plain Bun 170 + Lettuce 10 + Beef Patty (2 x) 300 + Caramelized Onions 25 + Mayo 100 = 605 of 630
- Double Char with Cheese: Plain Bun 170 + Lettuce 10 + Beef Patty (2 x) 300 + American Cheese (2 Slices) 120 + Caramelized Onions 25 + Mayo 100 = 725 of 750
- Santa Barbara Char: Sourdough with Butter 390 + Beef Patty (2 x) 300 + Lettuce 10 + Chunky Avocado 80 + American Cheese 60 + Caramelized Onions 25 + Mayo 100 = 965 of 1070
- Teriyaki Char: Plain Bun 170 + Beef Patty 150 + Lettuce 10 + Pineapple Slice 20 + Teriyaki Sauce 70 + Caramelized Onions 25 + Mayo 100 = 545 of 580
- Chicken Club: Sourdough with Butter 390 + Grilled Chicken Breast 180 + Lettuce 10 + Bacon (2 Strips) 100 + Avocado Half 80 + Mayo 100 = 860 of 900
- Santa Barbara Cobb: Grilled Chicken Breast 180 + Hard-Boiled Egg 70 + Avocado Half 80 + Bacon (2 Strips) 100 + Crumbled Cheddar 80 + Pickled Red Onion 10 + Classic Ranch Dressing 210 = 730 of 770
- BBQ Chicken Salad: Grilled Chicken Breast 180 + Bacon (2 Strips) 100 + Onion Tanglers 60 + Corn & Black Bean Salsa 50 + Crumbled Cheddar 80 + BBQ Sauce 60 + Classic Ranch Dressing 210 = 740 of 750
- Mango Miso Crunch: Grilled Chicken Breast 180 + Mango Salsa 45 + Wonton Almond Mix 80 + Miso Ginger Dressing 210 = 515 of 550
- Grilled Chicken Caesar: Grilled Chicken Breast 180 + Parmesan Cheese 70 + Croutons 90 + Lemon Caesar Dressing 200 = 540 of 580
- Garden Ranch Salad: Crumbled Cheddar 80 + Croutons 90 + Classic Ranch Dressing 210 = 380 of 420
- BBQ Bacon Char: not removable, seeded bun 200 + patty 150 + American 60 + bacon 100 + BBQ 60 + onion tanglers 60 + lettuce 10 + mayo 100 = 740, over its 650
- Portabella Char: not removable, bun 170 + patty 150 + portabella 130 + caramelized onions 25 + White American 70 + garlic aioli 210 + lettuce 10 = 765, over its 700
- Grilled Chicken Sandwich: not removable, wheat bun 150 + chicken 180 + American 60 + caramelized onions 25 + lettuce 10 + BBQ 60 + mayo 100 = 585, over its 550
- Sirloin Steak Sandwich: not removable, sourdough 390 + steak 140 + cheddar 80 + BBQ 60 + caramelized onions 25 + lettuce 10 + garlic aioli 210 = 915, over its 760
- Ahi Tuna Filet Sandwich: not removable, seeded bun 200 + ahi 130 + teriyaki 70 + lettuce 10 + tartar 140 = 550, over its 400
- Veggie Burger with Cheese: not removable, wheat bun 150 + veggie patty 140 + American 60 + lettuce 10 + sweet mustard 160 = 520, over its 480

## Calculated (sum of table rows)

- Garden Ranch Salad (With Chicken): Garden Ranch Salad 420 + Chicken Breast 180 = 600
- Fifty Fifty: half French Fries 220 + half Onion Rings 250 = 470
- Sweet Potato Fries & Fries: half French Fries 220 + half Sweet Potato Fries 187 = 407
- Tempura Green Beans & Fries: half French Fries 220 + half Tempura Green Beans 125 = 345

## Calories only

- Patty Melt: 880 cal, new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- Steakhouse Peppercorn Char: 640 cal, new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- Steakhouse Peppercorn Salad: 900 cal, new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- Parmesan-Crusted Mozz Tots: 440 cal, new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- Peppermint Bark Shake: 680 cal, new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- Double Chocolate Shake: 840 cal, new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- Bottled Water: 0 cal, undefined

## Left out

- Mug RootBeer (Beverages, 100 cal): Second Mug Root Beer row (100 vs 110): the first row is kept.
- Pepsi Zero Sugar (Beverages, 0 cal): Same drink as Pepsi Zero (0 cal); one item.
- Tropicana Original Lemonade (Beverages, 35 cal): Prints the exact panel of Tropicana Lemonade low Sugar (35 cal, 8 g sugar), not an original lemonade's: likely a copy, left out.
- Seeded Bun (Bread Options, 200 cal): Bread swaps are not offered: Habit's Lettuce Wrap Charburger (290) is 30 cal off a swap built from these rows (480 - Plain Bun 170 + Iceberg Lettuce 10 = 320).
- Wheat Bun (Bread Options, 150 cal): Bread swaps are not offered (see Seeded Bun).
- Veggie Patty (Optional Items, 140 cal): Already in the Veggie Burger; Habit offers no veggie patty add-on on the menu page.
- Margarine (2 Tsp) (Optional Items, 140 cal): Grill spread already inside the items' panels.
- Whipped Cream (2 TBS) (Optional Items, 15 cal): Already in every shake and sundae panel ('with whipped cream'); Habit doesn't say how much each uses, so it is not removable.
- Regular Drink and Large Drink: Habit publishes no cup sizes anywhere (menu page, nutrition table and ordering site), only 0-204 and 0-296 cal ranges, so fountain drinks are its 8 fl oz serving.
- Dipping Trio Boxes ($10 deals): ranges only, and the dipping cheeseburger and small side have no rows.
- Hand Made Juices, Cucumber Limeade, Dragonfruit Limeade, Housemade Lemonade, Iced Tea: on the ordering site with no number (juices 270-390 range only).

## Known gaps

- **Patty Melt** (L2): calories only (880): new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- **Steakhouse Peppercorn Char** (L2): calories only (640): new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- **Steakhouse Peppercorn Salad** (L2): calories only (900): new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- **Parmesan-Crusted Mozz Tots** (L2): calories only (440): new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- **Peppermint Bark Shake** (L2): calories only (680): new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- **Double Chocolate Shake** (L2): calories only (840): new on the ordering site (Irvine 2 - DT, 2200 Barranca Pkwy, Irvine, CA 92606, 2026-12-08); not in the nutrition table
- **Bottled Water** (L2): calories only (0): undefined
- **Bottled Water** (L1): sodium blank: the table prints '<2' or nothing
- **Menu page calories** (L1): 12 items print a different number on habitburger.com/menu than in the June 2026 table; the table is shown (Habit's nutrition table (current as of June 2026, full panels) is the number shown).
- **Fountain drink sizes** (L2): Habit's table gives one serving per fountain drink without a size. It is 8 fl oz: Pepsi, Starry and Dr Pepper print 100 cal and Mug Root Beer 110, the makers' 12 fl oz labels scaled to 8 fl oz (150 → 100, 160 → 107). Habit's Regular and Large cup sizes are not published, so only the 8 fl oz serving is offered.
- **Removing ingredients** (L2): Habit lists each burger's and salad's toppings on its menu page and prints a number for most of them as its own row, but not how much of each goes on the item (and nothing for tomato or pickles). A part is removable only where the parts with rows add up to no more than the item's printed total. Cheese on the Charburger and Double Char is exact (Habit's own rows prove it: Charburger 480, with Cheese 540; Double 630, with Cheese 750). Patties are not removable (a single is the Charburger). Any other removal subtracts Habit's row for that part and the app marks the total Estimated. Adding one more serving (Extra) is Habit's own optional-item number and stays exact. Not removable (listed parts exceed the printed total): BBQ Bacon Char (seeded bun 200 + patty 150 + American 60 + bacon 100 + BBQ 60 + onion tanglers 60 + lettuce 10 + mayo 100 = 740, over its 650); Portabella Char (bun 170 + patty 150 + portabella 130 + caramelized onions 25 + White American 70 + garlic aioli 210 + lettuce 10 = 765, over its 700); Grilled Chicken Sandwich (wheat bun 150 + chicken 180 + American 60 + caramelized onions 25 + lettuce 10 + BBQ 60 + mayo 100 = 585, over its 550); Sirloin Steak Sandwich (sourdough 390 + steak 140 + cheddar 80 + BBQ 60 + caramelized onions 25 + lettuce 10 + garlic aioli 210 = 915, over its 760); Ahi Tuna Filet Sandwich (seeded bun 200 + ahi 130 + teriyaki 70 + lettuce 10 + tartar 140 = 550, over its 400); Veggie Burger with Cheese (wheat bun 150 + veggie patty 140 + American 60 + lettuce 10 + sweet mustard 160 = 520, over its 480). No Light.
- **Meal drinks** (L2): Habit says 'includes fries and a regular drink' but publishes no cup size, so the drink starts empty and each pick is Habit's 8 fl oz serving.
- **Regular Drink and Large Drink** (L3): Habit publishes no cup sizes anywhere (menu page, nutrition table and ordering site), only 0-204 and 0-296 cal ranges, so fountain drinks are its 8 fl oz serving.
- **Dipping Trio Boxes ($10 deals)** (L3): ranges only, and the dipping cheeseburger and small side have no rows.
- **Hand Made Juices, Cucumber Limeade, Dragonfruit Limeade, Housemade Lemonade, Iced Tea** (L3): on the ordering site with no number (juices 270-390 range only).

## Ingredient names (for food icons)

Ahi Tuna, American Cheese, American Cheese (2 Slices), Avocado Half, BBQ Sauce, Bacon (2 Strips), Caramelized Onions, Chunky Avocado, Classic Ranch, Classic Ranch Dressing, Corn & Black Bean Salsa, Croutons, Crumbled Cheddar, Extra Beef Patty, Grilled Chicken Breast, Hard-Boiled Egg, House Dressing, Lemon Caesar Dressing, Mango Salsa, Mayo, Miso Ginger Dressing, Onion Tanglers, Parmesan Cheese, Pickled Red Onion, Pineapple Slice, Portabella Mushrooms, Roasted Garlic Aioli, Sirloin Steak, Sweet Mustard, Tartar Sauce, Teriyaki Sauce, White American Cheese, Wonton Almond Mix.

