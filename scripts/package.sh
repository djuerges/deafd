#!/usr/bin/env bash
# Build a Chrome Web Store upload zip: dist/deafd-<version>.zip
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")
mkdir -p dist
rm -f "dist/deafd-$version.zip"
(cd extension && zip -r "../dist/deafd-$version.zip" . -x "*.DS_Store")
echo "dist/deafd-$version.zip"
