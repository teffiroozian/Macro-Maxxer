# Domino's trial import

Nutrition from "Domino's Nutrition Guide, October 2026" (NutritionGuide_October 2026_9-9-26.pdf, last modified Thu, 17 Sep 2026 13:37:49 GMT), the "Nutrition details (PDF)" link on dominos.com/content/nutrition (the old Cal-O-Meter address redirects there; there is no Cal-O-Meter tool any more). Read 2026-12-07. Menu, sizes, crusts and every version's default build from Domino's ordering backend for Domino's #1100, 2601 Plymouth Rd, Ann Arbor, MI 48105 (store id 1100), read 2026-12-07. Section order from dominos.com/menu.

## Score

- 70 menu items in 234 versions (sizes and crusts): 234 full panel, 0 partial, 0 calories only, 0 none.
  - Build Your Pizza: 2 items, 22 versions
  - Build Your Own Domino™: 1 items, 1 versions
  - Specialty Pizzas: 12 items, 132 versions
  - Breads: 6 items, 8 versions
  - Chicken: 11 items, 25 versions
  - Desserts: 6 items, 7 versions
  - Oven-Baked Pastas: 3 items, 3 versions
  - Oven-Baked Sandwiches: 5 items, 5 versions
  - Salads: 2 items, 2 versions
  - Drinks: 10 items, 17 versions
  - Extras: 12 items, 12 versions
