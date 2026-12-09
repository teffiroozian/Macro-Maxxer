# Sweetgreen trial import

Cards: Sweetgreen's nutrition table for union-square (last updated December 7, 2026), full panels. Parts: Sweetgreen's ordering site, read 2026-12-09.

## Score

- 60 items in 64 versions + 4 bundles: 64 full panel, 0 partial, 0 calories only, 0 none.
  - Featured Menu: 6 entries
  - Warm Plates: 5 entries
  - Wraps: 4 entries
  - Bowls: 7 entries
  - Salads: 6 entries
  - Custom: 1 entries
  - Kids Meals: 5 entries
  - Sides: 7 entries
  - Dessert: 4 entries
  - Drinks: 15 entries
  - Catering: 4 entries
- Edits on 35 items (257 ingredient records). Removals: 256 exact, 10 Estimated, 0 skipped. 1817 add-ons, 1512 with Extra, 58 with Light.

## Rules

- Cards: Sweetgreen's own nutrition table for the store (sweetgreen.com/nutrition/<store>, full panel per item). Parts: the ordering site's own API (order.sweetgreen.com), which gives every ingredient portion with calories, protein, carbs, fat and fiber, and each item's default parts; for every item the parts add up exactly to the table's calories. sweetgreen.com/menu is a cross-check only (lowest trust).
- Every default part is removable, with Sweetgreen's own per-portion numbers (exact: the parts add up to the card). Every option in the item's own modifier groups can be added. Online-ordering limits (featured wraps not modifiable, maximum counts) are not copied.
- Extra = 2 x Regular (calculated) on paid parts: Sweetgreen charges one more Regular portion for the second one (checked in the ordering app 2026-12-09: Harvest Bowl roasted chicken x2 +$3.95 +110 cal, roasted sweet potatoes x2 +$0.90 +60 cal).
- Dressings on salads, bowls and plates: Sweetgreen's dressing step offers 1, 2 or 3 portions and its own nutrition calculator adds one full portion per step (Harvest Bowl balsamic 2 portions: +210 cal, +22 g fat). Extra = 2 portions, from that calculator.
- Light = half of Regular (calculated) on dressings and sauces only: Sweetgreen sells half portions of dressing (wraps: 'one full portion or two half portions') but prints no number for one.
- No Extra on free parts with no portion step (bases, tortilla, on-the-side dressing, squeezes and seasonings priced $0).
- A part the item plainly includes but the ordering site does not list: its numbers are the card minus the listed parts (Estimated).
- sweetgreen.com/menu names some items differently from the store menus; the ordering-site name is used.
- Spindrift Grapefruit, Health-Ade Pink Lady Apple and Health-Ade Passionfruit Tangerine are on sweetgreen.com/menu but on no store's ordering menu (all 298 stores in sweetgreen.com's sitemap checked 2026-12-09; 294 answered), so they are left out.
- Bottled and canned drinks use the maker's own label from data/packaged-drinks.json; Sweetgreen's table row is checked against it.
- Harney & Sons Organic Lemonade: harney.com's own lemonade (16 oz, 170 cal, cane sugar) is not the maple lemonade Sweetgreen sells (80 cal on Sweetgreen's table); no Harney label matches, so Sweetgreen's table is used.
- Plain water: Sweetgreen's table prints 0 for every nutrient and there is no maker's label to read (house still/sparkling water).
- Sold at some stores only (seen in the ordering menus of 6 stores on 2026-12-09); each comes from its own store's table and ordering data and says which store.

## Card checks (table vs ordering site, parts vs card)

- 64 of 64 table cards equal the ordering site's calories.
- 32 of 34 items: default parts add up exactly to the card.
  - Hummus + Focaccia: parts 80 vs card 290
  - Mediterranean Market: parts 675 vs card 655

## Parts over the card (scaled to fit, Estimated)

- Mediterranean Market: parts 675 > card 655: each default part scaled x 0.97 to fit the card (Estimated removals)

## Packaged drinks

- Honest Kids Apple Juice: The Coca-Cola Company: Honest Kids Appley Ever After label, 1 drink box (6 fl oz) 35 cal vs Sweetgreen's table 35 (match)
- OLIPOP Lemon Lime Soda: Olipop, Inc.: OLIPOP Lemon Lime (9g fiber) label, 1 can (12 fl oz) 40 cal vs Sweetgreen's table 50 (conflict)
- OLIPOP Vintage Cola: Olipop, Inc.: OLIPOP Vintage Cola (9g fiber) label, 1 can (12 fl oz) 50 cal vs Sweetgreen's table 35 (conflict)
- Spindrift Raspberry Lime: Spindrift: Spindrift Raspberry Lime Sparkling Water label, 1 can (12 fl oz) 5 cal vs Sweetgreen's table 5 (match)
- Health-Ade Kombucha Blueberry Pomegranate: Health-Ade: Health-Ade Kombucha Pomegranate Blueberry (can) label, 1 can (11.5 fl oz) 60 cal vs Sweetgreen's table 60 (match)
- Spindrift Lemon: Spindrift: Spindrift Lemon Sparkling Water label, 1 can (12 fl oz) 3 cal vs Sweetgreen's table 3 (match)
- Mott’s Apple Juice: Mott's (Keurig Dr Pepper): Mott's 100% Apple Juice label, 1 drink box (6.75 fl oz) 100 cal vs Sweetgreen's table 100 (match)

