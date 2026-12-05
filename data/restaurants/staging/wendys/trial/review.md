# Wendy's trial import

Evidence retrieved 2026-12-04T01:27:24.846Z. National menu on order.wendys.com; nutrition from Wendy's own NutritionServices API (Level 2 ordering data; no Level 1 document exists).

## Score

- 124 menu items (199 sizes/versions): 199 full panel, 0 partial, 0 calories only, 0 none.
- 25 items with "Make it a combo"; 14 bundles; 21 bundle-only versions (hidden records).
- Ingredient edits on 78 items, 850 ingredient records, 171 Light portions.

## Checks

- Menu card calories = service calories: 198 of 198.
- Wendy's Light = half of the ingredient: 178 of 178.
- Wendy's Extra = double: 178 of 178.
- Removing an ingredient drops its own value: 257 of 257.
- Bundle card total = picker total: all 14.
- App structure: OK.

## Conflicts (over 10% or 50 cal)

- **Jr. Cheeseburger Deluxe**, calories: published total vs the sum of its recipe's ingredients: nutrition service, standard recipe 270 vs nutrition service, full listed recipe 330. Kept: full listed recipe (330); ingredients sum to 331. Parts: American Cheese Slice 39.3, Ketchup 6.8, Mayonnaise 51.8, Sweet Onion 1, Crinkle Cut Pickles 0.6, Tomato 3.9, Mustard 2.8, Lettuce 1.6, Sandwich Bun 113.3, Jr. Hamburger Patty 109.9.

## Smaller differences (published total vs sum of listed ingredients)

- Breakfast Baconator®: published 630, ingredients sum to 678.3

## Bundles (default picks)

- **Wendy's® Holiday Box, Dave's Double®**: 1250 cal = Dave's Double® 810 + French Fries Small 260 + Coca-Cola® Small 180
- **Wendy's® Holiday Box, 10 PC. Chicken Nuggets**: 870 cal = 10 PC. Chicken Nuggets 430 + French Fries Small 260 + Coca-Cola® Small 180
- **Kids' 4PC Nuggets**: 470 cal = 4 PC. Chicken Nuggets 170 + French Fries Junior 210 + Milk 90
- **Kids' 4 PC. Spicy Nuggets**: 490 cal = 4 PC. Spicy Chicken Nuggets 190 + French Fries Junior 210 + Milk 90
- **Kids' Hamburger**: 530 cal = Kids' Hamburger 230 + French Fries Junior 210 + Milk 90
- **Kids' Cheeseburger**: 570 cal = Kids' Cheeseburger 270 + French Fries Junior 210 + Milk 90
- **Kids' 2 PC. Tenders**: 580 cal = Kids 2 PC Tenders 280 + French Fries Junior 210 + Milk 90
- **Biggie Bites**: 470 cal = Jr. Cheeseburger 260 + French Fries Junior 210
- **Jr. Cheeseburger Biggie Bag®**: 830 cal = Jr. Cheeseburger 270 + 4 PC. Chicken Nuggets 170 + French Fries Junior 210 + Coca-Cola® Small 180
- **Crispy Chicken Biggie Bag®**: 900 cal = Crispy Chicken Sandwich 340 + 4 PC. Chicken Nuggets 170 + French Fries Junior 210 + Coca-Cola® Small 180
- **Double Stack™ Biggie Bag®**: 940 cal = Double Stack™ 380 + 4 PC. Chicken Nuggets 170 + French Fries Junior 210 + Coca-Cola® Small 180
- **Jr. Bacon Cheeseburger Biggie Bag®**: 910 cal = Jr. Bacon Cheeseburger 350 + 4 PC. Chicken Nuggets 170 + French Fries Junior 210 + Coca-Cola® Small 180
- **Biggie Bundle**: 990 cal = Jr. Bacon Cheeseburger 300 + Jr. Bacon Cheeseburger 300 + French Fries Junior 210 + Coca-Cola® Small 180
- **Breakfast Biggie Bundles**: 940 cal = Sausage Biscuit 470 + Sausage Biscuit 470

## Known gaps

