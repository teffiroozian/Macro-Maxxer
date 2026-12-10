# Starbucks archive recovery: per-component drink nutrition

Research date: 2026-12-09. Method: Wayback Machine CDX + raw (`id_`) captures, one request at a time. Only Starbucks' own material was used. Raw evidence is under `raw/`, and every file is listed in `manifest.json` with its original URL, capture timestamp and sha256.

## Short answer

- **No US source with per-pump / per-scoop / per-component values was found.** No US beverage add-on table turned up in the archive, and the archived US ordering API never carried nutrition per option.
- **Canada and the UK did publish one.** The Canadian "Beverage Nutrition Master List" (2016) and the Canadian beverage brochure (2012) have an **Add-Ons** block: whipped cream by size, 1 pump flavoured syrup, 1 pump sugar-free syrup, 1 pump mocha, mocha drizzle, caramel drizzle, 1 espresso shot, 1 scoop matcha. UK PDFs from 2011 and 2012 have the same block, broken out by pump count and grams.
- **One US value can be worked out by difference:** cold Tall whipped cream = 80 cal (2015 US drink pages). That matches Canada's "Tall – Cold" 80 cal.
- Counts for the 69 checklist components: **US official value: 0**, **US derivable: 1** (whipped cream, Tall cold only), **non-US official value: 19** (12 named rows plus 7 newer syrups covered only by the generic "Flavoured Syrup" row), **non-US derivable by difference: 3** (2% / whole / coconut milk), **nothing found: 46**. The whipped-cream row also has non-US official values, so the four groups add up to 69 because it is counted once.

## (a) Sources found

### 1. Canada: "Beverage Nutrition Master List_CN" (PDF title metadata)
- URL: `http://globalassets.starbucks.com/assets/94fbcc2ab1e24359850fa1870fc988bc.pdf`, capture 2016-10-19 (`20161019091806`). The same digest was re-captured 2021-04-07. A 2021-01-20 capture has a different digest, but the archive only holds a truncated 1 MB copy that won't parse. The URL returns 404 from 2024 on.
- Not US: the title ends in `_CN`, serving sizes are in mL only, and it spells "Flavoured" and "Fibre". 22 pages. Rows by drink × size × milk (Nonfat / 2% / Whole / Soy / Coconut) × Whip / No Whip, plus an **Add-Ons** block.
- Columns: Calories, Total Fat, Sat Fat, Trans Fat, Cholesterol (mg), Sodium (mg), Total Carbs, Fibre, Sugar, Protein, Vit A, Vit C, Calcium, Iron (%DV), Caffeine (mg).
- Sample rows, exact:
  - `Sweetened Whipped Cream Tall - Cold N/A N/A N/A 80 8 5 0.2 30 10 2 0 2 0.4`
  - `Sweetened Whipped Cream Grande/Venti® - Cold N/A N/A N/A 110 11 7 0.3 40 10 3 0 2 1`
  - `Sweetened Whipped Cream Grande/Venti® - Hot N/A N/A N/A 70 7 4.5 0.2 25 5 2 0 2 0.4`
  - `Flavoured Syrup 1 pump N/A N/A N/A 20 0 0 0 0 0 5 0 5 0`
  - `Flavoured Sugar-Free Syrup 1 pump N/A N/A N/A 0 0 0 0 0 5 0 0 0 0`
  - `Mocha Syrup 1 pump N/A N/A N/A 35 0.5 0 0 0 0 7 1 5 1 … caffeine 5`
  - `Mocha Drizzle N/A N/A N/A N/A 10 0.5 0.1 0 0 0 1 0 1 0.2`
  - `Caramel Drizzle N/A N/A N/A N/A 15 0 0.3 0 0 4 2 0 2 0`
  - `Espresso Shot 1 shot N/A N/A N/A 5 0.1 0 0 0 0 1 0 0 0.4 … caffeine 75`
  - `Matcha Green Tea Powder 1 scoop N/A N/A N/A 25 0.1 0 0 0 0 6 0 5 0.3 … caffeine 25`
  - Drink rows, e.g. `Caffè Latte Grande 2% N/A 473 mL 190 7 4.5 0.3 30 170 19 0 17 12` and `Caffè Mocha Grande 2% Whip 473 mL 360 15 9 0.5 50 150 44 4 35 13`. The 360 cal matches the US starbucks.com Caffè Mocha page from 2017. That is consistent with shared recipes but does not prove the Add-Ons are US values.