## Menu page cross-check

- Meat Tornado: menu page 1245 cal 72P 107C 49F vs card 1245 72P 107C 49F (match)
- Chicky Chicky Parm Parm: menu page 1005 cal 56P 79C 57F vs card 1115 56P 79C 57F (conflict)
- Literally The Best Ever: menu page 780 cal 21P 75C 54F vs card 920 21P 75C 54F (conflict)
- JJ's Diner: menu page 965 cal 37P 108C 59F vs card 1135 37P 108C 59F (conflict)
- Jammy Sunday Chicken: menu page 960 cal 40P 99C 47F vs card 960 40P 99C 47F (match)
- Wild Chicken Bello: menu page 965 cal 39P 105C 43F vs card 965 39P 105C 43F (match)
- Umami Chicken Rice: menu page 1070 cal 55P 96C 48F vs card 1070 55P 96C 48F (match)
- Sourdough Chocolate Chip Cookie: menu page 240 cal 3P 32C 11F vs card 240 3P 32C 11F (match)
- Classic Chicken Caesar: menu page 830 cal 47P 64C 60F vs card 990 47P 64C 60F (conflict)
- Cali Chicken Club: menu page 1205 cal 47P 73C 84F vs card 1205 47P 73C 84F (match)
- Chicken Jalapeño Ranch: menu page 1190 cal 42P 114C 80F vs card 1360 42P 114C 80F (conflict)
- Harvest Bowl: menu page 740 cal 32P 60C 41F vs card 760 40P 60C 42F (close)
- Crispy Rice Bowl: menu page 640 cal 28P 61C 30F vs card 680 33P 61C 31F (close)
- Chicken Pesto Parm: menu page 525 cal 35P 38C 23F vs card 510 38P 30C 24F (close)
- Chicken Avocado Ranch: menu page 715 cal 27P 56C 42F vs card 715 27P 56C 42F (match)
- Shroomami: menu page 635 cal 18P 50C 42F vs card 665 20P 51C 45F (close)
- Omega Glow: menu page 750 cal 32P 52C 45F vs card 750 32P 52C 45F (match)
- Steak Honey Crunch: menu page 625 cal 33P 48C 33F vs card 605 32P 43C 33F (close)
- Chicken Sesame Crunch: menu page 615 cal 35P 54C 29F vs card 615 35P 54C 29F (match)
- Kale Caesar: menu page 545 cal 41P 18C 35F vs card 545 41P 18C 35F (match)
- Guacamole Greens: menu page 505 cal 27P 32C 30F vs card 505 27P 32C 30F (match)
- Super Green Goddess: menu page 465 cal 12P 36C 31F vs card 465 12P 36C 32F (match)
- Hummus Crunch: menu page 390 cal 12P 39C 18F vs card 505 21P 42C 27F (conflict)
- Buffalo Chicken: menu page 555 cal 31P 32C 34F vs card 580 37P 30C 35F (close)
- Caramelized Garlic Steak: menu page 900 cal 36P 95C 41F vs card 900 36P 95C 41F (match)
- Miso Glazed Salmon: menu page 915 cal 34P 84C 50F vs card 915 34P 84C 50F (match)
- Hot Honey Chicken: menu page 875 cal 50P 72C 38F vs card 875 50P 72C 38F (match)
- RANCHY CHICKEN + RICE: menu page 530 cal 27P 34C 31F vs card 550 33P 34C 32F (close)
- LITTLE HARVEST: menu page 410 cal 18P 23C 27F vs card 460 25P 29C 29F (conflict)
- Mini Mezze: menu page 295 cal 30P 26C 8F vs card 295 30P 26C 8F (match)
- Honest Kids Apple Juice: menu page 35 cal –P 9C –F vs card 35 0P 9C 0F (match)
- Rosemary Focaccia: menu page 230 cal 8P 34C 7F vs card 230 8P 34C 7F (match)
- Hummus + Focaccia: menu page 290 cal 10P 37C 11F vs card 290 10P 37C 11F (match)
- Roasted Sweet Potatoes + Dip: on the store menus as Roasted Sweet Potatoes + Hot Honey Mustard and Roasted Sweet Potatoes + Green Goddess Ranch (each its own item)
- SG x Siete: Green Goddess Ranch Potato Chips: menu page 210 cal 3P 27C 10F vs card 220 3P 23C 13F (match)
- Siete Sea Salt Potato Chips: menu page 220 cal 3P 23C 13F vs card 210 3P 27C 10F (match)
- Crispy Rice Treat: menu page 190 cal –P –C –F vs card 190 2P 23C 10F (match)
- Open Water Still Water: menu page 0 cal –P 0C –F vs card 0 0P 0C 0F (match)
- Open Water Sparkling Water: menu page 0 cal –P 0C –F vs card 0 0P 0C 0F (match)
- OLIPOP Lemon Lime Soda: menu page 35 cal –P 16C –F vs card 40 0P 15C 0F (match)
- OLIPOP Vintage Cola: menu page 25 cal –P 16C –F vs card 50 0P 17C 0F (conflict)
- Spindrift Raspberry Lime: menu page 5 cal –P 1C –F vs card 5 0P 1C 0F (match)
- Spindrift Grapefruit: on the menu page, not on any store menu (left out)
- Jasmine Green Tea: menu page 0 cal –P 0C –F vs card 0 0P 0C 0F (match)
- Hibiscus Berry Clover Tea: menu page 0 cal –P 0C –F vs card 0 0P 0C 0F (match)
- Harney + Sons Organic Lemonade: menu page 80 cal –P 20C –F vs card 80 0P 20C 0F (match)
- Health-ade kombucha pink lady apple: on the menu page, not on any store menu (left out)
- Health-ade kombucha passionfruit tangerine: on the menu page, not on any store menu (left out)

