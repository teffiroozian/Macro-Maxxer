# Chick-fil-A trial import

Source: Chick-fil-A ordering menu + ordering nutrition feed (location 04094) and chick-fil-a.com nutrition table, read 2026-08-24.

## Score

- 116 menu items shown (439 records incl. sizes, meal parts and hidden parts) in 252 sizes: 252 full panel, 0 partial, 0 calories only, 0 none. 59 ingredients.
  - Breakfast: 15
  - Sides: 10
  - Sandwiches: 9
  - Chicken: 3
  - Wraps: 2
  - Coffee: 5
  - Treats: 14
  - Beverages: 28
  - Salads: 3
  - Sauces: 12
  - Condiments: 8
  - Dressings: 7

## Rules

- Everything comes from Chick-fil-A: the ordering menu (order.api.my.chick-fil-a.com, location 04094, pickup) for what is on the menu, sizes, meals and customizations; the ordering nutrition feed for the same location as the first panel source; the chick-fil-a.com nutrition & allergens table as the fallback.
- Item ids are cfa-item-<retailModifiedItemId>, groups cfa-group-<itemGroupId>, ingredients cfa-modifier-<id> and add-ons cfa-addon-<id> (Chick-fil-A's own ids), so saved meals keep working across re-imports.
- Chick-fil-A moved onto the config engine by reading its captures with the reader that produced the app's data (scripts/importers/chick-fil-a.ts, buildChickFilAFromCaptures(evidenceDir)). The August verified match decisions (raw/match-analysis.json) stay the reference: every record they cover must keep its decision, and new records are matched by the same rules and listed for review. --accept-matches saves the reviewed decisions as the capture's own match-analysis.json.
- Ingredients, add-ons, sauces and dressings with their per-item nutrition contexts come from the ordering menu's modifier groups and the ordering nutrition feed, re-read on every capture. Full recipes for display (informational ingredients) are backfilled from the older hand-built menu (scripts/importers/chick-fil-a-recipes.ts).
- Tef's Oct 6 2026 menu redesign (commit 056eed5) moved the tray counts into the Family Style Meals (shareables) section by hand in the generated file. Kept here so a re-import keeps them there.

## Changes against August (439 records, 59 ingredients)

### New records (0)

- none

### Gone records (0)

- none

### Renamed (0)

- none

### Moved section (0)

- none

### Now shown on the menu (0)

- none

### Now hidden (0)

- none

### Nutrition or sizes changed (0)

- none

### Ingredients new (0)

- none

### Ingredients gone (0)

- none

### Ingredient nutrition changed (0)

- none

## Match decisions (nutrition table rows vs menu records)

### New records matched by the August rules (0)

- none

### August decisions that changed (0)

- none

### Records gone since August (0)

- none

## New menu items needing images (0)

- none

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