- File: `raw/pdf/canada-beverage-nutrition-master-list-2016.pdf`

### 2. Canada: beverage nutrition brochure, 2012 ("Keeping up on nutrition", points to starbucks.ca/menu/nutrition)
- URL: `http://globalassets.starbucks.com:80/assets/sjb12-19082-bev-nutrition-web.pdf`, capture 2012-03-24.
- Not US: it cites Health Canada and starbucks.ca, and spells "Flavoured" and "Fibre". This is the "Nutrition by the Cup"-style brochure the brief asked about, with an **Add-Ons** block (same columns as source 1).
- Sample rows: `Flavoured Syrup / 1 Pump 20 0 0 0 0 0 5 0 5 0`; `Flavoured Sugar-Free Syrup / 1 Pump 0 0 0 0 0 5 0 0 0 0`; `Mocha Syrup / 1 Pump 25 0.5 0.3 0 0 0 7 0 5 1`; `Mocha Drizzle 5 0.1 0.1 0 0 0 1 0 1 0.1`; `Caramel Drizzle 15 0.5 0.3 0 0 4 2 0 2 0`; `Espresso Shot / 1 Shot 5 0 0 0 0 0 1 0 0 0.4`; `Matcha Green Tea Powder / 1 Scoop 25 0.1 0 0 0 0 6 0 5 0.3`; `Protein & Fibre Powder / 1 Scoop 30 …`; whipped cream `Grande/Venti Cold 110 11 7 0.3 40 10 3 0 2 1`.
- File: `raw/pdf/canada-beverage-nutrition-brochure-2012.pdf`

### 3. UK: "Starbucks Beverage Nutrition Information" (3 editions)
- `http://globalassets.starbucks.com:80/assets/beverage-nutritional-information-140611.pdf` (capture 2011-11-11), `.../beverage-nutritional-spring-2011.pdf` (2012-05-10), `.../beverage-nutritional-information-spring-140312.pdf` (2012-04-17).
- Not US: Skimmed / Semi Skimmed milk, kilojoules, UK spelling. Columns: Calories, kJ, Fat, Sat, Trans, Cholesterol, Sodium, Carbs, Fibre, Sugars, Protein, Caffeine.
- Sample rows (2011 edition, ADD-INS): `HOT Short Beverage - 16 g 52 218 5.1 3.2 0.2 19 5 1 0.0 1 0.3 0`; `COLD Grande Beverage - 35 g 114 477 11.2 7.0 0.4 41 11 3 0.0 2 0.6 0`; `FLAVOURED SYRUP 1 Pump - 1/4 fl oz - 10 g 20 84 0.0 0.0 0.0 0 0 5 0.0 5 0.0 0`; `FLAVOURED SUGAR FREE SYRUP 1 Pump … 0 0 …`; `BAR MOCHA SYRUP 1 Pump - 1/2 fl oz - 17 g 26 111 0.6 0.1 0.0 0 1 6 1.0 5 0.6 6`; toppings `Chocolate - 4 g 6 25 …`, `Caramel - 4 g 15 62 0.6 0.3 …`; `ESPRESSO Solo 6 24 …`.
- Files: `raw/pdf/uk-*.pdf`

### 4. Germany: drink nutrition information, 2011
- `http://globalassets.starbucks.com:80/assets/drink-nutrition-information.pdf` (capture 2011-10-27). German, drink × milk × mit/ohne Sahne. No standalone add-on rows. Kept for completeness: `raw/pdf/de-drink-nutrition-information-2011.pdf`.

### 5. US: starbucks.com drink pages, 2010–2019 (Size / Milk / Whipped Cream selectors)
- Example: `https://www.starbucks.com/menu/drinks/espresso/caffe-mocha` (captures 2013-06-06 and 2017-09-08). Each page holds a GET form `?size=…&milk=…&whip=…` (milk ids 61 nonfat, 63 2%, 67 whole, 64 soy, 1306 coconut, 2121965 almond; whip 125 / NA). The nutrition table is rendered server-side for the selected build only. There is no JS data blob and no XHR, so other selections exist only if that exact URL was archived.
- Only **38** archived URLs carry milk/whip parameters (`raw/cdx/us-drink-pages-with-milk-whip-selections.cdx.json`). Just one usable pair differs only by whip: Tazo Green Tea Frappuccino, Tall, 2% milk:
  - with whip (2015-03-11): `Calories 310, Fat 10g, Sat 6g, Chol 40mg, Sodium 0mg, Carbs 50g, Fiber 1g, Sugars 48g, Protein 5g, Caffeine 50mg`
  - no whip (2015-03-30, page also shows Unsweetened selected): `Calories 230, Fat 2.5g, Sat 1g, Chol 10mg, Sodium 0mg, Carbs 48g, Fiber 1g, Sugars 47g, Protein 4g, Caffeine 50mg`
  - US Caffè Mocha default page, 2017-09-08: `Caffè Mocha, Grande 16 fl oz, 2% milk, whip: Calories 360, Fat 15g, Sat 9g, Chol 50mg, Sodium 150mg, Carbs 44g, Fiber 4g, Sugars 35g, Protein 13g, Caffeine 175mg`.
