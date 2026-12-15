# Chick-fil-A trial import

Source: Chick-fil-A ordering menu + ordering nutrition feed (location 04094) and chick-fil-a.com nutrition table, read 2026-12-14.

## Score

- 113 menu items shown (430 records incl. sizes, meal parts and hidden parts) in 252 sizes: 252 full panel, 0 partial, 0 calories only, 0 none. 56 ingredients.
  - Breakfast: 12
  - Sides: 12
  - Sandwiches: 6
  - Chicken: 3
  - Wraps: 2
  - Coffee: 3
  - Treats: 14
  - Beverages: 28
  - Salads: 3
  - Sauces: 15
  - Condiments: 8
  - Dressings: 7

## Rules

- Everything comes from Chick-fil-A: the ordering menu (order.api.my.chick-fil-a.com, location 04094, pickup) for what is on the menu, sizes, meals and customizations; the ordering nutrition feed for the same location as the first panel source; the chick-fil-a.com nutrition & allergens table as the fallback.
- Item ids are cfa-item-<retailModifiedItemId>, groups cfa-group-<itemGroupId>, ingredients cfa-modifier-<id> and add-ons cfa-addon-<id> (Chick-fil-A's own ids), so saved meals keep working across re-imports.
- Chick-fil-A moved onto the config engine by reading its captures with the reader that produced the app's data (scripts/importers/chick-fil-a.ts, buildChickFilAFromCaptures(evidenceDir)). The August verified match decisions (raw/match-analysis.json) stay the reference: every record they cover must keep its decision, and new records are matched by the same rules and listed for review. --accept-matches saves the reviewed decisions as the capture's own match-analysis.json.
- Ingredients, add-ons, sauces and dressings with their per-item nutrition contexts come from the ordering menu's modifier groups and the ordering nutrition feed, re-read on every capture. Full recipes for display (informational ingredients) are backfilled from the older hand-built menu (scripts/importers/chick-fil-a-recipes.ts).
- Tef's Oct 6 2026 menu redesign (commit 056eed5) moved the tray counts into the Family Style Meals (shareables) section by hand in the generated file. Kept here so a re-import keeps them there.

## Changes against the August import (439 records, 59 ingredients)

### New records (15)

- Chicken Tortilla Soup (Sides, 350 cal) [cfa-group-100354r2]
- Chick-fil-A® Sauce Flavored Waffle Potato Chips (Sides, 210 cal) [cfa-item-1008615]
- Peppermint Chip Milkshake (Treats, 650 cal) [cfa-item-1002120]
- Chocolate Fudge Brownie (Treats, 370 cal, hidden part) [cfa-group-100398r2]
- 8oz Chick-fil-A® Sauce (Sauces, 1140 cal) [cfa-item-1007202]
- 8oz Spicy Chick-fil-A® Sauce (Sauces, 1050 cal) [cfa-item-1010367]
- Spicy Chick-fil-A® Sauce (Sauces, 130 cal) [cfa-addon-1010366]
- Peppermint Iced Coffee (Coffee, 240 cal, hidden part) [cfa-item-1008321]
- Peppermint Cream Cold Brew (Coffee, 480 cal, hidden part) [cfa-item-1010373]
- Peppermint Chip Frosted Coffee (Treats, 410 cal, hidden part) [cfa-item-1008319]
- Peppermint Hot Coffee (Coffee, 80 cal, hidden part) [cfa-item-1008320]
- 4 ct Mini Yeast Rolls (Breakfast, 300 cal, hidden part) [cfa-item-1007829]
- Cup of Chicken Tortilla Soup (Sides, 350 cal, hidden part) [cfa-item-1003845]
- Bowl of Chicken Tortilla Soup (Sides, 570 cal, hidden part) [cfa-item-1003846]
- Chick-fil-A® Sauce Flavored Waffle Potato Chips (Sides, 210 cal, hidden part) [cfa-item-1008619]

### Gone records (24)

- Chicken & Waffles Breakfast Sandwich w/ Chick-fil-A® Filet Meal (Sides, hidden part) [cfa-group-100100]
- Chicken & Waffles Breakfast Sandwich w/ Spicy Filet Meal (Sides, hidden part) [cfa-group-100101]
- Chicken & Waffles Breakfast Sandwich w/ Grilled Filet Meal (Sides, hidden part) [cfa-group-100102]
- Chicken & Waffles Breakfast Sandwich w/ Chick-fil-A® Filet (Breakfast) [cfa-item-1009734]
- Chicken & Waffles Breakfast Sandwich w/ Spicy Filet (Breakfast) [cfa-item-1009736]
- Chicken & Waffles Breakfast Sandwich w/ Grilled Filet (Breakfast) [cfa-item-1009735]
- Breakfast Waffle (Breakfast, hidden part) [cfa-item-1009737]
- Chicken & Waffles Sandwich w/ Chick-fil-A® Filet Meal (Sides, hidden part) [cfa-group-100220]
- Chicken & Waffles Sandwich w/ Spicy Filet Meal (Sides, hidden part) [cfa-group-100221]
- Chicken & Waffles Sandwich w/ Grilled Filet Meal (Sides, hidden part) [cfa-group-100222]
- Chicken & Waffles Sandwich w/ Chick-fil-A® Filet (Sandwiches) [cfa-item-1009738]
- Chicken & Waffles Sandwich w/ Spicy Filet (Sandwiches) [cfa-item-1009740]
- Chicken & Waffles Sandwich w/ Grilled Filet (Sandwiches) [cfa-item-1009739]
- Waffle (Sandwiches, hidden part) [cfa-item-1009741]
- Berry Parfait (Sides, hidden part) [cfa-group-100377]
- Toasted Marshmallow Hot Coffee (Coffee) [cfa-item-1010295]
- S’mores Frosted Coffee (Treats) [cfa-item-1009681]
- Cream Cold Brew (Beverages, hidden part) [cfa-group-100402]
- Iced Coffee (Beverages, hidden part) [cfa-group-100408]
- S’mores Milkshake (Treats) [cfa-item-1009674]
- Frosted Coffee (Treats, hidden part) [cfa-group-100443]
- Toasted Marshmallow Iced Coffee (Coffee, hidden part) [cfa-item-1010293]
- Toasted Marshmallow Cream Cold Brew (Coffee, hidden part) [cfa-item-1010294]
- Prize (3 & under) - While supplies last (Sides, hidden part) [cfa-item-1000353]

### Renamed (8)

- Cream Cold Brew → Cream Cold Brews
- Iced Coffee → Iced Coffees
- Hot Coffee → Hot Coffees
- Frosted Coffee → Frosted Coffees
- Pepper → Pepper Packet
- Cobb Salad w/ Grilled Filet (Warm) → Cobb Salad w/ Grilled Filet
- Spicy Southwest Salad w/ Grilled Filet (Warm) → Spicy Southwest Salad w/ Grilled Filet
- Market Salad w/ Grilled Filet (Warm) → Market Salad w/ Grilled Filet

### Moved section (1)

- Frosted Coffees: Coffee → Treats

### Now shown on the menu (1)

- Hot Coffees [cfa-group-100394]

### Now hidden (1)

- Hot Coffee [cfa-item-1004713]

### Nutrition or sizes changed (32)

- Bacon, Egg & Cheese Muffin: sodium 780 → 710
- Chick-fil-A® Chicken Sandwich: totalFat 18 → 16, sodium 1460 → 1470
- Chick-fil-A® Deluxe Sandwich: totalFat 22 → 21, sodium 1700 → 1710
- Chick-fil-A® Deluxe Sandwich American: totalFat 22 → 21, sodium 1700 → 1710
- Chick-fil-A® Deluxe Sandwich Colby Jack: totalFat 24 → 23, sodium 1610 → 1620
- Chick-fil-A® Deluxe Sandwich Pepper Jack: calories 520 → 510, protein 35 → 34, totalFat 24 → 23, sodium 1610 → 1620
- Chick-fil-A® Deluxe Sandwich No Cheese: carbs 43 → 42, totalFat 18 → 16, sodium 1470 → 1480
- Spicy Chicken Sandwich: carbs 45 → 44, totalFat 19 → 18, sodium 1730 → 1740
- Spicy Deluxe Sandwich: carbs 47 → 46, totalFat 26 → 24, sodium 1880 → 1890
- Spicy Deluxe Sandwich American: totalFat 23 → 22, satFat 6 → 7, sodium 1970 → 1980
- Spicy Deluxe Sandwich Colby Jack: protein 34 → 33, carbs 47 → 46, totalFat 26 → 24, sodium 1880 → 1890
- Spicy Deluxe Sandwich Pepper Jack: carbs 47 → 46, totalFat 26 → 24, sodium 1880 → 1890
- Spicy Deluxe Sandwich No Cheese: totalFat 19 → 18, sodium 1730 → 1740
- Cream Cold Brews: calories – → 370, protein – → 8, carbs – → 48, totalFat – → 17, satFat – → 10, transFat – → 0.5, cholesterol – → 65, sodium – → 360, fiber – → 0, sugars – → 47
- Cream Cold Brews Peppermint Cream Cold Brew: new size (480 cal)
- Cream Cold Brews Toasted Marshmallow: size gone
- Iced Coffees: calories – → 110, protein – → 7, carbs – → 11, totalFat – → 4, satFat – → 3, transFat – → 0, cholesterol – → 15, sodium – → 115, fiber – → 0, sugars – → 10
- Iced Coffees Peppermint Iced Coffee: new size (240 cal)
- Iced Coffees Toasted Marshmallow: size gone
- Hot Coffees Peppermint Hot Coffee: new size (80 cal)
- Hot Coffees Hot Coffee: new size (0 cal)
- Frosted Coffees Peppermint Chip Frosted Coffee: new size (410 cal)
- Strawberry Milkshake: sugars 87 → 86
- Bacon: protein 4 → 3, sodium 210 → 135
- Chick-fil-A® Deluxe Sandwich w/ American: totalFat 22 → 21, sodium 1700 → 1710
- Chick-fil-A® Deluxe Sandwich w/ Colby Jack: totalFat 24 → 23, sodium 1610 → 1620
- Chick-fil-A® Deluxe Sandwich w/ Pepper Jack: calories 520 → 510, protein 35 → 34, totalFat 24 → 23, sodium 1610 → 1620
- Chick-fil-A® Deluxe Sandwich w/ No Cheese: carbs 43 → 42, totalFat 18 → 16, sodium 1470 → 1480
- Spicy Deluxe Sandwich w/ Pepper Jack: carbs 47 → 46, totalFat 26 → 24, sodium 1880 → 1890
- Spicy Deluxe Sandwich w/ Colby Jack: protein 34 → 33, carbs 47 → 46, totalFat 26 → 24, sodium 1880 → 1890
- Spicy Deluxe Sandwich w/ American: totalFat 23 → 22, satFat 6 → 7, sodium 1970 → 1980
- Spicy Deluxe Sandwich w/ No Cheese: totalFat 19 → 18, sodium 1730 → 1740

### Ingredients new (2)

- Seasonal Peppermint Syrup (Ingredients, 80 cal) [cfa-modifier-1008316]
- Peppermint Bark Chips (Ingredients, 70 cal) [cfa-modifier-1008317]

### Ingredients gone (5)

- Classic Syrup (Ingredients) [cfa-modifier-1009747]
- Toasted Marshmallow Whipped Topping (Ingredients) [cfa-modifier-1009687]
- Chocolate Shortbread & Graham Cracker Crumbles (Ingredients) [cfa-modifier-1009682]
- Toasted Marshmallow Syrup (Ingredients) [cfa-modifier-1009683]
- Jalapeños (Ingredients) [cfa-modifier-1007257]

### Ingredient nutrition changed (2)

- Bacon: protein 4 → 3, sodium 210 → 135
- White Bun (Unbuttered): carbs 28 → 29, totalFat 1 → 3

## Match decisions (nutrition table rows vs menu records)

### New records matched by the August rules (0)

- none

### Previous decisions that changed (0)

- none

### Records gone since the previous capture (0)

- none

## Nutrition overrides (5)

- Buttery Biscuit [cfa-modifier-1007280]: 350 cal → 290 cal (ordering app BISCUIT_ALACARTE, Tef, 2026-12-15)
- Buttery Biscuit [cfa-item-1000083]: 350 cal → 290 cal (ordering app BISCUIT_ALACARTE, Tef, 2026-12-15)
- Breakfast Breads [cfa-group-100185]: 350 cal → 290 cal (ordering app BISCUIT_ALACARTE, Tef, 2026-12-15)
- English Muffin [cfa-modifier-1007279]: 200 cal → 140 cal (ordering app ENGLISH_MUFFIN_ALACARTE, Tef, 2026-12-15)
- English Muffin [cfa-item-1004563]: 200 cal → 140 cal (ordering app ENGLISH_MUFFIN_ALACARTE, Tef, 2026-12-15)

## Names kept (1)

- cfa-modifier-1000391: kept "Bacon" (Chick-fil-A now lists "Extra Bacon" first)

## Group ids kept stable (411 of Chick-fil-A's renumbered groups)

Chick-fil-A renumbered its item groups and reused old numbers for other items, so each group was matched back to its August id (same members/name/section; full list in result.json groupIdsRemapped and evidence/group-ids.json). Groups that are new get Chick-fil-A's number, with an r2 suffix when that number belonged to another item before.

## New menu items needing images (6)

- Chicken Tortilla Soup [cfa-group-100354r2] (Chick-fil-A photo URL only)
- Chick-fil-A® Sauce Flavored Waffle Potato Chips [cfa-item-1008615] (Chick-fil-A photo URL only)
- Peppermint Chip Milkshake [cfa-item-1002120] (Chick-fil-A photo URL only)
- 8oz Chick-fil-A® Sauce [cfa-item-1007202] (Chick-fil-A photo URL only)
- 8oz Spicy Chick-fil-A® Sauce [cfa-item-1010367] (Chick-fil-A photo URL only)
- Spicy Chick-fil-A® Sauce [cfa-addon-1010366] (Chick-fil-A photo URL only)

## Shown items without a safe nutrition match (12)

- Pineapple Dragonfruit Sunjoy® [cfa-group-100399]: no_nutrition_match
- Pineapple Dragonfruit Teas [cfa-group-100400]: no_nutrition_match
- 1/2 Sweet Tea 1/2 Unsweet Tea [cfa-group-100413]: no_nutrition_match
- Diet Coke<sup>®</sup> [cfa-group-100420]: no_nutrition_match
- Coke<sup>®</sup> Zero Sugar [cfa-group-100421]: no_nutrition_match
- Coca-Cola<sup>®</sup> Cherry [cfa-group-100423]: no_nutrition_match
- Sprite<sup>®</sup> [cfa-group-100424]: no_nutrition_match
- Diet Dr Pepper<sup>®</sup> [cfa-group-100426]: no_nutrition_match
- Barq's<sup>®</sup> Root Beer [cfa-group-100427]: no_nutrition_match
- Hi-C<sup>®</sup> Fruit Punch [cfa-group-100429]: no_nutrition_match
- POWERADE<sup>®</sup> [cfa-group-100435]: no_nutrition_match
- Floats [cfa-group-100442]: no_nutrition_match

## Checks

- Built-in: all pass.

