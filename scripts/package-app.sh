#!/bin/sh
set -eu
UNSADDLED_PACKAGE_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
UNSADDLED_PACKAGE_BUILD=${1:-"$UNSADDLED_PACKAGE_ROOT/dist"}
UNSADDLED_PACKAGE_APP="$UNSADDLED_PACKAGE_BUILD/Unsaddled DSH.app"
if [ ! -d "$UNSADDLED_PACKAGE_APP" ]; then
  "$UNSADDLED_PACKAGE_ROOT/scripts/build-app.sh" "$UNSADDLED_PACKAGE_BUILD"
fi
codesign --verify --deep --strict "$UNSADDLED_PACKAGE_APP"
mkdir -p "$UNSADDLED_PACKAGE_ROOT/downloads"
UNSADDLED_PACKAGE_ZIP="$UNSADDLED_PACKAGE_ROOT/downloads/Unsaddled-DSH-v0.1.0-macOS-$(uname -m).zip"
ditto -c -k --sequesterRsrc --keepParent "$UNSADDLED_PACKAGE_APP" "$UNSADDLED_PACKAGE_ZIP"
UNSADDLED_PACKAGE_NAME=$(basename "$UNSADDLED_PACKAGE_ZIP")
(cd "$UNSADDLED_PACKAGE_ROOT/downloads" && shasum -a 256 "$UNSADDLED_PACKAGE_NAME" > "$UNSADDLED_PACKAGE_NAME.sha256")
printf '%s\n' "$UNSADDLED_PACKAGE_ZIP"
