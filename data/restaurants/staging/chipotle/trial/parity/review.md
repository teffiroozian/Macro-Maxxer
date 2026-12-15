# Chipotle trial import

Source: chipotle.com nutrition calculator (online menu + menu-metadata), lifestyle meals and the US nutrition PDF, read 2026-08-31.
PDF: https://www.chipotle.com/content/dam/chipotle/menu/nutrition/US-Nutrition-Facts-Paper-Menu-3-2025.pdf

## Score

- 77 items in 121 sizes: 121 full panel, 0 partial, 0 calories only, 0 none. 74 builder ingredients.
  - Burrito: 1
  - Bowl: 1
  - Salad: 1
  - Quesadilla: 1
  - Tacos: 2
  - Kids: 2
  - Sides: 34
  - Beverages: 21
  - Non-Food: 3
  - Preconfigured Meals: 11

## Rules

- Everything comes from chipotle.com: the nutrition calculator's online menu (services.chipotle.com onlinemenu, restaurant 469) for what is on the menu and how bowls/burritos/tacos are built, menu-metadata (live per-item calories and full panels), the online lifestyle meals, and the current US nutrition paper-menu PDF as the fallback panel source.
- Item and ingredient ids are chipotle-cmg-<Chipotle CMG item number>, build containers keep their fixed ids (chipotle-burrito, chipotle-bowl, ...) and lifestyle meals chipotle-meal-<Chipotle meal id>, so saved meals and builds keep working across re-imports.
- Chipotle moved onto the config engine by reading its captures with the Chipotle reader that produced the app's data (scripts/importers/chipotle.ts, buildChipotleFromCaptures(evidenceDir)). On the September capture it reproduces the committed generated dataset byte for byte, so every difference in review.md is a change on chipotle.com.
- Chipotle's builder is the general build-your-own system: bases (burrito, bowl, salad, quesadilla, tacos, kids), proteins per context, rice, beans, toppings and portions (light/extra/double) all come from the calculator menu's content groups, re-read on every capture.

## Changes against September (77 items, 74 ingredients)

### New items (0)

- none

### Gone items (0)

- none

### Renamed items (0)

- none

### Moved section (0)

- none

### Item nutrition or sizes changed (0)

- none

### Build-your-own ingredients new (0)

- none

### Build-your-own ingredients gone (0)

- none

### Ingredients renamed (0)

- none

### Ingredient nutrition changed (0)

- none

### Build contents changed (0)

- none

## New items needing images (0)

- none

## Needs review (reader could not place)

- Build-Your-Own Pollo Asado [CMG-5418, catering_entree]: unsupported_preconfigured_meal
- Build-Your-Own Steak [CMG-5384, catering_entree]: unsupported_preconfigured_meal
- Build-Your-Own Carnitas [CMG-5387, catering_entree]: unsupported_preconfigured_meal
- Build-Your-Own Sofritas [CMG-5385, catering_entree]: unsupported_preconfigured_meal
- Build-Your-Own Beef Barbacoa [CMG-5386, catering_entree]: unsupported_preconfigured_meal
- Build-Your-Own Chicken [CMG-5374, catering_entree]: unsupported_preconfigured_meal
- 2 Large Chips & 3 Large Sides [CMG-5390, catering_entree]: unsupported_preconfigured_meal
- Build-Your-Own Chicken [e4200067-da42-490c-81f1-37d26ddd9722, preconfigured_meal]: unsupported_preconfigured_meal
- Build-Your-Own Steak [152806dc-2504-4a51-8db2-498d705d8bb9, preconfigured_meal]: unsupported_preconfigured_meal
- Build-Your-Own Sofritas [1cc081cb-4180-4257-a827-79a4064bc0e8, preconfigured_meal]: unsupported_preconfigured_meal
- 2 Large Chips & 3 Large Sides [8cf8f280-5a7a-421a-98fc-13dc60ebc0e1, preconfigured_meal]: unsupported_preconfigured_meal
- High Protein Cup - Chicken [a768473c-b6a7-47eb-b1f8-b5765e1ab3e6, preconfigured_meal]: unsupported_preconfigured_meal
- High Protein Cup - Steak [e744e8b4-d7e6-489c-a2c4-6364f1d4d60f, preconfigured_meal]: unsupported_preconfigured_meal

## Checks

- Built-in: all pass.
- Meal totals vs Chipotle's listed meal calories (within 10): The Salish Matter Meal: parts add up to 940 cal, Chipotle lists 880; Tara Davis-Woodhall High Protein Bowl: parts add up to 1058 cal, Chipotle lists 1018.

