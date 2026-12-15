# Chipotle trial import

Source: chipotle.com nutrition calculator (online menu + menu-metadata), lifestyle meals and the US nutrition PDF, read 2026-12-15.
PDF: https://www.chipotle.com/content/dam/chipotle/menu/nutrition/US-Nutrition-Facts-Paper-Menu-3-2025.pdf

## Score

- 74 items in 118 sizes: 118 full panel, 0 partial, 0 calories only, 0 none. 72 builder ingredients.
  - Burrito: 1
  - Bowl: 1
  - Salad: 1
  - Quesadilla: 1
  - Tacos: 2
  - Kids: 2
  - Sides: 31
  - Beverages: 21
  - Non-Food: 3
  - Preconfigured Meals: 11

## Rules

- Everything comes from chipotle.com: the nutrition calculator's online menu (services.chipotle.com onlinemenu, restaurant 469) for what is on the menu and how bowls/burritos/tacos are built, menu-metadata (live per-item calories and full panels), the online lifestyle meals, and the current US nutrition paper-menu PDF as the fallback panel source.
- Item and ingredient ids are chipotle-cmg-<Chipotle CMG item number>, build containers keep their fixed ids (chipotle-burrito, chipotle-bowl, ...) and lifestyle meals chipotle-meal-<Chipotle meal id>, so saved meals and builds keep working across re-imports.
- Chipotle moved onto the config engine by reading its captures with the Chipotle reader that produced the app's data (scripts/importers/chipotle.ts, buildChipotleFromCaptures(evidenceDir)). On the September capture it reproduces the committed generated dataset byte for byte, so every difference in review.md is a change on chipotle.com.
- Chipotle's builder is the general build-your-own system: bases (burrito, bowl, salad, quesadilla, tacos, kids), proteins per context, rice, beans, toppings and portions (light/extra/double) all come from the calculator menu's content groups, re-read on every capture.

## Changes against September (77 items, 74 ingredients)

### New items (6)

- Smoked Brisket Burrito Bowl (Preconfigured Meals, 830 cal) [chipotle-meal-d9579e15-3a89-450d-8fd1-f30bd5d95970]
- Smoked Brisket Burrito (Preconfigured Meals, 1215 cal) [chipotle-meal-d5523d1d-c25a-4992-874a-b33906b653e2]
- Smoked Brisket Fajita Quesadilla (Preconfigured Meals, 1135 cal) [chipotle-meal-048f1fa2-43fa-4650-93a7-fb6d2be19fdd]
- Fan Favorite Chicken Bowl (Preconfigured Meals, 545 cal) [chipotle-meal-c4202368-5696-4809-b4b9-79f18c3a83de]
- Fan Favorite Steak Salad (Preconfigured Meals, 555 cal) [chipotle-meal-497c2d8b-403a-4d57-87af-35ebf13a95f7]
- Fan Favorite Veggie Burrito (Preconfigured Meals, 1220 cal) [chipotle-meal-d14b1ade-2137-4580-8bc5-8992145c07d0]

### Gone items (9)

- Large Side of Cilantro Lime Sauce (Sides) [chipotle-cmg-5416]
- Side of Cilantro Lime Sauce (Sides) [chipotle-cmg-5413]
- Side of Pollo Asado (Sides) [chipotle-cmg-1141]
- Josh Hart's High Protein Burrito (Preconfigured Meals) [chipotle-meal-653abfb2-3b20-4b17-8638-d6a20b2c340c]
- Bardi Bowl with Chili Lime Chips (Preconfigured Meals) [chipotle-meal-3916248a-68fd-4c0f-87e9-38d794e50d7e]
- Mikal Bridges High Protein Bowl (Preconfigured Meals) [chipotle-meal-2b15ccfe-9059-4e25-9c84-67b5f46c18c9]
- The Salish Matter Meal (Preconfigured Meals) [chipotle-meal-02774ed8-f878-4dc2-b6cd-5e86977b4907]
- Tara Davis-Woodhall High Protein Bowl (Preconfigured Meals) [chipotle-meal-f4929790-1d6c-4297-a5bd-acdc7f8b67c6]
- Hunter Woodhall's High Protein Bowl (Preconfigured Meals) [chipotle-meal-e1d03f68-0189-499b-8c55-403b7058acdd]

