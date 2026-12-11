#!/bin/sh
# Builds the Safari app + extension unsigned (checks that the Xcode project compiles).
# For a signed release use Xcode: set your team, Product > Archive (see safari/README.md).
set -e
cd "$(dirname "$0")/../safari/DeAfD"
xcodebuild -scheme DeAfD -configuration Release CODE_SIGNING_ALLOWED=NO build | tail -3
