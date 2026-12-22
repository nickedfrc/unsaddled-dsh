#!/bin/sh
set -eu
UNSADDLED_BUILD_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
UNSADDLED_BUILD_OUT=${1:-"$UNSADDLED_BUILD_ROOT/dist"}
UNSADDLED_BUILD_APP="$UNSADDLED_BUILD_OUT/Unsaddled DSH.app"
if [ -e "$UNSADDLED_BUILD_APP" ]; then
  printf '%s\n' 'Build output already exists. Choose a new output directory.' >&2
  exit 1
fi
[ -x "$UNSADDLED_BUILD_ROOT/vendor/node/bin/node" ] || { printf '%s\n' 'Run scripts/prepare-standalone.sh first.' >&2; exit 1; }
mkdir -p "$UNSADDLED_BUILD_APP/Contents/MacOS" "$UNSADDLED_BUILD_APP/Contents/Resources/unsaddled" "$UNSADDLED_BUILD_ROOT/.build-cache"
/usr/bin/swiftc -O -target "$(uname -m)-apple-macos14.0" -module-cache-path "$UNSADDLED_BUILD_ROOT/.build-cache" "$UNSADDLED_BUILD_ROOT/native/Unsaddled.swift" -o "$UNSADDLED_BUILD_APP/Contents/MacOS/Unsaddled"
for item in bin src plugins assets native scripts tests docs vendor package.json README.md LICENSE THIRD_PARTY_NOTICES.md; do
  cp -R "$UNSADDLED_BUILD_ROOT/$item" "$UNSADDLED_BUILD_APP/Contents/Resources/unsaddled/"
done
cp "$UNSADDLED_BUILD_ROOT/assets/Unsaddled.icns" "$UNSADDLED_BUILD_APP/Contents/Resources/Unsaddled.icns"
cat > "$UNSADDLED_BUILD_APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>io.github.nickedfrc.unsaddled-dsh</string>
<key>CFBundleName</key><string>Unsaddled DSH</string>
<key>CFBundleDisplayName</key><string>Unsaddled DSH</string>
<key>CFBundleExecutable</key><string>Unsaddled</string>
<key>CFBundleIconFile</key><string>Unsaddled.icns</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSHumanReadableCopyright</key><string>Copyright © 2026 nickedfrc. Includes an interface adapted from DeepSeek Harness under the MIT License.</string>
</dict></plist>
PLIST
/usr/bin/codesign --force --sign - "$UNSADDLED_BUILD_APP"
printf '%s\n' "$UNSADDLED_BUILD_APP"
