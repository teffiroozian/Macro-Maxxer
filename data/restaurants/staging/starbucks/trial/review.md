# Starbucks trial import

Source: starbucks.com US ordering menu, read 2026-12-15 (product pages 2026-12-15 to 2026-12-15).

## Score

- 291 items in 779 sizes: 779 full panel, 0 partial, 0 calories only. 19 are in Starbucks' seasonal section.
  - Protein Drinks: 19
  - Hot Coffee: 8
  - Iced Coffee: 15
  - Espresso Drinks: 57
  - Frappuccino: 15
  - Tea & Chai: 28
  - Matcha: 11
  - Refreshers: 28
  - Other Drinks: 30
  - Breakfast: 22
  - Bakery & Treats: 25
  - Lunch: 9
  - Snacks: 24
- Drink edits on 190 drinks (12 with milk swaps), 283 part records, all Estimated.

## Rules

- Everything comes from starbucks.com's own US ordering data (the JSON starbucks.com/menu reads): the menu tree, and per product its sizes, per-size nutrition panel, default recipe and customization options. Starbucks US publishes no nutrition PDF. Customization numbers Starbucks US does not publish come from Starbucks Canada's official Add-Ons tables or from subtraction between current US panels, all marked Estimated (Tef, 2026-12-10).
- Item id starbucks-<productNumber>-<form>, size id starbucks-sku-<sku>: Starbucks' own numbers, so saved meals keep working across re-imports.
- Starbucks' menu tree (top > section > sub-section) mapped to the app's sections; the first rule that matches any of the item's places wins. 'The Latest' (seasonal) is ignored when the item also sits elsewhere.
- Starbucks' own current US panels, by subtraction: <drink> - Cold Brew - N vanilla pumps x 20 (vanilla is 20 cal a pump in the US too). If the drink is no longer on the menu, the last capture that had it is used.

## Changes against the app now (260 items)

### New (47)

- Peppermint Mocha Frappuccino® Blended Beverage (Frappuccino, 430 cal Grande)
- Caramel Brulée Frappuccino® Blended Beverage (Frappuccino, 400 cal Grande)
- Peppermint Mocha (Espresso Drinks, 440 cal Grande)
- Caramel Brulée Latte (Espresso Drinks, 410 cal Grande)
- Half-Caff – Pike Place® Roast (Hot Coffee, 5 cal Grande)
- Tiramisu Velvet Latte (Espresso Drinks, 460 cal Grande)
- Sugar Cookie Latte (Espresso Drinks, 260 cal Grande)
- Gingerbread Latte (Espresso Drinks, 310 cal Grande)
- Snowcap Marshmallow Mocha (Espresso Drinks, 530 cal Grande)
- Peppermint White Chocolate Mocha (Espresso Drinks, 480 cal Grande)
- Iced Sugar Cookie Latte (Espresso Drinks, 210 cal Grande)
- Iced Snowcap Marshmallow Mocha (Espresso Drinks, 500 cal Grande)
- Tiramisu Velvet Cold Brew (Iced Coffee, 330 cal Grande)
- Aerocano (Espresso Drinks, 15 cal Grande)
- Caramel Aerocano (Espresso Drinks, 80 cal Grande)
- Iced Tiramisu Velvet Latte (Espresso Drinks, 470 cal Grande)
- Iced Caramel Brulée Latte (Espresso Drinks, 400 cal Grande)
- Iced Gingerbread Latte (Espresso Drinks, 300 cal Grande)
- Iced Peppermint Mocha (Espresso Drinks, 420 cal Grande)
- Iced Peppermint White Chocolate Mocha (Espresso Drinks, 460 cal Grande)
- Caramel Brulée Chai (Tea & Chai, 280 cal Grande)
- Iced Caramel Brulée Cream Chai (Tea & Chai, 400 cal Grande)
- Gingerbread Chai (Tea & Chai, 200 cal Grande)
- Iced Gingerbread Cream Chai (Tea & Chai, 310 cal Grande)
- Snowcap Marshmallow Matcha (Matcha, 410 cal Grande)
- Iced Snowcap Marshmallow Matcha (Matcha, 340 cal Grande)
- Iced Sugar Cookie Cream Matcha (Matcha, 330 cal Grande)
- Apple Pomegranate Lemonade Refresher (Refreshers, 140 cal Grande)
- Snowy Apple Drink (Refreshers, 130 cal Grande)
- Apple Pomegranate Refresher (Refreshers, 90 cal Grande)
- Apple Pomegranate Lemonade Energy Refresher (Refreshers, 140 cal Grande)
- Snowy Apple Energy Drink (Refreshers, 140 cal Grande)
- Apple Pomegranate Energy Refresher (Refreshers, 90 cal Grande)
- Snowcap Marshmallow Hot Chocolate (Other Drinks, 520 cal Grande)
- Iced Snowcap Marshmallow Hot Chocolate (Other Drinks, 510 cal Grande)
- Peppermint Hot Chocolate (Other Drinks, 440 cal Grande)
- Peppermint White Hot Chocolate (Other Drinks, 480 cal Grande)
- Sugar Plum Cheese Danish (Bakery & Treats, 330 cal 1 Serving)
- Pumpkin Mini Pie (Bakery & Treats, 210 cal 1 Serving)
- Apple Crumble Mini Pie (Bakery & Treats, 290 cal 1 Serving)
- Pecan Mini Pie (Bakery & Treats, 250 cal 1 Serving)
- Bearista™ Cake Pop (Bakery & Treats, 160 cal 1 Serving)
- Snowman Cookie (Bakery & Treats, 400 cal 1 Serving)
- Cranberry Bliss® Bar (Bakery & Treats, 290 cal 1 Serving)
- Cranberry Bliss® Bar Tray (Bakery & Treats, 290 cal 1 Serving)
- Braised Short Rib Grilled Cheese (Lunch, 640 cal 1 Serving)
- Turkey & Stuffing Sandwich (Lunch, 510 cal 1 Serving)