- Files: `raw/html/us-*.html`

### 6. US: archived ordering API (2019–2026)
- About 280 unique captured product/form URLs across `www.starbucks.com/bff/ordering/*`, `app.starbucks.com/bff/ordering/*` and `www.starbucks.com/apiproxy/v1/ordering/*`, first 2019-10, last 2026-10. I sampled 27 responses spread over every year. In every one, the only nutrition key is `products[].sizes[].nutrition` (calories, caloriesFromFat, …) for the default recipe. No `nutrition` or `calories` key sits under `productOptions` / `children` / options, and no captured endpoint takes a build and returns nutrition. The per-size shape is the same from 2019 to 2026. Samples: `raw/api/*.json`. URL lists: `raw/cdx/*-ordering.cdx.json`, `raw/cdx/app-bff.cdx.json`.

### 7. US: press and customer-service text (no numbers per component)
- news.starbucks.com "customize-your-beverage-tips-from-starbucks-baristas" and "barista-tips-to-lighten-up-holiday-beverages" (both linked from starbucks.com/promo/nutrition, 2017): "less whip or no whip to save anywhere from 80-110 calories depending on the size and type of drink". That is a range, not a per-size value.
- customerservice.starbucks.com a_id 1957–1960 (2012–2014): generic advice only (sugar-free syrup, fewer pumps, nonfat, hold whip). No numbers.

## (b) The 69 checklist components

Statuses: *US official* = a US Starbucks number for the component itself (none found). *US derivable* = difference of two official US rows. *Non-US official* = Canada/UK Starbucks number. Unknowns are left blank.

