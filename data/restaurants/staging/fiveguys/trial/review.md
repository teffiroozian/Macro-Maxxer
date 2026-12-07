# Five Guys trial import

Nutrition from Five Guys' "Five Guys Nutrition & Allergen Information - USA" (Nutrition & Allergen - USA - 9-1-2026), linked from fiveguys.com/nutritional-allergy-information/. Five Guys publishes every part on its own and no finished item, so each burger, dog and sandwich is the sum of its parts. Menu and printed calories from fiveguys.com/menu, read 2026-12-06.

## Score

- 34 menu items (38 sizes): 34 full panel, 4 partial, 0 calories only, 0 none.
- Edits on 22 items (386 ingredient records): base parts removable, 15 free toppings on every burger, dog and sandwich, 11 free mix-ins on the shake.

## Checks

- Sums vs fiveguys.com's printed calories: 28 of 38 match within label rounding. Differ:
  - Hot Dog: page 520, ours 500 (shown 500) — close
  - Cheese Dog: page 590, ours 570 (shown 570) — close
  - Bacon Dog: page 600, ours 573 (shown 570) — close
  - Bacon Cheese Dog: page 670, ours 643 (shown 640) — close
  - Grilled Cheese: page 470, ours 491 (shown 490) — close
  - BLT: page 600, ours 581 (shown 580) — close
  - Five Guys Style (range): page 530-1100, ours 526-1314 — match / conflict
  - Cajun Style (range): page 530-1100, ours 540-1328 — match / conflict
  - Topping: Grilled Mushrooms: page 20, ours 6 (shown 5) — conflict
  - Topping: Hot Sauce: page 40, ours 0 (shown 0) — conflict
- Parts add up to each card: yes. No ice options: none emitted. Every PDF row used or explained: yes.
- App structure: OK.

## Decisions

- Shape: base parts (each removable) plus Toppings that start off; the card is the plain item, as fiveguys.com prints it. Burger Bowl (any burger, dog or sandwich without the bun, in a bowl): removing the Bun gives it; not a separate item.
- Suppliers: Where the PDF lists a part from two suppliers, the higher-calorie row is used (the cautious number). It is also the one fiveguys.com's own item numbers are built from: Bacon Burger 920 and Little Bacon Burger 620 need Supplier D bacon (73), Mayo 110 is Supplier K (111). Cheese: both 70 cal; Supplier S is used because Supplier K prints carbs as '<1'.
  - Hot Dog: Hot Dog (Supplier H) (280 cal) over Hot Dog (Supplier K) (260 cal)
  - Bacon: Bacon (2 pieces) (Supplier D) (73 cal) over Bacon (2 pieces) (Supplier S) (70 cal)
  - American Cheese: Cheese (1 slice) (Supplier S) (70 cal) over Cheese (1 slice) (Supplier K) (70 cal)
  - Mayo: Mayonnaise (Supplier K) (111 cal) over Mayonnaise (Supplier S) (103 cal)
  - Pickles: Pickles (Supplier M) (0 cal) over Pickles (Supplier B) (0 cal)
  - Whipped Cream: Whipped Cream (Supplier S) (7 cal) over Whipped Cream (Supplier A) (6 cal)
- Egg sandwiches: 'Available at select locations' on fiveguys.com.
- '<1' in the PDF is not a number: left blank, so a sum with such a part has that nutrient blank.

## Calculated recipes (Five Guys prints the calories, not the amounts)

Five Guys prints these items' calories but not their amounts. The build is read from Five Guys' own description; each part's number is the PDF's; the amount Five Guys does not state is the one its printed calories leave room for. Kept only when the sum agrees with fiveguys.com's printed calories under the conflict rule (within 10% and 50 cal); marked calculated.