- Edits on 35 items (1531 ingredient records). No bundles (Domino's sells no combo meals; deals are coupons).

## Serving model

One item is one whole pizza (what Domino's sells): each printed serving (‘1/8 of Pizza’, ‘1/6’, ‘1/3’ ...) times its denominator. Sizes and crusts are the item’s versions, as Domino's ordering site lists them for the sampled store. Slices are not separate items: a pizza that is cut into slices gets a slice count, and the app lets you log part of it (see Slices).

Pizza versions at store 1100: Hand Tossed · Small 10", Hand Tossed · Medium 12", Hand Tossed · Large 14", Parmesan Stuffed Crust · Medium 12", Handmade Pan · Medium 12", Crunchy Thin Crust · Medium 12", Crunchy Thin Crust · Large 14", New York Style · Medium 12", New York Style · Large 14", New York Style · X-Large 16", Gluten Free Crust · Small 10". Serving in the guide: Hand Tossed · Small 10" 1/3, Hand Tossed · Medium 12" 1/8, Hand Tossed · Large 14" 1/8, Parmesan Stuffed Crust · Medium 12" 1/8, Handmade Pan · Medium 12" 1/8, Crunchy Thin Crust · Medium 12" 1/4, Crunchy Thin Crust · Large 14" 1/8, New York Style · Medium 12" 1/6, New York Style · Large 14" 1/6, New York Style · X-Large 16" 1/6, Gluten Free Crust · Small 10" 1/3.

## Slices

Slices per pizza come from the nutrition guide serving of the crust and size table when it is a real cut: 1/8 (Hand Tossed Medium, Large and X-Large, Handmade Pan, Parmesan Stuffed Crust) and 1/6 (New York Style, which dominos.com describes as "cut into six big, foldable slices"). Other servings (Small Hand Tossed and Gluten Free 1/3, Personal 1/2) are portions, not slices, so those versions get no slice count and no slice picker. Crunchy Thin gets none at any size: its own tables print quarters, and its Large shares the Hand Tossed table, so the 1/8 there says nothing about how Thin is cut.

Slice counts by version: Hand Tossed · Small 10" none, Hand Tossed · Medium 12" 8, Hand Tossed · Large 14" 8, Parmesan Stuffed Crust · Medium 12" 8, Handmade Pan · Medium 12" 8, Crunchy Thin Crust · Medium 12" none, Crunchy Thin Crust · Large 14" none, New York Style · Medium 12" 6, New York Style · Large 14" 6, New York Style · X-Large 16" 6, Gluten Free Crust · Small 10" none. A slice is that fraction of the pizza as built, edits included.

## Estimates the app marks

- Pizza and Domino™ (custom): each topping counts Domino's 1-topping amount; from 3 toppings up the app marks the total Estimated: "Domino’s lists toppings as on a 1-topping pizza, so heavily topped pizzas may come in lower." A custom build is never matched to a specialty pizza's printed total.
- Specialty pizzas: Domino's printed total is exact as built; once a topping is edited the app marks it Estimated: "Domino’s prints this pizza’s total only, so edits to its toppings are our estimate."
- Specialty pizzas on crusts other than Hand Tossed: always Estimated: "Domino’s prints specialty totals for Hand Tossed only; this crust is our estimate."

## Pizza shape

Domino's prints two cheese amounts: one for a cheese-only pizza and a smaller one for a pizza with toppings, and each topping as it sits on a 1-topping pizza. So a plain cheese pizza is its own item (Cheese Pizza, cheese-only amounts), and ‘Pizza’ is the topped pizza: the topped-pizza cheese, at least one topping, starting with Pepperoni (Domino's 1-topping pizza). A version whose store default already carries a topping (New York Style and Handmade Pan come with provolone) uses the topped-pizza cheese in both.

- Each version: crust + seasoning (Hand Tossed and Parmesan Stuffed come with Garlic Crust Seasoning, Parmesan Stuffed also Parmesan) + sauce + cheese + toppings, each the guide's serving times the denominator.
- Sauce: a choice of the five sauces Domino's prints, or none. Cheese: Light / Regular / Extra from the guide's own cheese rows. Toppings: every topping the store offers, at the guide's 1-topping number.

## Checks

- Specialty pizzas, Hand Tossed, sum of parts vs Domino's printed total (whole pizza = printed serving x denominator): 5 of 48 agree under the conflict rule; the printed total is kept for the other 43.
  - Sweet Heat Smokehouse Small 10": printed 360 per (1/4 pizza) = 1440; parts 1830 — conflict, kept printed
  - Sweet Heat Smokehouse Medium 12": printed 420 per (1/5 pizza) = 2100; parts 2560 — conflict, kept printed
  - Sweet Heat Smokehouse Large 14": printed 360 per (1/8 pizza) = 2880; parts 3720 — conflict, kept printed
  - Sweet Heat Smokehouse X-Large 16": printed 470 per (1/8 pizza) = 3760; parts 4840 — conflict, kept printed
  - ExtravaganZZa Small 10": printed 400 per (1/4 pizza) = 1600; parts 1995 — conflict, kept printed
  - ExtravaganZZa Medium 12": printed 440 per (1/5 pizza) = 2200; parts 2880 — conflict, kept printed
  - ExtravaganZZa Large 14": printed 380 per (1/8 pizza) = 3040; parts 4000 — conflict, kept printed
  - ExtravaganZZa X-Large 16": printed 500 per (1/8 pizza) = 4000; parts 5240 — conflict, kept printed
  - Spicy Chicken Bacon Ranch Small 10": printed 390 per (1/4 pizza) = 1560; parts 1755 — conflict, kept printed
  - Spicy Chicken Bacon Ranch Medium 12": printed 480 per (1/5 pizza) = 2400; parts 2480 — conflict, kept printed
  - Spicy Chicken Bacon Ranch Large 14": printed 410 per (1/8 pizza) = 3280; parts 3560 — conflict, kept printed
  - Spicy Chicken Bacon Ranch X-Large 16": printed 530 per (1/8 pizza) = 4240; parts 4760 — conflict, kept printed
  - The People's Pizza - Deluxe Small 10": printed 360 per (1/4 pizza) = 1440; parts 1620 — conflict, kept printed
  - The People's Pizza - Deluxe Medium 12": printed 390 per (1/5 pizza) = 1950; parts 2360 — conflict, kept printed
  - The People's Pizza - Deluxe Large 14": printed 340 per (1/8 pizza) = 2720; parts 3240 — conflict, kept printed
  - The People's Pizza - Deluxe X-Large 16": printed 450 per (1/8 pizza) = 3600; parts 4320 — conflict, kept printed
  - MeatZZa Small 10": printed 390 per (1/4 pizza) = 1560; parts 1875 — conflict, kept printed
  - MeatZZa Medium 12": printed 420 per (1/5 pizza) = 2100; parts 2680 — conflict, kept printed
  - MeatZZa Large 14": printed 370 per (1/8 pizza) = 2960; parts 3760 — conflict, kept printed
  - MeatZZa X-Large 16": printed 480 per (1/8 pizza) = 3840; parts 4920 — conflict, kept printed
  - Honolulu Hawaiian Small 10": printed 350 per (1/4 pizza) = 1400; parts 1575 — conflict, kept printed
  - Honolulu Hawaiian Medium 12": printed 380 per (1/5 pizza) = 1900; parts 2160 — conflict, kept printed
  - Honolulu Hawaiian Large 14": printed 330 per (1/8 pizza) = 2640; parts 3080 — conflict, kept printed
  - Honolulu Hawaiian X-Large 16": printed 430 per (1/8 pizza) = 3440; parts 4120 — conflict, kept printed
  - Philly Cheese Steak Small 10": printed 340 per (1/4 pizza) = 1360; parts 1185 — conflict, kept printed
  - Philly Cheese Steak Medium 12": printed 370 per (1/5 pizza) = 1850; parts 1680 — conflict, kept printed
  - Philly Cheese Steak Large 14": printed 310 per (1/8 pizza) = 2480; parts 2280 — conflict, kept printed
  - Philly Cheese Steak X-Large 16": printed 400 per (1/8 pizza) = 3200; parts 3040 — conflict, kept printed
  - Pacific Veggie Small 10": printed 330 per (1/4 pizza) = 1320; parts 1365 — close, kept sum
  - Pacific Veggie Medium 12": printed 360 per (1/5 pizza) = 1800; parts 2000 — conflict, kept printed
  - Pacific Veggie Large 14": printed 310 per (1/8 pizza) = 2480; parts 2720 — conflict, kept printed
  - Pacific Veggie X-Large 16": printed 400 per (1/8 pizza) = 3200; parts 3600 — conflict, kept printed
  - Ultimate Pepperoni Small 10": printed 380 per (1/4 pizza) = 1520; parts 1485 — close, kept sum
  - Ultimate Pepperoni Medium 12": printed 420 per (1/5 pizza) = 2100; parts 2160 — conflict, kept printed
  - Ultimate Pepperoni Large 14": printed 360 per (1/8 pizza) = 2880; parts 2960 — conflict, kept printed
  - Ultimate Pepperoni X-Large 16": printed 480 per (1/8 pizza) = 3840; parts 3960 — conflict, kept printed
  - Memphis BBQ Chicken Small 10": printed 360 per (1/4 pizza) = 1440; parts 1395 — close, kept sum
  - Memphis BBQ Chicken Medium 12": printed 410 per (1/5 pizza) = 2050; parts 2080 — close, kept sum
  - Memphis BBQ Chicken Large 14": printed 350 per (1/8 pizza) = 2800; parts 2880 — conflict, kept printed
  - Memphis BBQ Chicken X-Large 16": printed 460 per (1/8 pizza) = 3680; parts 3840 — conflict, kept printed
  - Wisconsin 6-Cheese Small 10": printed 340 per (1/4 pizza) = 1360; parts 1425 — conflict, kept printed
  - Wisconsin 6-Cheese Medium 12": printed 390 per (1/5 pizza) = 1950; parts 2120 — conflict, kept printed
  - Wisconsin 6-Cheese Large 14": printed 330 per (1/8 pizza) = 2640; parts 2880 — conflict, kept printed
  - Wisconsin 6-Cheese X-Large 16": printed 440 per (1/8 pizza) = 3520; parts 3880 — conflict, kept printed
  - Spinach & Feta Small 10": printed 340 per (1/4 pizza) = 1360; parts 1410 — close, kept sum
  - Spinach & Feta Medium 12": printed 370 per (1/5 pizza) = 1850; parts 2080 — conflict, kept printed
  - Spinach & Feta Large 14": printed 320 per (1/8 pizza) = 2560; parts 2840 — conflict, kept printed
  - Spinach & Feta X-Large 16": printed 420 per (1/8 pizza) = 3360; parts 3800 — conflict, kept printed
- Built-in: card = crust + default parts for every version: yes. Light/Extra cheese = the guide's rows: yes. No ice: yes. Every PDF row used or explained: yes. Every store product imported or explained: yes.
- App structure: OK.

## Conflicts and what was kept

- Sweet Heat Smokehouse Small 10" (Hand Tossed): sum of 1-topping parts 1830 vs printed 1440 (390, 27.08%): printed kept.
- Sweet Heat Smokehouse Medium 12" (Hand Tossed): sum of 1-topping parts 2560 vs printed 2100 (460, 21.9%): printed kept.
- Sweet Heat Smokehouse Large 14" (Hand Tossed): sum of 1-topping parts 3720 vs printed 2880 (840, 29.17%): printed kept.
- Sweet Heat Smokehouse X-Large 16" (Hand Tossed): sum of 1-topping parts 4840 vs printed 3760 (1080, 28.72%): printed kept.
- ExtravaganZZa Small 10" (Hand Tossed): sum of 1-topping parts 1995 vs printed 1600 (395, 24.69%): printed kept.
- ExtravaganZZa Medium 12" (Hand Tossed): sum of 1-topping parts 2880 vs printed 2200 (680, 30.91%): printed kept.
- ExtravaganZZa Large 14" (Hand Tossed): sum of 1-topping parts 4000 vs printed 3040 (960, 31.58%): printed kept.
- ExtravaganZZa X-Large 16" (Hand Tossed): sum of 1-topping parts 5240 vs printed 4000 (1240, 31%): printed kept.
- Spicy Chicken Bacon Ranch Small 10" (Hand Tossed): sum of 1-topping parts 1755 vs printed 1560 (195, 12.5%): printed kept.
- Spicy Chicken Bacon Ranch Medium 12" (Hand Tossed): sum of 1-topping parts 2480 vs printed 2400 (80, 3.33%): printed kept.
- Spicy Chicken Bacon Ranch Large 14" (Hand Tossed): sum of 1-topping parts 3560 vs printed 3280 (280, 8.54%): printed kept.
- Spicy Chicken Bacon Ranch X-Large 16" (Hand Tossed): sum of 1-topping parts 4760 vs printed 4240 (520, 12.26%): printed kept.
- The People's Pizza - Deluxe Small 10" (Hand Tossed): sum of 1-topping parts 1620 vs printed 1440 (180, 12.5%): printed kept.
- The People's Pizza - Deluxe Medium 12" (Hand Tossed): sum of 1-topping parts 2360 vs printed 1950 (410, 21.03%): printed kept.
- The People's Pizza - Deluxe Large 14" (Hand Tossed): sum of 1-topping parts 3240 vs printed 2720 (520, 19.12%): printed kept.
- The People's Pizza - Deluxe X-Large 16" (Hand Tossed): sum of 1-topping parts 4320 vs printed 3600 (720, 20%): printed kept.
- MeatZZa Small 10" (Hand Tossed): sum of 1-topping parts 1875 vs printed 1560 (315, 20.19%): printed kept.
- MeatZZa Medium 12" (Hand Tossed): sum of 1-topping parts 2680 vs printed 2100 (580, 27.62%): printed kept.
- MeatZZa Large 14" (Hand Tossed): sum of 1-topping parts 3760 vs printed 2960 (800, 27.03%): printed kept.
- MeatZZa X-Large 16" (Hand Tossed): sum of 1-topping parts 4920 vs printed 3840 (1080, 28.13%): printed kept.
- Honolulu Hawaiian Small 10" (Hand Tossed): sum of 1-topping parts 1575 vs printed 1400 (175, 12.5%): printed kept.
- Honolulu Hawaiian Medium 12" (Hand Tossed): sum of 1-topping parts 2160 vs printed 1900 (260, 13.68%): printed kept.
- Honolulu Hawaiian Large 14" (Hand Tossed): sum of 1-topping parts 3080 vs printed 2640 (440, 16.67%): printed kept.
- Honolulu Hawaiian X-Large 16" (Hand Tossed): sum of 1-topping parts 4120 vs printed 3440 (680, 19.77%): printed kept.
- Philly Cheese Steak Small 10" (Hand Tossed): sum of 1-topping parts 1185 vs printed 1360 (-175, -12.87%): printed kept.
- Philly Cheese Steak Medium 12" (Hand Tossed): sum of 1-topping parts 1680 vs printed 1850 (-170, -9.19%): printed kept.
- Philly Cheese Steak Large 14" (Hand Tossed): sum of 1-topping parts 2280 vs printed 2480 (-200, -8.06%): printed kept.
- Philly Cheese Steak X-Large 16" (Hand Tossed): sum of 1-topping parts 3040 vs printed 3200 (-160, -5%): printed kept.
- Pacific Veggie Medium 12" (Hand Tossed): sum of 1-topping parts 2000 vs printed 1800 (200, 11.11%): printed kept.
- Pacific Veggie Large 14" (Hand Tossed): sum of 1-topping parts 2720 vs printed 2480 (240, 9.68%): printed kept.
- Pacific Veggie X-Large 16" (Hand Tossed): sum of 1-topping parts 3600 vs printed 3200 (400, 12.5%): printed kept.
- Ultimate Pepperoni Medium 12" (Hand Tossed): sum of 1-topping parts 2160 vs printed 2100 (60, 2.86%): printed kept.
- Ultimate Pepperoni Large 14" (Hand Tossed): sum of 1-topping parts 2960 vs printed 2880 (80, 2.78%): printed kept.
- Ultimate Pepperoni X-Large 16" (Hand Tossed): sum of 1-topping parts 3960 vs printed 3840 (120, 3.13%): printed kept.
- Memphis BBQ Chicken Large 14" (Hand Tossed): sum of 1-topping parts 2880 vs printed 2800 (80, 2.86%): printed kept.
- Memphis BBQ Chicken X-Large 16" (Hand Tossed): sum of 1-topping parts 3840 vs printed 3680 (160, 4.35%): printed kept.
- Wisconsin 6-Cheese Small 10" (Hand Tossed): sum of 1-topping parts 1425 vs printed 1360 (65, 4.78%): printed kept.
- Wisconsin 6-Cheese Medium 12" (Hand Tossed): sum of 1-topping parts 2120 vs printed 1950 (170, 8.72%): printed kept.
- Wisconsin 6-Cheese Large 14" (Hand Tossed): sum of 1-topping parts 2880 vs printed 2640 (240, 9.09%): printed kept.
- Wisconsin 6-Cheese X-Large 16" (Hand Tossed): sum of 1-topping parts 3880 vs printed 3520 (360, 10.23%): printed kept.
- Spinach & Feta Medium 12" (Hand Tossed): sum of 1-topping parts 2080 vs printed 1850 (230, 12.43%): printed kept.
- Spinach & Feta Large 14" (Hand Tossed): sum of 1-topping parts 2840 vs printed 2560 (280, 10.94%): printed kept.
- Spinach & Feta X-Large 16" (Hand Tossed): sum of 1-topping parts 3800 vs printed 3360 (440, 13.1%): printed kept.
- MeatZZa Crunchy Thin Crust · Medium 12": removing every part would leave sugars below zero: this version has no edits (its card, from the printed Hand Tossed total adjusted for the crust, is lower than the crust, seasoning and sauce alone for that nutrient).
- Ultimate Pepperoni Crunchy Thin Crust · Medium 12": removing every part would leave sugars below zero: this version has no edits (its card, from the printed Hand Tossed total adjusted for the crust, is lower than the crust, seasoning and sauce alone for that nutrient).
- Wisconsin 6-Cheese Crunchy Thin Crust · Medium 12": removing every part would leave sugars below zero: this version has no edits (its card, from the printed Hand Tossed total adjusted for the crust, is lower than the crust, seasoning and sauce alone for that nutrient).
- Dressing suppliers: The guide lists each dressing from two suppliers (Marzetti and Ken's); the higher-calorie row is used, as for Five Guys (the cautious number). Domino's ordering site does not say which supplier a store uses.
  - Ranch Dressing: Marzetti Garden Ranch Dressing (220 cal) over Ken's Ranch Dressing (190 cal)
  - Caesar Dressing: Marzetti Cardini Caesar Dressing (230 cal) over Ken's Caesar Dressing (210 cal)
  - Balsamic Dressing: Marzetti Balsamic Vinaigrette Dressing (130 cal) over Ken's Lite Balsamic with Olive Oil (100 cal)

## Calculated values

- Every pizza card is a sum of the guide's per-part servings times the serving denominator (exact, rounded once at display).
- Domino's prints each specialty pizza per serving for Hand Tossed only (S 1/4, M 1/5, L 1/8, XL 1/8 of the pizza). The build from parts uses 1-topping amounts, which Domino's says shrink when toppings are added, so the build is kept only when it agrees with the printed total under the conflict rule (within 10% and 50 cal); otherwise the printed total is kept. Other crusts have no printed total: printed Hand Tossed total of that size, adjusted part by part (crust, seasoning, sauce, cheese, each topping) by the difference between Domino's per-part numbers for the two tables; marked calculated.
- Specialty pizzas: every part can come off. Domino's does not print how much of each topping sits on a multi-topping pizza, so the cheese and toppings share of the card (card less crust, seasoning and sauce) is split in proportion to Domino's 1-topping numbers (calculated). No add-ons or swaps: the 1-topping numbers would overstate a topping added to an already topped pizza. Share factor per version ranges 0.6 to 1.39.
- Ultimate Pepperoni's store recipe is pepperoni x1.5 (Domino's 'extra'): 1.5 x the 1-topping serving. New York Style ExtravaganZZa's store recipe has extra cheese: the cheese table's Extra row.
- Loaded Chicken – Crispy Bacon & Tomato: the guide prints 8 pieces, Domino's sells 12 pieces: 1.5 x the serving (calculated).
- Loaded Chicken – Classic Hot Buffalo: the guide prints 8 pieces, Domino's sells 12 pieces: 1.5 x the serving (calculated).
- Loaded Chicken – Spicy Jalapeno - Pineapple: the guide prints 8 pieces, Domino's sells 12 pieces: 1.5 x the serving (calculated).
- Loaded Chicken – Sweet BBQ Bacon: the guide prints 8 pieces, Domino's sells 12 pieces: 1.5 x the serving (calculated).
- Boneless Chicken (8-Piece): the guide prints 3 pieces, Domino's sells 8 pieces: 2.67 x the serving (calculated).
- Boneless Chicken (16-Piece): the guide prints 3 pieces, Domino's sells 16 pieces: 5.33 x the serving (calculated).
- Boneless Chicken (32-Piece): the guide prints 3 pieces, Domino's sells 32 pieces: 10.67 x the serving (calculated).
- Pieces: wings per 4, boneless per 3, Loaded Chicken per 8, bread bites per 4, stuffed cheesy bread and brownie per piece, sandwiches per half, all scaled to the pieces sold. Lava cake trios are the sum of the cakes in them.
- Examples (shown = label rounding): Large Hand Tossed Cheese Pizza 2280; Large Hand Tossed Pizza with Pepperoni 2360; Medium Hand Tossed Cheese Pizza 1600.

## Drinks

Domino's prints no drink numbers (its guide points to the package label). Each drink is the maker's own label from data/packaged-drinks.json (shared by every restaurant that resells the same bottle), sized to what store 1100 sells: the whole bottle. A label printed for that bottle is used as printed; otherwise it is scaled by volume (calculated).

- Coke® 20 oz bottle: 240 cal (published; The Coca-Cola Company: Coca-Cola label, 1 bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/coca-cola/products/original/original-taste, read 2026-12-07)
- Coke® 2-liter bottle: 810 cal (calculated; The Coca-Cola Company: Coca-Cola label, 1 bottle (20 fl oz), x 3.38 for the 2-liter bottle (67.628 fl oz); https://www.coca-cola.com/us/en/brands/coca-cola/products/original/original-taste, read 2026-12-07)
- Diet Coke® 20 oz bottle: 0 cal (calculated; The Coca-Cola Company: Diet Coke label, 1 can (12 fl oz), x 1.67 for the 20 oz bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/diet-coke/products/original, read 2026-12-07)
- Diet Coke® 2-liter bottle: 0 cal (calculated; The Coca-Cola Company: Diet Coke label, 1 can (12 fl oz), x 5.64 for the 2-liter bottle (67.628 fl oz); https://www.coca-cola.com/us/en/brands/diet-coke/products/original, read 2026-12-07)
- Coca-Cola Zero Sugar 20 oz bottle: 0 cal (calculated; The Coca-Cola Company: Coca-Cola Zero Sugar label, 1 can (12 fl oz), x 1.67 for the 20 oz bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/coca-cola/products/zero/zero-sugar, read 2026-12-07)
- Fanta® Orange 20 oz bottle: 270 cal (published; The Coca-Cola Company: Fanta Orange label, 1 bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/fanta/products/orange, read 2026-12-07)
- Fanta® Orange 2-liter bottle: 910 cal (calculated; The Coca-Cola Company: Fanta Orange label, 1 bottle (20 fl oz), x 3.38 for the 2-liter bottle (67.628 fl oz); https://www.coca-cola.com/us/en/brands/fanta/products/orange, read 2026-12-07)
- Sprite® 20 oz bottle: 230 cal (calculated; The Coca-Cola Company: Sprite label, 1 can (12 fl oz), x 1.67 for the 20 oz bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/sprite/products/original, read 2026-12-07)
- Sprite® 2-liter bottle: 790 cal (calculated; The Coca-Cola Company: Sprite label, 1 can (12 fl oz), x 5.64 for the 2-liter bottle (67.628 fl oz); https://www.coca-cola.com/us/en/brands/sprite/products/original, read 2026-12-07)
- Mr. Pibb 20 oz bottle: 250 cal (calculated; The Coca-Cola Company: Mr. Pibb label, 1 can (12 fl oz), x 1.67 for the 20 oz bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/mr-pibb/original, read 2026-12-15)
- Mr. Pibb 2-liter bottle: 850 cal (calculated; The Coca-Cola Company: Mr. Pibb label, 1 can (12 fl oz), x 5.64 for the 2-liter bottle (67.628 fl oz); https://www.coca-cola.com/us/en/brands/mr-pibb/original, read 2026-12-15)
- Dasani® Bottle Water 20 oz bottle: 0 cal (published; The Coca-Cola Company: Dasani Purified Water label, 1 bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/dasani/purified-water, read 2026-12-07)
- Minute Maid® Fruit Punch 20 oz bottle: 280 cal (calculated; The Coca-Cola Company: Minute Maid Fruit Punch label, 8 fl oz (240 mL), x 2.5 for the 20 oz bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/minute-maid/products/lemonades-and-fruit-drinks, read 2026-12-07)
- Minute Maid® Fruit Punch 2-liter bottle: 930 cal (calculated; The Coca-Cola Company: Minute Maid Fruit Punch label, 8 fl oz (240 mL), x 8.45 for the 2-liter bottle (67.628 fl oz); https://www.coca-cola.com/us/en/brands/minute-maid/products/lemonades-and-fruit-drinks, read 2026-12-07)
- Lemonade Bottle 20 oz bottle: 250 cal (calculated; The Coca-Cola Company: Minute Maid Lemonade label, 8 fl oz (240 mL), x 2.5 for the 20 oz bottle (20 fl oz); https://www.coca-cola.com/us/en/brands/minute-maid/products/lemonades-and-fruit-drinks/lemonade, read 2026-12-15)
- Lemonade Bottle 2-liter bottle: 850 cal (calculated; The Coca-Cola Company: Minute Maid Lemonade label, 8 fl oz (240 mL), x 8.45 for the 2-liter bottle (67.628 fl oz); https://www.coca-cola.com/us/en/brands/minute-maid/products/lemonades-and-fruit-drinks/lemonade, read 2026-12-15)
- Pink Lemonade 2-liter bottle: 850 cal (calculated; The Coca-Cola Company: Minute Maid Pink Lemonade label, 8 fl oz (240 mL), x 8.45 for the 2-liter bottle (67.628 fl oz); https://www.coca-cola.com/us/en/brands/minute-maid/products/lemonades-and-fruit-drinks/pink-lemonade, read 2026-12-15)

## Left out

- Parmesan Cheese Packets (F_SIDPAR): Parmesan Cheese Packets: free packets, no number in the guide
- Red Pepper Packets (F_SIDRED): Red Pepper Packets: free packets, no number in the guide
- St. Jude Donation (F_STJUDE): St. Jude donation, not food
- 13 guide rows — cheese-only amounts for a crust whose store default already carries provolone (New York Style, Handmade Pan, Domino™): even its plain pizza is a pizza with a topping, so the topped-pizza cheese rows are used (for New York Style the two tables are identical): Personal Domino™ Pizza; 12" Medium New York Style Pizza; 12" Medium Pan Pizza; 14" Large New York Style Pizza; 16" Extra Large New York Style Pizza
- 71 guide rows — topping marked select markets (*) and not offered by the sampled store: Personal Domino™ Pizza; 10" Small Hand Tossed Pizza; 10" Small Gluten Free Pizza; 12" Medium Hand Tossed Pizza; 12" Medium New York Style Pizza; 12" Medium Crunchy Thin Crust Pizza; 12" Medium Pan Pizza; 12" Medium Parmesan Stuffed Crust Pizza; 14" Large Hand Tossed and Crunchy Thin Pizza; 14" Large New York Style Pizza; 16" Extra Large Hand Tossed Pizza; 16" Extra Large New York Style Pizza
- 42 guide rows — 8" Extra Small Hand Tossed is marked select markets and is not on the sampled store's menu: 8" Extra Small Hand Tossed Pizza*
- 42 guide rows — Small Crunchy Thin is not on the sampled store's menu (Crunchy Thin there: Medium and Large): 10" Small Crunchy Thin Crust Pizza
- 9 guide rows — X-Large Hand Tossed is not on the sampled store's menu (X-Large there: New York Style only); its numbers are used only as the base for X-Large New York Style specialty pizzas: 16" Extra Large Hand Tossed Pizza
- 22 guide rows — Breakfast pizzas are marked variance (select markets) and are not on the sampled store's menu: Hand Tossed Breakfast Pizzas
- 1 guide rows — not on the sampled store's menu: Nacho Cheese Dipping Cup
- 3 guide rows — second supplier of a dressing (the higher-calorie Marzetti row is used): Ken's Ranch Dressing; Ken's Caesar Dressing; Ken's Lite Balsamic with Olive Oil
- 55 guide rows — Hoagies are marked variance (select markets) and are not on the sampled store's menu: Domino's Hoagies

## Known gaps

- **Specialty pizzas on crusts other than Hand Tossed** (L1): calculated: Domino's prints specialty totals for Hand Tossed only; other crusts are the printed Hand Tossed total adjusted part by part
- **Specialty pizza edits** (L1): Specialty pizzas: every part can come off. Domino's does not print how much of each topping sits on a multi-topping pizza, so the cheese and toppings share of the card (card less crust, seasoning and sauce) is split in proportion to Domino's 1-topping numbers (calculated). No add-ons or swaps: the 1-topping numbers would overstate a topping added to an already topped pizza.
- **Toppings beyond the first** (L1): Domino's prints each topping as on a 1-topping pizza and says more toppings change the numbers: each added topping uses its 1-topping number (can read a little high)
- **Light / Extra toppings and sauce** (L3): Domino's prints Light and Extra for cheese only: no Light/Extra for toppings or sauce
- **Drinks** (L1): Domino's publishes no drink numbers (the guide points to the package label): the maker's label from the shared packaged-drinks reference; 2-liter bottles are the label scaled to the whole bottle (calculated)
- **Slices** (L1): slice counts come from the guide serving (1/8, or 1/6 for New York Style); Small, Gluten Free, Personal and Crunchy Thin are not cut into countable slices, so they log whole only
- **Pieces not a multiple of the printed serving** (L1): Loaded Chicken – Crispy Bacon & Tomato: the guide prints 8 pieces, Domino's sells 12 pieces: 1.5 x the serving; Loaded Chicken – Classic Hot Buffalo: the guide prints 8 pieces, Domino's sells 12 pieces: 1.5 x the serving; Loaded Chicken – Spicy Jalapeno - Pineapple: the guide prints 8 pieces, Domino's sells 12 pieces: 1.5 x the serving; Loaded Chicken – Sweet BBQ Bacon: the guide prints 8 pieces, Domino's sells 12 pieces: 1.5 x the serving; Boneless Chicken (8-Piece): the guide prints 3 pieces, Domino's sells 8 pieces: 2.67 x the serving; Boneless Chicken (16-Piece): the guide prints 3 pieces, Domino's sells 16 pieces: 5.33 x the serving; Boneless Chicken (32-Piece): the guide prints 3 pieces, Domino's sells 32 pieces: 10.67 x the serving

## Ingredient names (for food icons)

Alfredo Sauce, American Cheese, Bacon, Balsamic Dressing, Banana Peppers, Beef, Black Olives, Blue Cheese Dipping Cup, Caesar Dressing, Cheddar Cheese Blend, Cheese, Diced Tomatoes, Feta Cheese, Garlic, Garlic Crust Seasoning, Garlic Dipping Cup, Garlic Parmesan Sauce, Green Olives, Green Peppers, Ham, Honey BBQ Dipping Cup, Honey BBQ Sauce, Hot Buffalo Dipping Cup, Hot Buffalo Sauce, Italian Sausage, Jalapeno Peppers, Marinara Dipping Cup, Mushrooms, Onions, Parmesan Crust Seasoning, Pepperoni, Philly Steak, Pineapple, Premium Chicken, Ranch, Ranch Dipping Cup, Ranch Dressing, Robust Inspired Tomato Sauce, Shredded Parmesan Asiago, Shredded Provolone Cheese, Slice Sauce Dipping Cup, Spinach, Sweet Icing Dipping Cup, Sweet Mango Habanero Dipping Cup.

