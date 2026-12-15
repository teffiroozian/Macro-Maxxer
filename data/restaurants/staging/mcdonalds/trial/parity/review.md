# McDonald's trial import

Source: mcdonalds.com US full menu and nutrition calculator, read 2026-09-16.

## Score

- 133 items in 256 sizes: 256 full panel, 0 partial, 0 calories only. 41 items have edits.
  - Burgers: 10
  - Chicken & Fish: 6
  - McNuggets & Strips: 3
  - Snack Wraps: 2
  - Breakfast: 21
  - Fries & Sides: 2
  - Happy Meals: 0
  - Sweets & Treats: 10
  - McCafé: 35
  - Drinks: 33
  - Sauces & Condiments: 11

## Rules

- Everything comes from mcdonalds.com: the US full-menu pages (which items are on the menu, and their sections) and McDonald's own nutrition calculator data (dnaapp itemDetails/itemList: per-item and per-size panels, meal components, and the per-ingredient numbers behind burger, sandwich and breakfast edits). McDonald's US publishes no current nutrition PDF.
- Item id mcd-item-<McDonald's item number>, sizes the same: McDonald's own numbers, so saved meals keep working across re-imports.
- McDonald's moved onto the config engine by reading its captures with the McDonald's reader the app already used (scripts/importers/mcdonalds.ts, then lib/restaurantBuilders/mcdonalds adaptMcDonaldsMenuForRuntime). On the September capture this reproduces the app's McDonald's menu exactly, so every difference in review.md is a change on mcdonalds.com.
- Burger, chicken, fish, breakfast and sauce edits keep their September ordering structure (which parts an item offers, from DoorDash's McDonald's ordering pages); their numbers are McDonald's own per-ingredient data, re-read this run (dna-calculator.json) and compared with September.

## Changes against the app now (133 items, read 2026-09-16)

### New (0)

- none

### Gone (0)

- none

### Renamed (0)

- none

### Moved section (0)

- none

### Nutrition or sizes changed (0)

- none

### Meal sides or drinks changed (0)

- none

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

