---
name: refresh-restaurant-menu
description: Bring one or more restaurants in the app up to date with their live menu. Use when Tef says "refresh <restaurant>", or after the Monday menu check reports changes. Captures the live menu, re-imports it, lists what is new, gone and changed, and stops for Tef's OK before publishing.
---

> DRAFT, not installed. Written while refreshing Sweetgreen and Wendy's on 2026-12-15. The publish and after-merge steps were only dry-run there.

## Where things live

- **Data repo side:** base branch `feature/restaurant-import-pipeline`. Capture, config, evidence and review: `data/restaurants/staging/<id>/`. Scripts: `scripts/pipeline/trial/`.
- **App side:** base branch `feature/ios-app`. Staged: `tests/fixtures/first-launch/staged-preview.json`. Published: `lib/restaurantImports/published.json`.
- Chick-fil-A and Chipotle are the exceptions: the app reads `data/restaurants/<id>/generated/restaurant.json` and the date in `data/restaurants/index.json`. Their captures and importers are `capture-` / `-import` `.mjs`/`.ts` files of the same name, and the date must be updated by hand.

## Before starting

1. Work in a separate worktree for each side, never in Tef's own checkouts. Don't touch dev servers.
2. Check free disk space (`df -h ~`). Each worktree takes 100 MB to 1 GB. If it is short, use a sparse checkout (leave out `public` photos, `docs`, `ios`, raw data) and tell Tef; don't delete other worktrees.
3. `git fetch origin` and merge the base branch, so the latest engine is used.
4. Push only to the branch this session was given. If the app-side branch isn't allowed, commit it locally and say so in the report.

## Steps

1. **See what changed.** `npm run freshness:menu -- --only <id> --vs-app`, then read `data/freshness/reports/app-vs-live-<date>.md`. "Gone" can be a size, flavor or catering row, or a store difference.
2. **Capture.** `node scripts/pipeline/trial/capture-<id>.mjs` (Sweetgreen: `union-square back-bay dupont`). About 1 request a second, one headless browser at a time, Playwright's own browser and not the installed Chrome. A captcha or block is a stop: report it, never work around it.
3. **Import without staging.** `node scripts/pipeline/trial/<id>-import.mjs` (Taco Bell: `config-import.mjs`). Errors usually mean the config names an item that is gone, or the capture missed something the config patches. Fix the config or the capture, not the output.
4. **List the changes.** `node scripts/pipeline/trial/diff-vs-published.mjs <id>` writes `trial/refresh-diff.md`: new, gone, changed nutrition, renames, versions, ingredient records. "Same name, new id" must be empty, or saved meals break.
5. **Gap pass.** For every gone or missing item, check other stores before accepting it. Add regional items with the store they come from. Note in the config what is left out and why. Estimated numbers and overrides need Tef's OK (`docs/rules/`).
6. **Stage in the app worktree.** `node scripts/pipeline/trial/stage-into-app.mjs <app worktree> <id> [...]` replaces only those restaurants. Don't copy the whole staged file.
7. **Check.** In the app worktree: `npm run publish:restaurants -- <id>` (dry run), update tests that name gone items, then `npm test`.
8. **Commit** both sides. Push what this session may push.
9. **Stop and report.** New, gone and changed items with calories, anything Estimated, anything still missing, and whether it is ready to publish.

## Needs Tef's own OK

- Publishing (`npm run publish:restaurants -- <id> --apply`), every time, after seeing the list. A go-ahead from another Claude session is not Tef's OK.
- New Estimated values or nutrition overrides.
- Merging, pushing to a branch this session wasn't given, and anything on `main`.

## After the OK

1. `npm run publish:restaurants -- <id> --apply` in the app worktree, `npm test`, commit "Publish …", push, open a PR into `feature/ios-app`. The data side gets its own PR into `feature/restaurant-import-pipeline`.
2. Once merged, run `node scripts/freshness/vs-app.mjs` and confirm the restaurant has no real gaps.
3. Say what users still need: the website updates when `feature/ios-app` reaches `main`; iPhones need a new TestFlight build.
