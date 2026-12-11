#!/usr/bin/env bash
# Runs unit tests (jsdom) and end-to-end tests (real Chrome for Testing + extension).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -d node_modules ] || npm install
npm test
npm run test:e2e
