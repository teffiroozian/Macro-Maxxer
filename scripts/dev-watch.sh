#!/bin/bash
# Runs an npm dev script and restarts it when its memory gets too high.
# Usage: scripts/dev-watch.sh <npm-script> [limit-in-MB]
# Example: scripts/dev-watch.sh dev:ios:staged 2500
# Ctrl+C stops everything.

SCRIPT="${1:-dev:ios:staged}"
LIMIT_MB="${2:-${DEV_MEM_LIMIT_MB:-2500}}"
CHECK_EVERY=15

child=""

# All descendant PIDs of a process, including itself.
tree() {
  local pid="$1"
  echo "$pid"
  for c in $(pgrep -P "$pid" 2>/dev/null); do tree "$c"; done
}

# Total memory of the process tree, in MB.
tree_mb() {
  local pids
  pids=$(tree "$1" | tr '\n' ',' | sed 's/,$//')
  [ -z "$pids" ] && { echo 0; return; }
  ps -o rss= -p "$pids" 2>/dev/null | awk '{s+=$1} END {print int(s/1024)}'
}

stop_child() {
  [ -z "$child" ] && return
  local pids
  pids=$(tree "$child")
  kill $pids 2>/dev/null
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    kill -0 "$child" 2>/dev/null || break
    sleep 1
  done
  kill -9 $(tree "$child") 2>/dev/null
  wait "$child" 2>/dev/null
  child=""
}

trap 'echo; echo "[dev-watch] stopping"; stop_child; exit 0' INT TERM

while true; do
  echo "[dev-watch] starting npm run $SCRIPT (restarts above ${LIMIT_MB} MB)"
  npm run "$SCRIPT" &
  child=$!
  while kill -0 "$child" 2>/dev/null; do
    sleep "$CHECK_EVERY"
    mb=$(tree_mb "$child")
    if [ "$mb" -gt "$LIMIT_MB" ]; then
      echo "[dev-watch] using ${mb} MB, over ${LIMIT_MB} MB, restarting"
      stop_child
      break
    fi
  done
  if [ -n "$child" ]; then
    echo "[dev-watch] server exited, stopping"
    exit 1
  fi
  sleep 2
done
