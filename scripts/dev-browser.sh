#!/usr/bin/env bash
# Open a fresh Chrome (Chrome for Testing) with the unpacked extension and some test pages.
# Usage: scripts/dev-browser.sh        (re-run after each change; restarts the dev browser)
# Override the browser: CHROME_BIN=/path/to/chrome scripts/dev-browser.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROFILE="$ROOT/.dev-profile"
CHROME_BIN="${CHROME_BIN:-$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac-arm64/"Google Chrome for Testing.app"/Contents/MacOS/"Google Chrome for Testing" 2>/dev/null | tail -1)}"
[ -x "$CHROME_BIN" ] || { echo "No Chrome for Testing found; set CHROME_BIN (branded Chrome 137+ ignores --load-extension)"; exit 1; }

pkill -f -- "--user-data-dir=$PROFILE" 2>/dev/null || true
pkill -f "scripts/dev-server.js" 2>/dev/null || true
sleep 1

nohup node "$ROOT/scripts/dev-server.js" >/dev/null 2>&1 &
sleep 0.5
nohup "$CHROME_BIN" \
  --user-data-dir="$PROFILE" \
  --load-extension="$ROOT/extension" \
  --use-mock-keychain --password-store=basic \
  --no-first-run --no-default-browser-check \
  "http://localhost:8765/" \
  "https://www.spiegel.de/" \
  "https://www.faz.net/aktuell/" \
  "https://taz.de/" \
  "https://www.tagesspiegel.de/" \
  "https://www.zeit.de/index" \
  "https://www.google.com/search?q=AfD" \
  >/dev/null 2>&1 &
echo "Dev browser started (profile: $PROFILE). Extension ID is shown at chrome://extensions."