- **Grilled Cheese**: 491 (shown 490) vs fiveguys.com 470 — close. Five Guys: 'Slices of American-style cheese melted on an inside-out sesame seed bun ... grilled' and 'we grill our grilled cheese in mayo' (fiveguys.com/menu/sandwiches). Two slices, as on every Five Guys cheese item; one serving of mayo.
- **Patty Melt**: 793 (shown 790) vs fiveguys.com 790 — match. Five Guys: 'A burger patty in between slices of American-style cheese melted on an inside-out sesame seed bun and grilled', i.e. the Grilled Cheese plus a patty (its printed 790 is the Grilled Cheese's 470 plus ~320).
- **BLT**: 581 (shown 580) vs fiveguys.com 600 — close. Five Guys: bacon, tomato slices, mayo and lettuce on a toasted bun, 'exactly six strips of smoked bacon'. Six strips = 3 of the PDF's 'Bacon (2 pieces)' servings.
- **Egg & Bacon**: 546 (shown 550) vs fiveguys.com 560 — match. Five Guys: eggs and bacon on a toasted bun. The bacon amount is not stated; two 'Bacon (2 pieces)' servings is what fiveguys.com's printed numbers leave for it (Egg & Bacon 560 less Egg Sandwich 400; Bacon, Egg & Cheese 700 less Egg & Cheese 540).
- **Bacon, Egg & Cheese**: 686 (shown 690) vs fiveguys.com 700 — match. As Egg & Bacon, plus the Egg & Cheese's two slices.

## Calories only (build not published)

None.

## Left out

- Bacon (1 piece) (Supplier D) (MEAT, 36 cal): no menu item uses a single piece
- Mini Patty (MEAT, 163 cal): Mini burgers are not on fiveguys.com's US menu pages
- Mini Bun (BUN, 120 cal): Mini burgers are not on fiveguys.com's US menu pages
- Mini Five Guys Style (FRIES - COOKED IN 100% PEANUT OIL, 405 cal): Mini fries are not on fiveguys.com's US menu pages (sizes there: Little to Large)
- Mini Five Guys Style (FRIES - COOKED IN 100% PEANUT OIL, 413 cal): the PDF's second 'Mini Five Guys Style' row sits in the Cajun block (likely Mini Cajun Style); Mini fries are not on the US menu pages
- Cheese (1/2 slice) (Supplier S) (TOPPINGS, 35 cal): no menu item uses a half slice
- Mini Vanilla Shake Base (MINI MILKSHAKES, 250 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Whipped Cream (Supplier S) (MINI MILKSHAKES, 4 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Whipped Cream (Supplier A) (MINI MILKSHAKES, 3 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Blackberry Sauce (MINI MILKSHAKES MIX-INS, 40 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Bacon (2 pieces) (MINI MILKSHAKES MIX-INS, 35 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Banana Marinade (MINI MILKSHAKES MIX-INS, 87 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Chocolate (MINI MILKSHAKES MIX-INS, 66 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Coffee (MINI MILKSHAKES MIX-INS, 13 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Oreo® Crème (MINI MILKSHAKES MIX-INS, 160 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Oreo® Cookie Pieces (MINI MILKSHAKES MIX-INS, 60 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Peanut Butter (MINI MILKSHAKES MIX-INS, 161 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Reese’s® Peanut Butter Cup (MINI MILKSHAKES MIX-INS, 75 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Salted Caramel (MINI MILKSHAKES MIX-INS, 77 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Strawberry (MINI MILKSHAKES MIX-INS, 53 cal): MINI MILKSHAKES and its mix-ins: no mini shake on fiveguys.com's US menu pages
- Fry Sauce Bulk (OTHER ITEMS, 80 cal): the packaged Fry Sauce (PC) is the one served to order
- Liquid Butter Flavored Oil (OTHER ITEMS, 120 cal): a cooking ingredient, not sold
- Chives Seasoning (OTHER ITEMS, 0 cal): a cooking ingredient, not sold
- Lemons (1 slice) (OTHER ITEMS, 3 cal): a garnish, not sold
- Fountain drinks and bottled sodas: no Five Guys nutrition. Ice: never shown.

## Known gaps

- **Grilled Cheese** (L1): calculated recipe (Five Guys publishes no amounts): Five Guys: 'Slices of American-style cheese melted on an inside-out sesame seed bun ... grilled' and 'we grill our grilled cheese in mayo' (fiveguys.com/menu/sandwiches). Two slices, as on every Five Guys cheese item; one serving of mayo. Sum 491 (shown 490) vs fiveguys.com 470: close
- **Patty Melt** (L1): calculated recipe (Five Guys publishes no amounts): Five Guys: 'A burger patty in between slices of American-style cheese melted on an inside-out sesame seed bun and grilled', i.e. the Grilled Cheese plus a patty (its printed 790 is the Grilled Cheese's 470 plus ~320). Sum 793 (shown 790) vs fiveguys.com 790: match
- **BLT** (L1): calculated recipe (Five Guys publishes no amounts): Five Guys: bacon, tomato slices, mayo and lettuce on a toasted bun, 'exactly six strips of smoked bacon'. Six strips = 3 of the PDF's 'Bacon (2 pieces)' servings. Sum 581 (shown 580) vs fiveguys.com 600: close
- **Egg & Bacon** (L1): calculated recipe (Five Guys publishes no amounts): Five Guys: eggs and bacon on a toasted bun. The bacon amount is not stated; two 'Bacon (2 pieces)' servings is what fiveguys.com's printed numbers leave for it (Egg & Bacon 560 less Egg Sandwich 400; Bacon, Egg & Cheese 700 less Egg & Cheese 540). Sum 546 (shown 550) vs fiveguys.com 560: match
- **Bacon, Egg & Cheese** (L1): calculated recipe (Five Guys publishes no amounts): As Egg & Bacon, plus the Egg & Cheese's two slices. Sum 686 (shown 690) vs fiveguys.com 700: match
- **Veggie Sandwich** (L1): protein, fiber, sugars blank: a part prints '<1'
- **Cheese Veggie Sandwich** (L1): protein, fiber, sugars blank: a part prints '<1'
- **BLT** (L1): protein, fiber, sugars blank: a part prints '<1'
- **Five Guys Sauce** (L1): protein, fiber blank: a part prints '<1'
- **Fountain drinks and bottled sodas** (L3): Five Guys publishes no nutrition for them (Coca-Cola Freestyle, Dr Pepper, bottles): left out
- **Light/Easy and Extra portions** (L3): Five Guys publishes one serving per topping: no Light or Extra offered

## Ingredient names (for food icons)

A.1. Sauce, American Cheese, American Cheese (2 slices), BBQ Sauce, Bacon, Bacon (4 strips), Bacon (6 strips), Bananas, Beef Patties (2), Beef Patty, Blackberry, Bun, Chocolate, Coffee, Eggs (2), Green Peppers, Grilled Mushrooms, Grilled Onions, Hot Dog, Hot Sauce, Jalapeño Peppers, Ketchup, Lettuce, Mayo, Mayo (grilled in), Mustard, Onions, Oreo Cookie Pieces, Oreo Crème, Peanut Butter, Pickles, Reese's Peanut Butter Cups, Relish, Salted Caramel, Strawberries, Tomatoes, Vanilla Shake Base, Whipped Cream.

