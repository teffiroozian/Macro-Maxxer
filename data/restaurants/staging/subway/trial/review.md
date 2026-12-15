# Subway trial import

Menu, cards and parts from Subway's ordering site for 1315 S University Ave, Ann Arbor, MI (store 1135-0), read 2026-12-08: each product's printed panel per size, and per product Subway's unrounded per-part panels, Light / Regular / Extra calories and calories by size. Cross-checked against "U.S. Nutrition Information, October 2026" (last modified 2026-10-02T14:09:24Z), the "Nutrition Data Tables (USA)" link on https://www.subway.com/en-us/menunutrition/nutrition. Bottled drinks: the maker's label (data/packaged-drinks.json).

## Score

- 145 menu items in 193 versions: 185 full panel, 8 partial, 0 calories only, 0 none.
  - Sandwiches: 25 items, 50 versions
  - Snacks, Sides & Desserts: 21 items, 21 versions
  - Soups: 3 items, 3 versions
  - Drinks: 17 items, 36 versions
  - Protein Pockets: 4 items, 4 versions
  - Breakfast: 8 items, 12 versions
  - Protein Bowls: 21 items, 21 versions
  - Wraps: 20 items, 20 versions
  - Salads: 22 items, 22 versions
  - Personal Pizza: 1 items, 1 versions
  - Fresh Fit for Kids: 3 items, 3 versions
- Edits on 107 items (497 distinct ingredient records, shared between items).
  - not full: Lay's BBQ — missing protein, transFat, cholesterol
  - not full: GoGo squeeZ Apple Apple — missing protein, totalFat, satFat, transFat, cholesterol, sodium, fiber
  - not full: Starry Small — missing carbs
  - not full: Starry Medium — missing carbs
  - not full: Starry Large — missing carbs
  - not full: Mountain Dew Small — missing carbs
  - not full: Mountain Dew Medium — missing carbs
  - not full: Mountain Dew Large — missing carbs

## Shape

