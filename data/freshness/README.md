# Weekly menu check

`npm run freshness:menu` lists every restaurant's current item names, fingerprints its nutrition PDFs and writes `reports/<date>.md` (see `scripts/freshness/menu-check.mjs`). `scripts/freshness/weekly.sh` runs it and shows a macOS notification; `scripts/freshness/com.macromaxxer.menu-check.plist` schedules that for Mondays 08:00 (install steps in the file).

Turn the weekly run off: `launchctl bootout gui/$(id -u)/com.macromaxxer.menu-check`
