# Overriding a restaurant's published nutrition

Agreed with Tef on 2026-12-11. The default rule stays strict: the app shows the restaurant's own current numbers. This is the one exception.

## When an override is allowed

Only when the restaurant's own published data contradicts itself, for example:

- The calories don't match the protein, carbs and fat printed beside them (4P + 4C + 9F is off by more than 20%).
- A smaller size has more calories than a bigger size of the same item.
- Two of the restaurant's own current sources disagree, and only one of them is internally consistent.

An override never replaces a number just because it looks high or low, and never uses third-party data.

## What the replacement can be

Only another first-party number from the same restaurant whose calories and macros agree with each other. That can be an older official panel (an Internet Archive copy of the restaurant's own page counts) or another of its own current sources. Sizes that depend on it are rescaled from it.

## Manual review and approval (required)

1. The import flags the conflict and does not change anything on its own.
2. The review lists the item, the conflicting numbers and their sources, and the proposed replacement with its source.
3. Tef approves each override. Record who approved it and the date in the restaurant's import config, next to the override.
4. The overridden values are marked Estimated in the app, with a note saying why.
5. Drop the override once the restaurant publishes consistent numbers.

## Overrides so far

| Restaurant | Item | Restaurant's number | Override | Approved |
|---|---|---|---|---|
| MOD Pizza | Caesar, Regular | 428 cal (its macros add up to 684) | 660 cal, MOD's 2025 panel | Tef, 2026-12-11 |
| MOD Pizza | Italian Chop, Regular | 375 cal (its macros add up to 496) | 470 cal, MOD's 2025 panel | Tef, 2026-12-11 |
| MOD Pizza | Garden, Regular | 125 cal (its macros add up to 172) | 170 cal, MOD's 2025 panel | Tef, 2026-12-11 |
| Burger King | Chicken Nuggets 4/6/10/20 pc, fiber | 4/6/11/21 g (1 g per nugget, against 12 g carbs per 4 pc; store menu and nutrition explorer agree) | 0 (<1)/1/2/5 g, BK's 2022 nutrition guide | Tef, 2026-12-13 |
| Chick-fil-A | Buttery Biscuit (sold alone, and the biscuit you can swap on breakfast sandwiches) | 350 cal, 53 g carbs, 16 g sugar on the Dec 2026 nutrition table (+60 cal, +16 g carbs, +12 g sugar, one jelly packet over the Aug table) | 290 cal, Chick-fil-A's ordering app panel for the same item (no jelly in its ingredients) | Tef, 2026-12-15 |
| Chick-fil-A | English Muffin (same) | 200 cal, 43 g carbs, 13 g sugar on the Dec 2026 table | 140 cal, ordering app panel | Tef, 2026-12-15 |
| Taco Bell | Flamin' Hot Mini Taco Salad, Flamin' Hot Grilled Cheese Burrito, Fritos Flamin' Hot (and Fritos as an add-in on 38 items) | 0 Cal on the Dec 15 2026 menu cards and item pages; table row, label and calculator ingredient gone, items still sold | Taco Bell's own Dec 3 2026 panels (430 / 720 / 80 cal) and calculator profile, carried over | Tef, 2026-12-15 |
| Taco Bell | Birria Dipping Quesadilla inside the Discovery Luxe Box (with broth, no Red Sauce) | 500 cal on its page, no macros published alone | Table row (with Red Sauce, 520) minus Red Sauce's own label | Tef, 2026-12-15 |
| Taco Bell | Butter Chicken as an ingredient (Butter Chicken Chalupa and Quesadilla; Estimated only when it is edited) | Normal portion 0 cal, while its Easy is 35 and Extra is 140 | 70 cal (twice Easy, half Extra), macros from Taco Bell's calculator | Tef, 2026-12-15 |
| Panda Express | Cantonese BBQ Brisket (sold alone and in the BBQ Brisket Rangoon Nachos) | 410 cal only; not in Panda's nutrition table | 14 g carbs and 5 g saturated fat: a press review's nachos total (62 g, 15 g) minus Panda's own numbers for 6 rangoons (48 g, 10 g). Confirmed the same day: Panda's store menu prints exactly 14 g and 5 g | Tef, 2026-12-29 |
| Panda Express | Grilled Mandarin Salmon | 190 cal, 18 g protein, 7 g carbs, 2 g saturated fat on its store menu; no total fat | 10 g total fat: (190 - 18x4 - 7x4) / 9 | Tef, 2026-12-29 |

The King Jr. nugget meals drop by the same amounts (fiber 7 → 3 and 9 → 4). The BK import applies it from `nutritionOverride` in `data/restaurants/staging/bk/import.config.json` (the 6 pc nuggets sold only in meals included), so a re-import keeps it.

The Large sizes of all three salads and the Small Italian Chop are rescaled from these. The engine change is in `data/restaurants/staging/mod/import.config.json` (`salads.list.<salad>."Regular (entrée)".estimated`) on the data branch.

The Chick-fil-A overrides live in `data/restaurants/staging/chick-fil-a/import.config.json` (`reviewed.nutritionOverrides`) and drop out on their own once the table matches the ordering app again.

The Taco Bell entries live in `data/restaurants/staging/tacobell/import.config.json` (`carriedOver`, `carriedOverIngredients`, `derivedParts`). They are not contradictions but missing first-party numbers; they follow the same review, show as Estimated, and drop out once Taco Bell publishes the numbers again.