### Gone (16)

- Horchata Frappuccino® Blended Beverage (Frappuccino)
- Horchata Crème Frappuccino® Blended Beverage (Frappuccino)
- Orange Cream Frappuccino® Blended Beverage (Frappuccino)
- Orange Cream Cold Brew (Iced Coffee)
- Iced Horchata Shaken Espresso (Espresso Drinks)
- Iced Orange Cream Chai (Tea & Chai)
- Iced Orange Cream Matcha (Matcha)
- Passionfruit Guava Lemonade Refresher (Refreshers)
- Island Colada Drink (Refreshers)
- Passionfruit Guava Refresher (Refreshers)
- Passionfruit Guava Lemonade Energy Refresher (Refreshers)
- Island Colada Energy Drink (Refreshers)
- Passionfruit Guava Energy Refresher (Refreshers)
- ImpossibleTM Breakfast Sandwich (Breakfast)
- Unicorn Cake Pop (Bakery & Treats)
- Dubai Chocolate Bite (Bakery & Treats)

### Renamed (8)

- Blonde Roast - Starbucks® Sunsera → Blonde Roast - Starbucks® Christmas Blonde
- Featured Dark Roast - Starbucks 1971 RoastTM → Featured Dark Roast - Starbucks® Christmas Blend
- Apples & Cheese Trio Protein Box → Honeycrisp Apples & Cheese Trio Protein Box
- All InTM Madagascar Vanilla, Honey & Almonds Bar → All In™ Madagascar Vanilla, Honey & Almonds Bar
- Country ArcherTM – Hickory Smoke Turkey Jerky → Country Archer™ – Hickory Smoke Turkey Jerky
- KhloudTM White Cheddar Protein Popcorn → Khloud™ White Cheddar Protein Popcorn
- KhloudTM Sweet & Salty Kettle Corn Protein Popcorn → Khloud™ Sweet & Salty Kettle Corn Protein Popcorn
- Peter RabbitTM Organics Strawberry Banana → Peter Rabbit™ Organics Strawberry Banana

### Moved section (7)

- Ham & Swiss Croissant: Bakery & Treats → Breakfast
- Chicken Bacon Protein Pocket: Lunch → Breakfast
- Butter Croissant: Bakery & Treats → Breakfast
- Plain Bagel: Bakery & Treats → Breakfast
- Everything Bagel: Bakery & Treats → Breakfast
- Cinnamon Pull-Apart: Bakery & Treats → Breakfast
- Sweet Cream Cheese Icing: Bakery & Treats → Breakfast

