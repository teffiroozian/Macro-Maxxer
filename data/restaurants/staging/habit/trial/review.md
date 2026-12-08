# The Habit Burger Grill trial import

Nutrition from Habit's own table at habitburger.com/nutritional-information/ ("All of the information used herein has been provided by our suppliers and is current as of June 2026."), read 2026-12-08. Menu and printed calories from habitburger.com/menu.

## Score

- 62 menu items (68 versions): 67 full panel, 0 partial, 1 calories only, 0 none.
- Add-ons on 18 items (306 ingredient records): 17 on every burger and sandwich, 17 on every salad. All start off.

## Checks

- Table vs habitburger.com/menu: 17 of 36 match within label rounding. 12 conflict, 7 close. The table is shown (source rule below).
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
- Grilled Cheese: Not in the nutrition table (only the kids' Grilled Cheese is); calories only, from habitburger.com/menu.
- Garden Ranch Salad: With Chicken = the salad + Habit's Chicken Breast row (420 + 180 = 600; the menu page prints 600).
- '<1' in the table counts as 0. Tropical Tea prints 0 cal with '<2' g carbs: the engine's zero-calorie drink rule makes it 0.

## Calculated (sum of table rows)

- Garden Ranch Salad (With Chicken): Garden Ranch Salad 420 + Chicken Breast 180 = 600

## Calories only

- Grilled Cheese: 500 cal from habitburger.com/menu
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
- Meals (burger + side + drink): order the parts on their own; Habit prints only calorie ranges.
- Family CharBoxes: party packs, ranges only.
- Fifty Fifty, Sweet Potato Fries & Fries, Tempura Green Beans & Fries: half-and-half sides with no published split.
- Kids meal bundles: the kids' entrée, side and drink are each their own item under Kids.

## Known gaps

- **Grilled Cheese** (L2): calories only (500), from habitburger.com/menu: Not in the nutrition table (only the kids' Grilled Cheese is); calories only, from habitburger.com/menu.
- **Bottled Water** (L2): calories only (0), from habitburger.com/menu: not in the nutrition table
- **Bottled Water** (L1): sodium blank: the table prints '<2' or nothing
- **Menu page calories** (L1): 12 items print a different number on habitburger.com/menu than in the June 2026 table; the table is shown (Habit's nutrition table (current as of June 2026, full panels) is the number shown).
- **Fountain drink sizes** (L2): Habit's table gives one serving per fountain drink without a size. It is 8 fl oz: Pepsi, Starry and Dr Pepper print 100 cal and Mug Root Beer 110, the makers' 12 fl oz labels scaled to 8 fl oz (150 → 100, 160 → 107). Habit's Regular and Large cup sizes are not published, so only the 8 fl oz serving is offered.
- **Removing ingredients, Light/Extra** (L3): Habit publishes no lettuce, tomato, pickle, onion or bun-by-item numbers, and one serving per add-on: nothing is removable, no Light or Extra
- **Meals (burger + side + drink)** (L3): order the parts on their own; Habit prints only calorie ranges.
- **Family CharBoxes** (L3): party packs, ranges only.
- **Fifty Fifty, Sweet Potato Fries & Fries, Tempura Green Beans & Fries** (L3): half-and-half sides with no published split.
- **Kids meal bundles** (L3): the kids' entrée, side and drink are each their own item under Kids.

## Ingredient names (for food icons)

Ahi Tuna, American Cheese, Avocado Half, BBQ Sauce, Bacon (2 Strips), Caramelized Onions, Chunky Avocado, Classic Ranch, Classic Ranch Dressing, Corn & Black Bean Salsa, Croutons, Crumbled Cheddar, Extra Beef Patty, Grilled Chicken Breast, Hard-Boiled Egg, House Dressing, Lemon Caesar Dressing, Mango Salsa, Mayo, Miso Ginger Dressing, Onion Tanglers, Parmesan Cheese, Pickled Red Onion, Pineapple Slice, Portabella Mushrooms, Roasted Garlic Aioli, Sirloin Steak, Sweet Mustard, Tartar Sauce, Teriyaki Sauce, White American Cheese, Wonton Almond Mix.