| # | Component | ID | Category | Status | Official value and source |
|---:|---|---:|---|---|---|
| 1 | Mango Dragonfruit Refresher Base | 2123308 | base | Nothing found |  |
| 2 | Strawberry Açaí Refresher Base | 2123309 | base | Nothing found |  |
| 3 | Frappuccino® Roast | 184 | coffee base | Nothing found |  |
| 4 | Splash of Nondairy Vanilla Sweet Cream | 2123906 | creamer | Nothing found |  |
| 5 | Splash of Vanilla Sweet Cream | 2121866 | creamer | Nothing found |  |
| 6 | Caramel Drizzle | 126 | drizzle | Non-US official value (Canada/UK), no US value | Not US. 15 cal, 0 g fat, 2 g carbs, 2 g sugar, 4 mg sodium (Canada 2016 Master List; Canada 2012 brochure the same calories). UK 2011 "Caramel" topping 4 g: 15 kcal. |
| 7 | Mocha Drizzle | 127 | drizzle | Non-US official value (Canada/UK), no US value | Not US. 10 cal, 0.5 g fat, 1 g carbs, 1 g sugar, 0.2 g protein (Canada 2016 Master List); Canada 2012 brochure gave 5 cal. UK 2011 "Chocolate" topping 4 g: 6 kcal. |
| 8 | Blonde Espresso | 2122222 | espresso | Nothing found |  |
| 9 | Shots | 82 | espresso | Non-US official value (Canada/UK), no US value | Not US. Espresso Shot, 1 shot: 5 cal, 0.1 g fat, 1 g carbs, 0.4 g protein, 75 mg caffeine (Canada 2016 Master List; Canada 2012 brochure 5 cal). UK 2011: Solo espresso 6 kcal. |
| 10 | Signature Espresso | 2123273 | espresso | Non-US official value (Canada/UK), no US value | Not US. Same "Espresso Shot" row as Shots: 5 cal per shot (Canada 2016 Master List). Shots are not split by roast in that row. |
| 11 | Banana Protein Cold Foam | 28234 | foam | Nothing found |  |
| 12 | Brown Sugar Cream Cold Foam | 2124008 | foam | Nothing found |  |
| 13 | Chocolate Cream Cold Foam | 2123643 | foam | Nothing found |  |
| 14 | Lavender Cream Cold Foam | 2123814 | foam | Nothing found |  |
| 15 | Mango Cream Cold Foam | 37086 | foam | Nothing found |  |
| 16 | Nondairy Chocolate Cream Cold Foam | 2123868 | foam | Nothing found |  |
| 17 | Nondairy Salted Caramel Cream Cold Foam | 2123865 | foam | Nothing found |  |
| 18 | Nondairy Vanilla Sweet Cream Cold Foam | 2123870 | foam | Nothing found |  |
| 19 | Orange Cream Cold Foam | 40729 | foam | Nothing found |  |
| 20 | Pistachio Cream Cold Foam | 2123703 | foam | Nothing found |  |
| 21 | Pumpkin Cream Cold Foam | 2123369 | foam | Nothing found |  |
| 22 | Raspberry Cream Cold Foam | 27516 | foam | Nothing found |  |
| 23 | Salted Caramel Cream Cold Foam | 2123557 | foam | Nothing found |  |
| 24 | Toasted Coconut Cream Cold Foam | 34849 | foam | Nothing found |  |
| 25 | Vanilla Protein Cold Foam | 28493 | foam | Nothing found |  |
| 26 | Vanilla Sweet Cream Cold Foam | 2123166 | foam | Nothing found |  |
| 27 | Dragonfruit Fruit Inclusions | 2122719 | inclusion | Nothing found |  |
| 28 | Frappuccino® Chips | 46 | inclusion | Nothing found |  |
| 29 | Mango-Pineapple Pearls | 40664 | inclusion | Nothing found |  |
| 30 | Strawberry Fruit Inclusions | 2121344 | inclusion | Nothing found |  |
| 31 | Strawberry Puree | 2121850 | inclusion | Nothing found |  |
| 32 | Peach Juice Blend | 2123075 | juice | Nothing found |  |
| 33 | Lemonade | 2122378 | lemonade | Nothing found |  |
| 34 | 2% Milk | 63 | milk | Non-US, derivable by difference | Not US. Derivable by difference only: Canada 2016 Caffè Latte rows minus Espresso rows (Solo 5 / Doppio 10 cal). Milk in a Caffè Latte, calories: Short 100-5=95, Tall 150-5=145, Grande 190-10=180, Venti 240-10=230. Rounded inputs; amount of milk per size not stated. |
| 35 | Coconutmilk | 1306 | milk | Non-US, derivable by difference | Not US. Derivable by difference only: Canada 2016 Caffè Latte rows minus Espresso rows (Solo 5 / Doppio 10 cal). Milk in a Caffè Latte, calories: Short 70-5=65, Tall 110-5=105, Grande 140-10=130, Venti 170-10=160. Rounded inputs. |
| 36 | Oatmilk | 2122556 | milk | Nothing found |  |
| 37 | Whole Milk | 67 | milk | Non-US, derivable by difference | Not US. Derivable by difference only: Canada 2016 Caffè Latte rows minus Espresso rows (Solo 5 / Doppio 10 cal). Milk in a Caffè Latte, calories: Short 110-5=105, Tall 180-5=175, Grande 230-10=220, Venti 290-10=280. Rounded inputs. |
| 38 | Lavender Powder | 2123815 | powder | Nothing found |  |
| 39 | Matcha Powder | 47 | powder | Non-US official value (Canada/UK), no US value | Not US. "Matcha Green Tea Powder" 1 scoop: 25 cal, 0.1 g fat, 6 g carbs, 5 g sugar, 0.3 g protein, 25 mg caffeine (Canada 2016 Master List; same in Canada 2012 brochure). |
| 40 | Orange Vanilla Powder | 40666 | powder | Nothing found |  |
| 41 | Vanilla Bean Powder | 48 | powder | Nothing found |  |
| 42 | Dark Caramel Sauce | 2122694 | sauce | Nothing found |  |
| 43 | Mocha Sauce | 650 | sauce | Non-US official value (Canada/UK), no US value | Not US. "Mocha Syrup" 1 pump: 35 cal, 0.5 g fat, 7 g carbs, 1 g fiber, 5 g sugar, 1 g protein, 5 mg caffeine (Canada 2016 Master List). Canada 2012 brochure gave 25 cal. UK 2011 "Bar Mocha Syrup" 1 pump (1/2 fl oz, 17 g): 26 kcal, 6 g carbs, 5 g sugar. |
| 44 | Pistachio Sauce | 2123373 | sauce | Nothing found |  |
| 45 | Pumpkin Sauce | 101 | sauce | Nothing found |  |
| 46 | White Chocolate Mocha Sauce | 112 | sauce | Nothing found |  |
| 47 | Classic Syrup | 94 | sweetener | Non-US generic row only (syrup did not exist or was not named then) | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. Classic is not named in either list. |
| 48 | Honey Blend Syrup | 2123154 | sweetener | Nothing found |  |
| 49 | Banana Syrup | 28582 | syrup | Non-US generic row only (syrup did not exist or was not named then) | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 50 | Brown Sugar Syrup | 2123422 | syrup | Non-US generic row only (syrup did not exist or was not named then) | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 51 | Caramel Syrup | 91 | syrup | Non-US official value (Canada/UK), no US value | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 52 | Cinnamon Dolce Syrup | 93 | syrup | Non-US official value (Canada/UK), no US value | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 53 | Hazelnut Syrup | 96 | syrup | Non-US official value (Canada/UK), no US value | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 54 | Horchata Syrup | 27524 | syrup | Non-US generic row only (syrup did not exist or was not named then) | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 55 | Mango Syrup | 2121333 | syrup | Non-US generic row only (syrup did not exist or was not named then) | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 56 | Pecan Syrup | 2123907 | syrup | Non-US generic row only (syrup did not exist or was not named then) | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 57 | Sugar-Free Caramel Syrup | 1211 | syrup | Non-US official value (Canada/UK), no US value | Not US. Generic "Flavoured Sugar-Free Syrup", 1 pump: 0 cal, 0 g carbs, 0 g sugar, 5 mg sodium (Canada 2016 Master List). UK 2011: 0 kcal. |
| 58 | Sugar-Free Vanilla Syrup | 109 | syrup | Non-US official value (Canada/UK), no US value | Not US. Generic "Flavoured Sugar-Free Syrup", 1 pump: 0 cal, 0 g carbs, 0 g sugar, 5 mg sodium (Canada 2016 Master List). UK 2011: 0 kcal. |
| 59 | Toasted Coconut Syrup | 2122191 | syrup | Non-US generic row only (syrup did not exist or was not named then) | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 60 | Vanilla Syrup | 111 | syrup | Non-US official value (Canada/UK), no US value | Not US. Generic "Flavoured Syrup", 1 pump: 20 cal, 0 g fat, 5 g carbs, 5 g sugar, 0 g protein (Canada 2016 Master List; same in Canada 2012 brochure). UK: 1 pump (1/4 fl oz, 10 g) 20 kcal, 5 g carbs, 5 g sugar (UK 2011 PDF). Not named per flavor. |
| 61 | Chai | 92 | tea base | Nothing found |  |
| 62 | Caramel Crunch Topping | 2123051 | topping | Nothing found |  |
| 63 | Cinnamon Dolce Sprinkles | 137 | topping | Nothing found |  |
| 64 | Cookie Crumble Topping | 207 | topping | Nothing found |  |
| 65 | Pecan Crunch Topping | 2123909 | topping | Nothing found |  |
| 66 | Pumpkin Spice Topping | 135 | topping | Nothing found |  |
| 67 | Salted Brown-Buttery Topping | 2123372 | topping | Nothing found |  |
| 68 | Toasted Coconut Flakes | 191 | topping | Nothing found |  |
| 69 | Whipped Cream | 125 | topping | US derivable by difference (Tall cold only) + non-US official | US 2015, by difference: Tall Green Tea Frappuccino, 2% milk, starbucks.com drink page: with whip 310 cal / 10 g fat / 6 g sat / 40 mg chol / 50 g carbs / 48 g sugar / 5 g protein; no whip 230 / 2.5 / 1 / 10 / 48 / 47 / 4. Difference (cold Tall whip): 80 cal, 7.5 g fat, 5 g sat, 30 mg chol, 2 g carbs, 1 g sugar, 1 g protein. Caveat: the two pages are 19 days apart and only the later one shows a Sweetened/Unsweetened selector. Also not US: Hot Short 50 / Tall 60 / Grande-Venti 70 cal; Cold Tall 80 / Grande-Venti 110 cal. Cold Grande-Venti: 11 g fat, 7 g sat, 3 g carbs, 2 g sugar, 1 g protein (Canada 2016 Master List; same calories in Canada 2012 brochure). UK 2011 by weight: hot Short 16 g 52 kcal, cold Grande 35 g 114 kcal. |