### Nutrition or sizes changed (5)

- Iced Banana Bread Latte Grande: calories 420 → 360, protein 10 → 9, carbs 56 → 49, totalFat 19 → 15, satFat 12 → 9, cholesterol 60 → 50, sodium 300 → 180, sugars 52 → 47
- Iced Banana Bread Latte Venti: calories 540 → 470, protein 13 → 12, carbs 76 → 66, totalFat 22 → 18, satFat 14 → 11, transFat 1 → 0.5, cholesterol 75 → 60, sodium 430 → 230, sugars 70 → 63
- Iced Toasted Coconut Latte Tall: calories 150 → 130, carbs 21 → 19, totalFat 4 → 3.5, satFat 3 → 2, sodium 95 → 90, sugars 20 → 19
- Iced Toasted Coconut Latte Grande: calories 190 → 170, carbs 27 → 26, totalFat 5 → 4, satFat 3.5 → 2.5, sodium 120 → 115, sugars 26 → 24
- Iced Toasted Coconut Latte Venti: calories 260 → 250, carbs 39 → 38, totalFat 7 → 6, satFat 4.5 → 3.5, sodium 170 → 160, sugars 37 → 35

## US-derived parts read from the previous capture

- Orange Cream Cold Brew Tall
- Orange Cream Cold Brew Grande
- Orange Cream Cold Brew Venti
- Orange Cream Cold Brew Trenta

## Needs review

- none

## Sizes without a panel

- Sugar Cookie Pink Drink Grande: Starbucks publishes no panel for this size
- Starbucks 1971 Roast™ Clover Vertica™ Short: Starbucks publishes no panel for this size
- Starbucks 1971 Roast™ Clover Vertica™ Tall: Starbucks publishes no panel for this size
- Starbucks 1971 Roast™ Clover Vertica™ Grande: Starbucks publishes no panel for this size
- Starbucks 1971 Roast™ Clover Vertica™ Venti: Starbucks publishes no panel for this size

## Left out

- Starbucks® Sunsera Blend: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks® Green Apron Blend™: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Veranda Blend®: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks® Blonde Espresso Roast: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks Siren’s Blend™: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks® Holiday Blend: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Guatemala Antigua: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Pike Place® Roast: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Decaf Pike Place® Roast: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Organic Yukon Blend®: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks 1971 Roast™: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks® Thanksgiving Blend: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks® Christmas Blend: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Caffè Verona®: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Espresso Roast: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Italian Roast: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Komodo Dragon Blend®: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Sumatra: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Decaf Sumatra: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks VIA® Instant Sweetened Iced Coffee: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks VIA® Instant Veranda Blend®: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks VIA® Instant Pike Place® Roast: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks VIA® Instant Italian Roast: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Starbucks VIA® Instant Decaf Italian Roast: At Home Coffee: Bags of whole-bean coffee and VIA instant packets sold to take home; Starbucks prints no nutrition for them (brewed versions of the same coffees are under Hot Coffee)
- Small Shopping Bag: Shopping Bag (merchandise): Not something you eat or drink as served.

## Checks

- Built-in: all pass.
- App structure: OK.

## Known gaps

- **Drink edits** (L2): Tef 2026-12-10: use Starbucks Canada's official add-on numbers for US drinks, marked Estimated, replaced if US numbers turn up. US-derived parts are Starbucks' own current US panels by subtraction.; Edits exist only for parts with a Canadian Add-Ons number or a US subtraction; newer syrups and sauces, oat and almond milk, chai and refresher bases have none
- **Sizes without a panel** (L1): Sugar Cookie Pink Drink Grande: Starbucks publishes no panel for this size; Starbucks 1971 Roast™ Clover Vertica™ Short: Starbucks publishes no panel for this size; Starbucks 1971 Roast™ Clover Vertica™ Tall: Starbucks publishes no panel for this size; Starbucks 1971 Roast™ Clover Vertica™ Grande: Starbucks publishes no panel for this size; Starbucks 1971 Roast™ Clover Vertica™ Venti: Starbucks publishes no panel for this size

