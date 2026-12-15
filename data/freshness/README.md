# Weekly menu check

`npm run freshness:menu` lists every restaurant's current item names, fingerprints its nutrition PDFs and writes `reports/<date>.md` (see `scripts/freshness/menu-check.mjs`). `scripts/freshness/weekly.sh` runs it and shows a macOS notification; `scripts/freshness/com.macromaxxer.menu-check.plist` schedules that for Mondays 08:00 (install steps in the file).

Turn the weekly run off: `launchctl bootout gui/$(id -u)/com.macromaxxer.menu-check`

The weekly run also compares the live lists with the app (`origin/feature/ios-app`) and adds "App behind: <restaurant> <count>" to the notification; names are in `reports/app-vs-live-<date>.md`. Differences already reviewed are in `app-known-diffs.json` and are not counted. After refreshing a restaurant, review what is left and run `node scripts/freshness/vs-app.mjs --accept <id>`. The job runs from this worktree, so keep the folder.