Notes on the table:
- The Canadian/UK syrup row is a single generic "Flavoured Syrup" row. It is not split by flavor, and Classic is not named. Brown Sugar, Pecan, Banana, Horchata, Mango and Toasted Coconut syrups did not exist in those years.
- Milk values are the milk share of a Canadian Caffè Latte, worked out from rounded figures. The amount of milk per size is not stated, so they are not per-ounce values.
- Nothing at all was found for cold foams, sweet cream, refresher bases, lemonade, peach juice, inclusions/pearls/puree, Frappuccino Roast, Frappuccino Chips, chai, honey blend, oatmilk, the newer powders and sauces, or the 8 toppings other than whipped cream. Mocha and caramel drizzle have non-US rows only.

## (c) Tried and empty / not finished

- `starbucks.com/menu/nutrition-info`: no captures at all, with or without www. `www.starbucks.com/menu/nutrition` (2010–2016), `/menu/nutrition/drink` (2015–2024), `/promo/nutrition` (2016–2021), `/menu/nutrition/20-under-200`: no PDF links to nutrition files (only the CA Supply Chains Act PDF and bottled-water quality reports). `/menu/nutrition-information` (2026) is a JS shell.
- `www.starbucks.com/menu/catalog/nutrition?drink=…` and `nutrition.ajax` (2010–2020): list views of default drinks only.
- Old US drink pages: per-selection nutrition is server-side and only exists where the exact query URL was archived (38 URLs, 1 whip pair).
- Ordering API 2019–2026: nutrition per size only (see source 6). `openapi.starbucks.com`: only store-locator and search captures.
- customerservice.starbucks.com: 476 archived answer IDs. URL keywords pointed to 4 nutrition answers, all without numbers.
- **Not finished: the globalassets PDF sweep.** The CDX lists 977 PDF URLs under `globalassets.starbucks.com/assets/`, mostly opaque hash names. I read the title metadata through HTTP range requests (first/last 40–60 KB) for **157 of 977**. Results are in `raw/cdx/globalassets-pdf-title-scan.tsv`. That turned up a **US** "SBX15-151473 Nutrition Brochure BOB Card US" (2015, `0f331575caa24563a446f6e6c0f6455b.PDF`). It is the US **food** brochure ("Nutrition by the Plate") and has no beverages (`raw/pdf/us-food-nutrition-brochure-2015.pdf`). It also found an "Ireland Nutritional Information-HL" (2021) and the Canadian master list. The US beverage twin ("Nutrition by the Cup", same SBX series) is the most promising lead left, but the Wayback Machine slowed to about 1–2 minutes per range request, so the other 820 PDFs were not checked. Most titled ones so far are governance and supplier documents.
- **Gap pass (2026-12-10): the globalassets PDF sweep is now complete.** All of the remaining PDFs were downloaded in full and the text of their first two pages was read: 56 from around Sep 2015 plus 884 others, 940 rows in all. The log is in `raw/cdx/globalassets-pdf-full-sweep.tsv`, one row per PDF with capture timestamp, URL, page count, keyword hits and the opening text. **No US beverage nutrition PDF was found.** Every drinks nutrition PDF found is non-US:
  - UK seasonal "Starbucks Beverage Nutrition Information", 2011 to FY19/2021 editions (kJ/kcal, skimmed/semi-skimmed)
  - German "Nährwerte" drink lists, 2011–2016
  - Canada bakery and beverage lists, including a 2017 Frappuccino sheet with Size/Milk/Whip/Extras columns in mL
  - Ireland, France, Spain/Catalonia/Portugal allergen sheets, Turkey and Brazil
  - **Unreadable:** 31 rows. 14 captures are cut off by the archive at exactly 1 MB or about 10 MB; they are Adobe Illustrator CS6 artwork files with no readable title. 17 more are cut off or broken.
  - The 69-component counts are unchanged: US official 0, US derivable 1, non-US official 19, non-US derivable 3, nothing 46.
  - Paused at Tef's request before the last step, a full-text US-marker check of the ~320 PDFs the sweep kept. It can be resumed.
