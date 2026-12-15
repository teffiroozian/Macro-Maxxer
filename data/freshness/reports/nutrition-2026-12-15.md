# Nutrition check 2026-12-15

Live numbers against the app (origin/feature/ios-app at 4975c70e), item by item and size by size. Listed when calories differ by 10 or more, or protein, carbs or fat by 2 g or more. 16 min. Nothing in the app was changed.

| Restaurant | Result | Compared | Differ | Protected | Parts | Time |
|---|---|---|---|---|---|---|
| In-N-Out Burger | checked | 72 | 0 | 0 | 0 | 1s |
| CAVA | checked | 45 | 0 | 0 | 0 | 1s |
| Wendy's | checked | 277 | 0 | 0 | 0 | 115s |
| Taco Bell | checked | 235 | 0 | 0 | 0 | 361s |
| Burger King | checked | 310 | 0 | 0 | 0 | 39s |
| Raising Cane's | checked | 82 | 0 | 0 | 0 | 1s |
| Five Guys | checked | 40 | 0 | 0 | 0 | 2s |
| Domino's | checked | 253 | 0 | 0 | 0 | 3s |
| Panda Express | **could not check**: pandaexpress.com shows automated visitors a captcha, and Panda publishes no nutrition PDF | – | – | – | – | 0s |
| Subway | checked | 228 | 0 | 0 | 0 | 135s |
| The Habit Burger Grill | checked | 108 | 0 | 0 | 0 | 1s |
| MOD Pizza | checked | 155 | 0 | 0 | 0 | 3s |
| Panera Bread | checked | 952 | 0 | 0 | 0 | 25s |
| Sweetgreen | checked | 111 | 0 | 0 | 0 | 32s |
| Wingstop | checked | 197 | 0 | 0 | 0 | 2s |
| Dave's Hot Chicken | checked | 283 | 0 | 0 | 0 | 0s |
| Chick-fil-A | checked | 587 | 0 | 0 | 0 | 5s |
| Chipotle | checked | 120 | 0 | 0 | 0 | 4s |
| McDonald's | checked | 364 | 0 | 0 | 0 | 251s |
| Starbucks | checked | 1070 | 0 | 0 | 0 | 0s |

Compared = items and sizes found on both sides. New and removed items are in the weekly report. Parts = add-ons and build-your-own portions that differ.

## Differences

- none

## Waiting on nutrition

Items the app leaves out because the restaurant published no numbers for them.

- Dave's Hot Chicken, still waiting: Dave's Mini Sliders, Dave's NOT Chicken Mini Sliders (Cauli), Mini Slider Hot Boxes, Dave's XL Slider, Mac Loaded Slider, Fried Pickles, Spicy Buffalo Mac & Cheese, Build Your Own Big Trio
- Starbucks, still waiting: Sugar Cookie Pink Drink

## Protected, source now says something else

Estimated, calculated or approved by hand (docs/rules/nutrition-override.md). Not counted as differences.

- none

Approved overrides, and what the restaurant prints today:

- Taco Bell, Flamin' Hot® Mini Taco Salad: app 430 cal; source 0 cal (unchanged since approval)
- Taco Bell, Flamin' Hot® Grilled Cheese Burrito: app 720 cal; source 0 cal (unchanged since approval)
- Burger King, 4 pc nuggets, fiber: app 0 g; source 4 g (unchanged since approval)
- Burger King, 6 pc nuggets, fiber: app 1 g; source 6 g (unchanged since approval)
- Burger King, 10 pc nuggets, fiber: app 2 g; source 11 g (unchanged since approval)
- Burger King, 20 pc nuggets, fiber: app 5 g; source 21 g (unchanged since approval)
- MOD Pizza, Caesar, Regular: app 660 cal; source 428 cal (unchanged since approval)
- MOD Pizza, Italian Chop, Regular: app 470 cal; source 375 cal (unchanged since approval)
- MOD Pizza, Garden, Regular: app 170 cal; source 125 cal (unchanged since approval)
- Chick-fil-A, Buttery Biscuit: app 290 cal; source 350 cal (unchanged since approval)
- Chick-fil-A, English Muffin: app 140 cal; source 200 cal (unchanged since approval)

## Parts that differ

- none

## Notes

- **In-N-Out Burger**: 21 of 21 app items found on the nutrition page
- **CAVA**: the PDF prints 113 rows: 31 of 31 directly published app items and 64 of 64 printed parts matched; the other 13 app items (build-your-own, dip sides, water) are built from those parts; in the PDF but not matched to the app: Kids Pita Chips, Pita Crisps, Side Quarter Pita, Whisked! Apricot Honey (DMV), Classic Lemonade - Kids (12 oz), Classic Lemonade (CA) - Kids (12 oz), Classic Lemonade (CA) - Small (16 oz), Classic Lemonade (CA) - Large (22 oz), Black Tea Unsweetened - Kids (12 oz), Sweet Tea - Kids (12 oz), Sweet Tea - Small (16 oz), Sweet Tea - Large (22 oz), Jasmine Green Tea - Kids (12 oz), Pomegranate Apple - Kids (12 oz), Cucumber Mint Lime - Kids (12 oz), Blueberry Lavender - Kids (12 oz), Maine Root Soda (Fountain) - Kids (12 oz), Maine Root Soda (Bottled), Maine Root Diet Soda (Fountain) - Kids (12oz), Maine Root Diet Soda (Fountain) - Small (16 oz), Maine Root Diet Soda (Fountain) - Large (22oz), Spindrift Grapefruit, Spindrift Raspberry Lime
- **Raising Cane's**: menu and combos from the saved ordering-site copy; numbers from the live PDF
- **MOD Pizza**: only partly live: modpizza.com/nutrition came back without its tables, so those numbers are from 2026-12-08; the ordering menu's calories were read live
- **Panera Bread**: 317 products read live, 0 detail pages had changed, 0 part lists read again
- **Wingstop**: menu from the saved ordering-site copy; numbers from the live PDF
- **Dave's Hot Chicken**: menu from the saved ordering-site copy; numbers from the live PDFs
