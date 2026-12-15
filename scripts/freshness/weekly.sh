#!/bin/zsh
# Weekly menu check, run by the LaunchAgent com.macromaxxer.menu-check (Mondays 08:00).
# Runs npm run freshness:menu in this worktree, logs to data/freshness/weekly.log, shows a macOS notification with
# the summary plus how many items the app is behind (vs-app.mjs), and opens the report only when something changed.
# On the month's first run it then runs npm run freshness:nutrition (about an hour) and shows a second notification.
# It never commits, pushes or publishes, and does not touch any dev server. Turn off: launchctl bootout gui/$(id -u)/com.macromaxxer.menu-check
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT" || exit 1
export PATH="${MM_NODE_BIN:-$HOME/.nvm/versions/node/v24.21.0/bin}:/usr/bin:/bin:/usr/sbin:/sbin"
LOG="$ROOT/data/freshness/weekly.log"
mkdir -p "$ROOT/data/freshness"
{
  echo "=== $(date '+%Y-%m-%d %H:%M:%S') weekly menu check"
  npm run -s freshness:menu
  echo "exit $?"
} >> "$LOG" 2>&1
REPORT="$ROOT/data/freshness/reports/$(date -u +%Y-%m-%d).md"
if [[ ! -f "$REPORT" ]]; then
  osascript -e 'display notification "The run wrote no report; see data/freshness/weekly.log" with title "Macro Maxxer menu check"'
  exit 0
fi
SUMMARY=("${(@f)$(node scripts/freshness/summarize.mjs "$REPORT")}")
TEXT="${SUMMARY[1]//\"/\'}"
# The app's current menus (read only) against the live lists just saved. Offline: the last fetched copy is used.
GIT_TERMINAL_PROMPT=0 git fetch -q origin feature/ios-app:refs/remotes/origin/feature/ios-app >> "$LOG" 2>&1 || echo "fetch failed: comparing with the last fetched app data" >> "$LOG"
BEHIND="$(node scripts/freshness/vs-app.mjs --summary 2>> "$LOG" | tail -1)"
TEXT="$TEXT. ${${BEHIND:-App comparison failed, see weekly.log}//\"/\'}"
echo "summary: $TEXT" >> "$LOG"
osascript -e "display notification \"$TEXT\" with title \"Macro Maxxer menu check\""
[[ "${SUMMARY[2]}" == "changed" ]] && open "$REPORT"

# Monthly: live calories and macros against the app. Once per calendar month: the first Monday, or the next run if the
# Mac was off then. MM_NUTRITION=1 forces it, MM_NUTRITION=0 skips it. caffeinate keeps the Mac awake until it is done.
LAST="$(node -p 'JSON.parse(fs.readFileSync("data/freshness/nutrition-last.json")).finishedAt.slice(0,7)' 2>/dev/null)"
if [[ "${MM_NUTRITION:-}" == 1 || ( "${MM_NUTRITION:-}" != 0 && "$LAST" != "$(date -u +%Y-%m)" ) ]]; then
  echo "=== $(date '+%Y-%m-%d %H:%M:%S') monthly nutrition check" >> "$LOG"
  if caffeinate -i npm run -s freshness:nutrition >> "$LOG" 2>&1; then
    NUTRITION="$(node -p 'JSON.parse(fs.readFileSync("data/freshness/nutrition-last.json")).summary')"
    osascript -e "display notification \"${NUTRITION//\"/\'}\" with title \"Macro Maxxer calorie check\""
    [[ "$(node -p 'JSON.parse(fs.readFileSync("data/freshness/nutrition-last.json")).changed')" == true ]] && open "$(ls -t data/freshness/reports/nutrition-*.md | head -1)"
  else
    osascript -e 'display notification "The monthly calorie check stopped; see data/freshness/weekly.log" with title "Macro Maxxer calorie check"'
  fi
fi
exit 0
