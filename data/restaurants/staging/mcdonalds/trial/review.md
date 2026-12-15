# McDonald's trial import

Source: mcdonalds.com US full menu and nutrition calculator, read 2026-12-15.

## Score

- 138 items in 264 sizes: 264 full panel, 0 partial, 0 calories only. 41 items have edits.
  - Burgers: 10
  - Chicken & Fish: 6
  - McNuggets & Strips: 2
  - Snack Wraps: 2
  - Breakfast: 21
  - Fries & Sides: 3
  - Happy Meals: 0
  - Sweets & Treats: 11
  - McCafé: 36
  - Drinks: 36
  - Sauces & Condiments: 11

## Rules

- Everything comes from mcdonalds.com: the US full-menu pages (which items are on the menu, and their sections) and McDonald's own nutrition calculator data (dnaapp itemDetails/itemList: per-item and per-size panels, meal components, and the per-ingredient numbers behind burger, sandwich and breakfast edits). McDonald's US publishes no current nutrition PDF.
- Item id mcd-item-<McDonald's item number>, sizes the same: McDonald's own numbers, so saved meals keep working across re-imports.
- McDonald's moved onto the config engine by reading its captures with the McDonald's reader the app already used (scripts/importers/mcdonalds.ts, then lib/restaurantBuilders/mcdonalds adaptMcDonaldsMenuForRuntime). On the September capture this reproduces the app's McDonald's menu exactly, so every difference in review.md is a change on mcdonalds.com.
- Burger, chicken, fish, breakfast and sauce edits keep their September ordering structure (which parts an item offers, from DoorDash's McDonald's ordering pages); their numbers are McDonald's own per-ingredient data, re-read this run (dna-calculator.json) and compared with September.

## Changes against the app now (133 items, read 2026-09-16)

### New (11)

- Coca-Cola® Zero Sugar (Drinks, 0 cal Medium)
- Cookie Butter Frappé (McCafé, 630 cal Medium)
- Cookie Butter Iced Coffee (McCafé, 300 cal Medium)
- Cookie Butter Iced Latte (McCafé, 400 cal Medium)
- Cookie Butter Latte (McCafé, 430 cal Medium)
- Lovely Cheese Pizza Sauce (Sauces & Condiments, 100 cal)
- Everything Sundae McFlurry® (Sweets & Treats, 620 cal)
- Frosted Cranberry Splash with Sprite® (McCafé, 340 cal Medium)
- Little Nero’s Pizza McShaker® Fries (Fries & Sides, 340 cal Medium)
- Red Bull® Frosted Cranberry Energizer (Drinks, 300 cal)
- Reduced Sugar Red Bull® Frosted Cranberry Energizer (Drinks, 200 cal)

### Gone (6)

- Mighty Hot Sauce (Sauces & Condiments)
- Spicy Chicken McNuggets® (McNuggets & Strips)
- Caramel Apple Pie Frappé (McCafé)
- Caramel Apple Pie Latte (McCafé)
- Caramel Apple Pie Iced Coffee (McCafé)
- Iced Caramel Apple Pie Latte (McCafé)

### Renamed (2)

- 1% Low Fat Milk Jug → 1% Low Fat Milk Carton
- Reduced Sugar Low Fat Chocolate Milk Jug → Reduced Sugar Low Fat Chocolate Milk Carton

### Moved section (0)

- none

### Nutrition or sizes changed (7)

- Frozen Coca-Cola® Classic Small: calories 60 → 90, carbs 16 → 24, sodium 25 → 0, sugars 16 → 24
- Frozen Coca-Cola® Classic Medium: calories 80 → 110, carbs 21 → 31, sodium 30 → 0, sugars 21 → 31
- Frozen Coca-Cola® Classic Large: calories 110 → 160, carbs 29 → 43, sodium 45 → 0, sugars 29 → 43
- Frozen Fanta® Blue Raspberry Small: calories 60 → 90, carbs 16 → 23, sodium 30 → 10, sugars 16 → 23
- Frozen Fanta® Blue Raspberry Medium: calories 80 → 110, carbs 20 → 31, sodium 35 → 10, sugars 20 → 31
- Frozen Fanta® Blue Raspberry Large: calories 110 → 160, carbs 29 → 42, sodium 50 → 15, sugars 29 → 42
- Vanilla Swirl with Coca-Cola®: calories 250 → 260, carbs 52 → 53, sugars 50 → 49

### Meal sides or drinks changed (16)

- Quarter Pounder® with Cheese Meal meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Big Mac® meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Cheeseburger meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Chicken McNuggets® meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Deluxe McCrispy® meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Quarter Pounder® with Cheese Deluxe meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Double Quarter Pounder® with Cheese meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Filet-O-Fish® meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- McCrispy® meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- McCrispy® Strips meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Bacon Quarter Pounder® with Cheese meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Quarter Pounder® with Cheese meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Ranch Snack Wrap meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Spicy Deluxe McCrispy® meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Spicy McCrispy® meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte
- Spicy Snack Wrap meal: − Caramel Apple Pie Frappé, − Caramel Apple Pie Latte, − Caramel Apple Pie Iced Coffee, − Iced Caramel Apple Pie Latte

### Changed items that have edits (0)

- none

## Edit numbers (per-ingredient) changed since September (0)

- none

## Needs review

- none

## Checks

- Built-in: all pass.
- App structure: OK.

## Known gaps

- **Calories-only add-ons** (L2): Some edit parts (breakfast components, strips, tortillas, sauces) have McDonald's calories but no macros: shown with blank macros, never 0