## Other stores

- back-bay: Cali Chicken Club 1235 vs union-square 1205 (union-square's recipe used)

## Bundles

- Individually Packaged Entrée (catering, per person): Each catering meal is one entree (salad, warm bowl or plate), individually packaged, dressing on the side, with bread.
- Greatest Hits Bundle (per person): Sold in 10s; 'each bundle includes a combination of Harvest Bowls, Kale Caesar Salads, Super Green Goddess Salads, Guacamole Greens Salads and Buffalo Chicken Salads', individually packaged with bread. One person gets one entree plus bread.
- Bold & Adventurous Bundle (per person): Sold in 10s; 'each bundle includes a combination of Crispy Rice Bowls, Shroomami Bowls, Buffalo Chicken Salads, Hummus Crunch Salads and Chicken Pesto Parm Bowls', individually packaged with bread. One person gets one entree plus bread.
- Build Your Own Sweetgreen Bar (per person): Feeds 10: 3 bases, 1 protein, 2 dressings and 6 toppings from the lists below, bread included. Sweetgreen does not say how much of each part one guest takes, so one plate is one standard Sweetgreen portion of each pick (Estimated).

- Individually Packaged Entrée (catering, per person): Harvest Bowl 760 + Bread (catering portion) 100 = 860 (shown 860)
- Greatest Hits Bundle (per person): Harvest Bowl 760 + Bread (catering portion) 100 = 860 (shown 860)
- Bold & Adventurous Bundle (per person): Crispy Rice Bowl 680 + Bread (catering portion) 100 = 780 (shown 780)
- Build Your Own Sweetgreen Bar (per person): Chopped Romaine (catering portion) 25 + Antibiotic-Free Roasted Chicken (catering portion) 110 + Balsamic Vinaigrette (catering portion) 210 + Bread (catering portion) 100 = 445 (shown 450)

## Checks

- Built-in: all pass.
- App structure: OK.

## Left out

- Dressings by the bottle: Sweetgreen prints no bottle size or bottle nutrition
- Add-on trays (bases, proteins, toppings in 10 servings): covered by the Sweetgreen Bar's own picks; a 10-serving tray has no published size

## Known gaps

- **Ingredient edits** (L1): Every default part is removable, with Sweetgreen's own per-portion numbers (exact: the parts add up to the card). Every option in the item's own modifier groups can be added. Online-ordering limits (featured wraps not modifiable, maximum counts) are not copied.; Sweetgreen's part numbers carry calories, protein, carbs, fat and fiber only, so after an edit saturated fat, sodium, sugars and cholesterol show as unknown
- **Extra** (L1): Extra = 2 x Regular (calculated) on paid parts: Sweetgreen charges one more Regular portion for the second one (checked in the ordering app 2026-12-09: Harvest Bowl roasted chicken x2 +$3.95 +110 cal, roasted sweet potatoes x2 +$0.90 +60 cal).; Dressings on salads, bowls and plates: Sweetgreen's dressing step offers 1, 2 or 3 portions and its own nutrition calculator adds one full portion per step (Harvest Bowl balsamic 2 portions: +210 cal, +22 g fat). Extra = 2 portions, from that calculator.; No Extra on free parts with no portion step (bases, tortilla, on-the-side dressing, squeezes and seasonings priced $0).
- **Light** (L1): Light = half of Regular (calculated) on dressings and sauces only: Sweetgreen sells half portions of dressing (wraps: 'one full portion or two half portions') but prints no number for one.
- **Catering** (L2): Sweetgreen catering menu PDF (sweetgreen_catering_menu_11.11.26.pdf, linked from sweetgreen.com/catering). Ordering is through ezCater; the PDF names every entree and what each bundle and bar holds. Bread is included with every catering order.; Feeds 10: 3 bases, 1 protein, 2 dressings and 6 toppings from the lists below, bread included. Sweetgreen does not say how much of each part one guest takes, so one plate is one standard Sweetgreen portion of each pick (Estimated).

