# Weekly menu check

`npm run freshness:menu` lists every restaurant's current item names, fingerprints its nutrition PDFs and writes `reports/<date>.md` (see `scripts/freshness/menu-check.mjs`). `scripts/freshness/weekly.sh` runs it and shows a macOS notification; `scripts/freshness/com.macromaxxer.menu-check.plist` schedules that for Mondays 08:00 (install steps in the file).

Turn the weekly run off: `launchctl bootout gui/$(id -u)/com.macromaxxer.menu-check`

The weekly run also compares the live lists with the app (`origin/feature/ios-app`) and adds "App behind: <restaurant> <count>" to the notification; names are in `reports/app-vs-live-<date>.md`. Differences already reviewed are in `app-known-diffs.json` and are not counted. After refreshing a restaurant, review what is left and run `node scripts/freshness/vs-app.mjs --accept <id>`. The job runs from this worktree, so keep the folder.

## Monthly nutrition check

`npm run freshness:nutrition` reads every restaurant's live calories, protein, carbs and fat again and compares them with the app, size by size (`reports/nutrition-<date>.md`). Listed: 10 cal or more, or 2 g or more of a macro. Estimated, calculated and approved numbers (docs/rules/nutrition-override.md) are listed separately and not counted. It runs each restaurant's own capture and import scripts in a throwaway copy (`~/Library/Caches/macro-maxxer-nutrition`) and changes no menu data.

`weekly.sh` runs it on the first Monday run of each month (`nutrition-last.json` holds the last full run) and shows its own notification. A stopped run continues with `-- --resume`; one restaurant: `-- --only <id>`.

It also looks up the items "waiting" in `app-known-diffs.json` (on the live menu, left out of the app for lack of numbers) and reports "Now has nutrition: <item>" once they are published. After adding one to the app, remove it from that list.

Limits: Panda Express is blocked. CAVA and Raising Cane's are read from their nutrition PDFs (weekly and monthly), so an item that is only on their website is not seen, and neither is a PDF published at a new address. Dave's, Wingstop and Cane's use the saved ordering menu with live PDF numbers.

## Stores

A menu read at one store misses national items that store doesn't sell (Taco Bell's Butter Chicken launch, Dec 2026). So every restaurant whose menu depends on a store is read at several, and an item is gone only when all of them lack it (`acrossStores` in `scripts/freshness/lib.mjs`):

- Taco Bell: San Jose store plus the default menu (no store picked); the capture for imports and the monthly check reads both too.
- Burger King 9866, 11000, 2500. Dave's menus for Hollywood, Chicago, Dallas. Domino's 1100, 4140, 8376. MOD 4080, 4168. Subway 1135-0, 3456-0. Sweetgreen Union Square, Back Bay, Dupont. Wingstop 947, 2391.

If one of those stores closes, the check reports an error for that restaurant: swap in another store in `scripts/freshness/sources/<id>.mjs`.