- Subs: one item, versions 6-inch and Footlong (default Footlong: Subway opens every sub as a Footlong (defaultBuildSize 2 = the Footlong build).) Each version's edits use that size's parts.
- Wraps, salads, protein bowls and protein pockets: their own items (Subway's own products with their own builds), named with the build.
- Subway's groups, in Subway's order. Bread is one pick (a sub has one bread). Every other group is a quantity tab: Subway's one-cheese and sauce/veggie count limits are ordering limits and are not copied. Every included part can come off, bread too. Toasted / not toasted has no nutrition.
- Subway lists Light, Regular and Extra calories per veggie, sauce and seasoning. Light is used when it is half of Regular (docs/rules/easy-portion-correction.md); where Subway's own Light is not half (two-thirds on most 6-inch parts, about five-sixths on most footlong parts) Subway's own Light number is shown (see lightDecision). Extra is used when at least Regular (Subway's own Extra, often 1.33x or 1.5x). A portion's macros are the Regular panel scaled by Subway's calorie ratio for it (calculated).
- Subway sells Double Protein on a whole sub: its listed calories add one more of the whole protein portion (every meat, and the egg on breakfast subs), rounded to 10. The app offers Extra on each meat (and the egg) as 2x that part, marked calculated, and only where Subway's Double agrees with the doubled portion under the conflict rule.
- Subway prints a sauce on a salad as the dressing portion, double the 6" sauce (its nutrition PDF: "Double sauce values for salad dressing portion"), and its salad totals use it. Its per-part data agrees for every sauce but Regular Mayonnaise, listed at the 6" 102 cal on salads while the salads that come with it carry 204 in their default and their total: the 204 is used.

## Checks

- Printed total vs the sum of Subway's default parts (conflict rule: over 10% or over 50 cal): 136 of 136 agree; 0 do not (printed kept).
- Card vs the PDF (6" rows x 2 for footlongs): 126 match, 4 close, 0 conflict, 27 not in the PDF.
  - not in the PDF: Doritos Chicken Nachos, Doritos Steak Nachos, Doritos Cheese Nachos, Simply Cheetos Puffs White Cheddar, Lays Classic, SunChips Harvest Cheddar, Miss Vickie’s Jalapeño, Doritos Nacho Cheese, Lays Baked Original, Doritos Cool Ranch, Lays Baked BBQ, Lay's BBQ, SunChips Garden Salsa, Miss Vickie’s Spicy Dill Pickle, Ham & Salami Salad, Spicy Pepperoni Salad, Ham & Salami Wrap, Spicy Pepperoni Wrap, Fritos Chicken Enchilada 6-inch, Fritos Chicken Enchilada Footlong, Ham & Salami 6-inch, Ham & Salami Footlong, Spicy Pepperoni 6-inch, Spicy Pepperoni Footlong, Ham & Salami Protein Bowl, Spicy Pepperoni Protein Bowl, Caramel Apple Cookie
- Built-in: Light/Extra deltas = Subway's portions: yes. No ice: yes. Every part off leaves at least the label's rounding: yes (57 versions end a few calories below zero, inside label rounding). Every PDF row used or explained: yes.
- App structure: OK.

## Drinks

- Pepsi 20 oz bottle: 250 cal (published; PepsiCo: Pepsi label, 1 bottle (20 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00012000001291, read 2026-12-08)
- Pepsi Zero Sugar 20 oz bottle: 0 cal (published; PepsiCo: Pepsi Zero Sugar label, 1 bottle (20 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00012000018800, read 2026-12-08)
- Diet Pepsi 20 oz bottle: 0 cal (published; PepsiCo: Diet Pepsi label, 1 bottle (20 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00012000171741, read 2026-12-08)
- Starry 20 oz bottle: 240 cal (published; PepsiCo: Starry Lemon Lime label, 1 bottle (20 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00012000221514, read 2026-12-08)
- Mountain Dew 20 oz bottle: 290 cal (published; PepsiCo: Mountain Dew label, 1 bottle (20 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00012000001314, read 2026-12-08)
- Propel Kiwi Strawberry 20 oz bottle: 0 cal (published; PepsiCo: Propel Kiwi Strawberry label, 1 bottle (591 mL); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00052000707786, read 2026-12-08)
- poppi Orange 12 oz can: 30 cal (published; PepsiCo: poppi Orange label, 1 can (12 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00724190812877, read 2026-12-08)
- poppi Strawberry Lemon 12 oz can: 30 cal (published; PepsiCo: poppi Strawberry Lemon label, 1 can (12 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00709586514856, read 2026-12-08)
- Pure Leaf Sweet Iced Tea 16.9 oz bottle: 150 cal (calculated; PepsiCo: Pure Leaf Sweet Tea label, 1 bottle (18.5 fl oz), x 0.91 for the 16.9 oz bottle (16.9 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00012000286193, read 2026-12-08)
- Dole Lemonade 20 oz bottle: 280 cal (calculated; PepsiCo: Dole Lemonade label, 8 fl oz (240 mL), 2.5 servings per 20 oz bottle, x 2.5 for the 20 oz bottle (20 fl oz); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00012000064494, read 2026-12-08)
- Gatorade Cool Blue 20 oz bottle: 140 cal (published; PepsiCo: Gatorade Thirst Quencher Cool Blue label, 1 bottle (591 mL); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00052000324815, read 2026-12-08)
- Gatorade Fruit Punch 20 oz bottle: 140 cal (published; PepsiCo: Gatorade Thirst Quencher Fruit Punch label, 1 bottle (591 mL); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00052000328660, read 2026-12-08)
- Gatorade Zero Sugar, Orange 20 oz bottle: 5 cal (published; PepsiCo: Gatorade Zero Sugar Orange label, 1 bottle (20 fl oz, 591 mL); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00052000042139, read 2026-12-08)
- Aquafina 16.9 oz bottle: 0 cal (published; PepsiCo: Aquafina label, 1 bottle (16.9 fl oz, 500 mL); https://www.pepsicoproductfacts.com/services/labels/index?gtin=00012000001086, read 2026-12-08)
- Honest Kids Super Fruit Punch 6 oz drink box: 35 cal (published; The Coca-Cola Company: Honest Kids Super Fruit Fruit Punch label, 1 drink box (6 fl oz); https://www.coca-cola.com/us/en/brands/honest, read 2026-12-08)

## Left out

- 6 Pack Cookie Box (11084): 6 Pack Cookie Box: six cookies of your pick; each cookie is on the menu
- Make It A Meal: Subway's meal deals (a sub plus a side and a drink): each part is on the menu
- 50% More Protein: sold on subs, but Subway's listed calories add a flat amount to the whole sub; the app has no 1.5x step. Double (Extra) is offered.
- 18 PDF rows — not on this store's menu
- 7 PDF rows — Fresh Fit builds: not sold as their own items at this store
- 6 PDF rows — this build is not on this store's menu (the sub is)
- 4 PDF rows — breakfast on Flatbread: a bread swap on the breakfast subs (store per-part data)
- 3 PDF rows — topped pizzas: the store sells the cheese pizza with Bacon and Pepperoni add-ons (store per-part data)
- 4 PDF rows — sliders: not on this store's menu
- 63 PDF rows — per-part rows: the store data gives every part unrounded and per size, so parts come from there
- 1 PDF rows — hash browns: not on this store's menu

## Known gaps

- **Light portions not half** (L1): Subway's own Light is not half of Regular for 28 part(s) (Baja Chipotle, Black Olives, Creamy Sriracha, Honey Mustard, Hot Honey, Lettuce, MVP Parmesan Vinaigrette, Mayonnaise, Oil, Oregano, Parmesan Cheese, Peppercorn Ranch, Roasted Garlic Aioli, Sweet Onion Teriyaki, Tomatoes, Yellow Mustard): shown with Subway's own Light number. Subway only. Where Subway's own Light is not half of Regular (the general Light rule in docs/rules/easy-portion-correction.md expects half), Light is still shown, using Subway's own published Light calories with macros scaled by Subway's ratio (calculated), not a calculated half. Tef's decision 2026-12-08; the general rule for other restaurants is unchanged.
- **Extra protein** (L1): Subway sells Double Protein on a whole sub: its listed calories add one more of the whole protein portion (every meat, and the egg on breakfast subs), rounded to 10. The app offers Extra on each meat (and the egg) as 2x that part, marked calculated, and only where Subway's Double agrees with the doubled portion under the conflict rule.
- **Impossible panels** (L1): Starry: 0 g carbs with 97.5 g sugars: carbs left blank; Mountain Dew: 0 g carbs with 109.5 g sugars: carbs left blank
- **Add-ons that repeat a meat** (L1): Bacon add-on where Bacon is in the sub (its Extra adds the same); Pepperoni add-on where Pepperoni is in the sub (its Extra adds the same)
- **Portion macros** (L1): Subway lists Light and Extra as calories only: their macros are the Regular panel scaled by Subway's calorie ratio (calculated)
- **Subway's part numbers that disagree** (L1): Subway prints a sauce on a salad as the dressing portion, double the 6" sauce (its nutrition PDF: "Double sauce values for salad dressing portion"), and its salad totals use it. Its per-part data agrees for every sauce but Regular Mayonnaise, listed at the 6" 102 cal on salads while the salads that come with it carry 204 in their default and their total: the 204 is used.; Subway's data gives some parts two numbers on one product (its default panel and its per-size calories). The default panel is used: it is what the printed total is built from, and with it every card agrees with its parts. Cases: Hearty Multigrain 133.88 cal (per-size data 134.68) on Black Forest Ham for Kids, Oven-Roasted Turkey for Kids, Veggie Delite for Kids; Monterey Cheddar 217 cal (per-size data 108.5) on Doritos Chicken Nachos, Doritos Steak Nachos, Doritos Cheese Nachos; Jalapeños 2.4 cal (per-size data 1.2) on Doritos Chicken Nachos, Doritos Steak Nachos, Doritos Cheese Nachos; Hot Honey 31.7 cal (per-size data 63.4) on Doritos Chicken Nachos, Doritos Steak Nachos, Doritos Cheese Nachos; Baja Chipotle 68.61 cal (per-size data 137.22) on Doritos Chicken Nachos, Doritos Steak Nachos, Doritos Cheese Nachos; Regular Mayonnaise 204 cal (per-size data 102) on 22 items; Lettuce 5.1 cal (per-size data 2.55) on Veggie Delite Wrap; Spinach 3.1 cal (per-size data 1.55) on Veggie Delite Wrap; Tomatoes 12.5 cal (per-size data 6.25) on Veggie Delite Wrap; Cucumbers 4.26 cal (per-size data 2.13) on Veggie Delite Wrap; Green Peppers 2.84 cal (per-size data 1.42) on Veggie Delite Wrap; Red Onions 5.39 cal (per-size data 2.69) on Veggie Delite Wrap; Honey Mustard 118 cal (per-size data 59) on Honey Mustard Protein Bowl; Honey Mustard 33.04 cal (per-size data 29.5) on Turkey & Ham Protein Pocket
- **Sum of parts vs printed total** (L1): every card agrees with the sum of Subway's parts
- **Drinks** (L1): Subway's own panels for bottles are partial (no fat or protein, zero-calorie drinks print no calories) and Dole Lemonade's is per 8 fl oz while the store sells the 20 oz bottle. Every bottle uses the maker's label from data/packaged-drinks.json, sized to the bottle Subway names.; Fountain cups: Subway's Medium panel; Small and Large scaled by Subway's own calories for each cup (calculated).

## Ingredient names (for food icons)

9" Wrap, American Cheese, Artisan Italian, Bacon, Bacon (Add-On), Baja Chipotle, Banana Peppers, Black Forest Ham, Black Olives, Black Pepper, Chicken Enchilada, Creamy Sriracha, Cucumbers, Doritos Nacho Cheese, Egg, Flatbread, Fritos, Genoa Salami, Green Peppers, Grilled Chicken, Hearty Multigrain, Honey Mustard, Hot Honey, Italian Herbs & Cheese, Jalapeño Cheddar, Jalapeños, Lettuce, MVP Parmesan Vinaigrette, Marinara Sauce, Mayonnaise, Meatballs, Monterey Cheddar, Oil, Oregano, Oven Roasted Turkey, Parmesan Cheese, Pepper Jack, Peppercorn Ranch, Pepperoni, Pepperoni (Add-On), Pickles, Provolone, Red Onions, Red Wine Vinegar, Roast Beef, Roasted Garlic Aioli, Rotisserie-Style Chicken, Salt, Smashed Avocado, Spinach, Steak, Sweet Onion Teriyaki, Sweet Onion Teriyaki Chicken Strips, Tomatoes, Tuna, Turkey Based: Ham, Salami & Bologna, Wrap, Yellow Mustard.