### Renamed items (0)

- none

### Moved section (0)

- none

### Item nutrition or sizes changed (0)

- none

### Build-your-own ingredients new (5)

- Smoked Brisket (Proteins, 360 cal) [chipotle-protein-smoked-brisket]
- Smoked Brisket (Proteins, 120 cal) [chipotle-protein-smoked-brisket-taco]
- Smoked Brisket (Proteins, 360 cal) [chipotle-protein-smoked-brisket-tacos-3]
- Smoked Brisket (Proteins, 180 cal) [chipotle-protein-smoked-brisket-kids-byo]
- Smoked Brisket (Proteins, 45 cal) [chipotle-protein-smoked-brisket-kids-quesadilla]

### Build-your-own ingredients gone (7)

- Cilantro Lime Sauce (Sauces) [chipotle-cmg-5412]
- Cilantro Lime Sauce (Sauces) [chipotle-cmg-5414]
- Pollo Asado (Proteins) [chipotle-protein-pollo-asado]
- Pollo Asado (Proteins) [chipotle-protein-pollo-asado-taco]
- Pollo Asado (Proteins) [chipotle-protein-pollo-asado-tacos-3]
- Pollo Asado (Proteins) [chipotle-protein-pollo-asado-kids-byo]
- Pollo Asado (Proteins) [chipotle-protein-pollo-asado-kids-quesadilla]

### Ingredients renamed (0)

- none

### Ingredient nutrition changed (0)

- none

### Build contents changed (0)

- none

## New items needing images (6)

- Smoked Brisket Burrito Bowl [chipotle-meal-d9579e15-3a89-450d-8fd1-f30bd5d95970]
- Smoked Brisket Burrito [chipotle-meal-d5523d1d-c25a-4992-874a-b33906b653e2]
- Smoked Brisket Fajita Quesadilla [chipotle-meal-048f1fa2-43fa-4650-93a7-fb6d2be19fdd]
- Fan Favorite Chicken Bowl [chipotle-meal-c4202368-5696-4809-b4b9-79f18c3a83de]
- Fan Favorite Steak Salad [chipotle-meal-497c2d8b-403a-4d57-87af-35ebf13a95f7]
- Fan Favorite Veggie Burrito [chipotle-meal-d14b1ade-2137-4580-8bc5-8992145c07d0]

## Needs review (reader could not place)

- Family Meal - Beef Barbacoa [CMG-5386, catering_entree]: unsupported_preconfigured_meal
- Family Meal - Chicken [CMG-5374, catering_entree]: unsupported_preconfigured_meal
- Family Meal - Smoked Brisket [CMG-5408, catering_entree]: unsupported_preconfigured_meal
- Family Meal - Steak [CMG-5384, catering_entree]: unsupported_preconfigured_meal
- Family Meal - Carnitas [CMG-5387, catering_entree]: unsupported_preconfigured_meal
- Family Meal - Sofritas [CMG-5385, catering_entree]: unsupported_preconfigured_meal
- 2 Large Chips & 3 Large Sides [CMG-5390, catering_entree]: unsupported_preconfigured_meal
- Family Meal - Chicken [e4200067-da42-490c-81f1-37d26ddd9722, preconfigured_meal]: unsupported_preconfigured_meal
- Family Meal - Steak [152806dc-2504-4a51-8db2-498d705d8bb9, preconfigured_meal]: unsupported_preconfigured_meal
- Family Meal - Sofritas [1cc081cb-4180-4257-a827-79a4064bc0e8, preconfigured_meal]: unsupported_preconfigured_meal
- 2 Large Chips & 3 Large Sides [8cf8f280-5a7a-421a-98fc-13dc60ebc0e1, preconfigured_meal]: unsupported_preconfigured_meal
- High Protein Cup - Chicken [a768473c-b6a7-47eb-b1f8-b5765e1ab3e6, preconfigured_meal]: unsupported_preconfigured_meal
- High Protein Cup - Steak [e744e8b4-d7e6-489c-a2c4-6364f1d4d60f, preconfigured_meal]: unsupported_preconfigured_meal

## Checks

- Built-in: all pass.
- Meal totals vs Chipotle's listed meal calories (within 10): all match.