- **Ingredient edits: Light portions (171 options)** (L3): Light is half of the exact ingredient value, checked against Wendy's own Light number (178 of 178 agree). The app labels the half portion "Easy"
- **Combo sizes** (L2): Wendy's combo sizes (Small/Medium/Large) set the side and drink size together. The app lets the side and drink size be picked separately; the default is Small.
- **Wendy's® Holiday Box, Dave's Double® – Side** (L2): no Wendy's default; first option (French Fries Small)
- **Wendy's® Holiday Box, Dave's Double® – Drink** (L2): no Wendy's default; Coca-Cola® Small (Coca-Cola® Small)
- **Wendy's® Holiday Box, 10 PC. Chicken Nuggets – 10pc Nuggets** (L2): no Wendy's default; first option (10 PC. Chicken Nuggets)
- **Wendy's® Holiday Box, 10 PC. Chicken Nuggets – Side** (L2): no Wendy's default; first option (French Fries Small)
- **Wendy's® Holiday Box, 10 PC. Chicken Nuggets – Drink** (L2): no Wendy's default; Coca-Cola® Small (Coca-Cola® Small)
- **Kids' 4PC Nuggets – Kids' Sides** (L2): no Wendy's default; first option (French Fries Junior)
- **Kids' 4 PC. Spicy Nuggets – Kids' Sides** (L2): no Wendy's default; first option (French Fries Junior)
- **Kids' Hamburger – Kids' Sides** (L2): no Wendy's default; first option (French Fries Junior)
- **Kids' Cheeseburger – Kids' Sides** (L2): no Wendy's default; first option (French Fries Junior)
- **Kids' 2 PC. Tenders – Kids' Sides** (L2): no Wendy's default; first option (French Fries Junior)
- **Biggie Bites – 1st Item** (L2): no Wendy's default; first option (Jr. Cheeseburger)
- **Biggie Bites – 2nd Item** (L2): no Wendy's default; first option (French Fries Junior)
- **Jr. Cheeseburger Biggie Bag® – Nugget** (L2): no Wendy's default; first option (4 PC. Chicken Nuggets)
- **Jr. Cheeseburger Biggie Bag® – Drink** (L2): no Wendy's default; Coca-Cola® Small (Coca-Cola® Small)
- **Crispy Chicken Biggie Bag® – Nugget** (L2): no Wendy's default; first option (4 PC. Chicken Nuggets)
- **Crispy Chicken Biggie Bag® – Drink** (L2): no Wendy's default; Coca-Cola® Small (Coca-Cola® Small)
- **Double Stack™ Biggie Bag® – Nugget** (L2): no Wendy's default; first option (4 PC. Chicken Nuggets)
- **Double Stack™ Biggie Bag® – Drink** (L2): no Wendy's default; Coca-Cola® Small (Coca-Cola® Small)
- **Jr. Bacon Cheeseburger Biggie Bag® – Nugget** (L2): no Wendy's default; first option (4 PC. Chicken Nuggets)
- **Jr. Bacon Cheeseburger Biggie Bag® – Drink** (L2): no Wendy's default; Coca-Cola® Small (Coca-Cola® Small)
- **Biggie Bundle – 1st Item** (L2): no Wendy's default; first option (Jr. Bacon Cheeseburger)
- **Biggie Bundle – 2nd Item** (L2): no Wendy's default; first option (Jr. Bacon Cheeseburger)
- **Biggie Bundle – Drink** (L2): no Wendy's default; Coca-Cola® Small (Coca-Cola® Small)
- **Breakfast Biggie Bundles – 1st Item** (L2): no Wendy's default; first option (Sausage Biscuit)
- **Breakfast Biggie Bundles – 2nd Item** (L2): no Wendy's default; first option (Sausage Biscuit)

## Not available

- **Level 1 nutrition document (PDF or table)**: searched wendys.com/nutrition-allergens, wendys.com, order.wendys.com; found none: wendys.com links to the ordering site's per-item nutrition. L1, recheck every 3 months.
- **Store-specific menu**: searched order.wendys.com national menu; found national menu only; no store selected. L2, recheck when a store is picked.
- **Ice**: searched drink recipes (the only listed component is Ice); found ignored by engine rule. —, recheck never.

## Skipped

- Physical Frosty® Key Tag: not food (config nonFood)
- Ice: 30 drink components ignored.

