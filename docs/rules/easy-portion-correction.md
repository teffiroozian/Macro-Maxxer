# Easy portion correction

Approved by Tef on 2026-12-05. This is a documented exception to "official numbers only".

Restaurants such as Taco Bell offer an "Easy" (light) portion of an ingredient. In Taco Bell's own item data, Easy is
exactly half of Regular: 1,308 of 1,461 Easy values match to four decimal places. The other 153 are exactly 0 (105) or
exactly double (48), never anything in between. Those are data-entry errors on the restaurant's side.

Rule for every importer:

1. If the published Easy value is half of Regular (within 2%), use it as published.
2. If it is exactly 0 or exactly double Regular, use half of the published Regular value instead. Macros are halved
   the same way. This applies Taco Bell's own rule to its own number; nothing is estimated from outside data.
3. Any other Easy value is held: the Easy option is not shown, and the item is listed in the known gaps for review.
4. Every corrected value is marked in the data as `calculated: half of regular`, with the restaurant's original Easy
   number, so it stays traceable. When the restaurant fixes its number, the next import uses the published value.

Implemented in `scripts/pipeline/trial/config-import.mjs` (ingredient edits, `byCount[0.5]`).
