# The Habit Burger Grill trial import

Nutrition from Habit's own table at habitburger.com/nutritional-information/ ("All of the information used herein has been provided by our suppliers and is current as of June 2026."), read 2026-12-08. Menu and printed calories from habitburger.com/menu.

## Score

- 65 menu items (71 versions) and 15 bundles (meals, kids meals, CharBoxes): 71 full panel, 0 partial, 0 calories only, 0 none.
- Add-ons on 18 items (306 ingredient records): 17 on every burger and sandwich, 17 on every salad. All start off.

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

## Calculated (sum of table rows)

- Garden Ranch Salad (With Chicken): Garden Ranch Salad 420 + Chicken Breast 180 = 600
- Fifty Fifty: half French Fries 220 + half Onion Rings 250 = 470
- Sweet Potato Fries & Fries: half French Fries 220 + half Sweet Potato Fries 187 = 407
- Tempura Green Beans & Fries: half French Fries 220 + half Tempura Green Beans 125 = 345

## Calories only

- Bottled Water: 0 cal from habitburger.com/menu

## Left out

- Mug RootBeer (Beverages, 100 cal): Second Mug Root Beer row (100 vs 110): the first row is kept.
- Pepsi Zero Sugar (Beverages, 0 cal): Same drink as Pepsi Zero (0 cal); one item.
- Tropicana Original Lemonade (Beverages, 35 cal): Prints the exact panel of Tropicana Lemonade low Sugar (35 cal, 8 g sugar), not an original lemonade's: likely a copy, left out.
- Seeded Bun (Bread Options, 200 cal): Bread swaps are not offered: Habit's Lettuce Wrap Charburger (290) is 30 cal off a swap built from these rows (480 - Plain Bun 170 + Iceberg Lettuce 10 = 320).
- Sourdough with Butter (Bread Options, 390 cal): Bread swaps are not offered (see Seeded Bun).
- Wheat Bun (Bread Options, 150 cal): Bread swaps are not offered (see Seeded Bun).
- Plain Bun (Bread Options, 170 cal): Bread swaps are not offered (see Seeded Bun).
- Iceberg Lettuce (Bread Options, 10 cal): Lettuce wrap is the Charburger's printed Lettuce Wrap version; not a swap elsewhere.
- Veggie Patty (Optional Items, 140 cal): Already in the Veggie Burger; Habit offers no veggie patty add-on on the menu page.
- Margarine (2 Tsp) (Optional Items, 140 cal): Grill spread already inside the items' panels.
- Whipped Cream (2 TBS) (Optional Items, 15 cal): Already in every shake and sundae panel ('with whipped cream'); Habit doesn't say how much each uses, so it is not removable.
- Regular Drink and Large Drink: Habit publishes no cup sizes (only 0-204 and 0-296 cal ranges), so fountain drinks are its 8 fl oz serving.

## Known gaps

- **Bottled Water** (L2): calories only (0), from habitburger.com/menu: not in the nutrition table
- **Bottled Water** (L1): sodium blank: the table prints '<2' or nothing
- **Menu page calories** (L1): 12 items print a different number on habitburger.com/menu than in the June 2026 table; the table is shown (Habit's nutrition table (current as of June 2026, full panels) is the number shown).
- **Fountain drink sizes** (L2): Habit's table gives one serving per fountain drink without a size. It is 8 fl oz: Pepsi, Starry and Dr Pepper print 100 cal and Mug Root Beer 110, the makers' 12 fl oz labels scaled to 8 fl oz (150 → 100, 160 → 107). Habit's Regular and Large cup sizes are not published, so only the 8 fl oz serving is offered.
- **Removing ingredients, Light/Extra** (L3): Habit publishes no lettuce, tomato or pickle rows, and its part rows do not add up to its burgers (Portabella Char: bun 170 + patty 150 + portabella 130 + caramelized onions 25 + White American 70 + garlic aioli 210 + lettuce 10 = 765 before tomato and pickle, vs the printed 700), so a removal could not be priced. One serving per add-on: no Light or Extra
- **Meal drinks** (L2): Habit says 'includes fries and a regular drink' but publishes no cup size, so the drink starts empty and each pick is Habit's 8 fl oz serving.
- **Regular Drink and Large Drink** (L3): Habit publishes no cup sizes (only 0-204 and 0-296 cal ranges), so fountain drinks are its 8 fl oz serving.

## Ingredient names (for food icons)

Ahi Tuna, American Cheese, Avocado Half, BBQ Sauce, Bacon (2 Strips), Caramelized Onions, Chunky Avocado, Classic Ranch, Classic Ranch Dressing, Corn & Black Bean Salsa, Croutons, Crumbled Cheddar, Extra Beef Patty, Grilled Chicken Breast, Hard-Boiled Egg, House Dressing, Lemon Caesar Dressing, Mango Salsa, Mayo, Miso Ginger Dressing, Onion Tanglers, Parmesan Cheese, Pickled Red Onion, Pineapple Slice, Portabella Mushrooms, Roasted Garlic Aioli, Sirloin Steak, Sweet Mustard, Tartar Sauce, Teriyaki Sauce, White American Cheese, Wonton Almond Mix.

