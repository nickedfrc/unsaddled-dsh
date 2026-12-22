#!/bin/sh
set -eu
UNSADDLED_PREPARE_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
if [ ! -d "$UNSADDLED_PREPARE_ROOT/vendor" ]; then
  python3 "$UNSADDLED_PREPARE_ROOT/scripts/vendor-runtime.py"
fi
mkdir -p "$UNSADDLED_PREPARE_ROOT/.build-cache"
swiftc -O -target "$(uname -m)-apple-macos14.0" -module-cache-path "$UNSADDLED_PREPARE_ROOT/.build-cache" "$UNSADDLED_PREPARE_ROOT/native/ImageEngine.swift" -o "$UNSADDLED_PREPARE_ROOT/plugins/native-image/image-engine"
mkdir -p "$UNSADDLED_PREPARE_ROOT/vendor/dsh/node_modules/unsaddled-native-image"
cp -R "$UNSADDLED_PREPARE_ROOT/plugins/native-image/." "$UNSADDLED_PREPARE_ROOT/vendor/dsh/node_modules/unsaddled-native-image/"
python3 - "$UNSADDLED_PREPARE_ROOT" <<'PY'
from pathlib import Path
import sys
root=Path(sys.argv[1]);p=root/'vendor/dsh/node_modules/@deepseek-ai/dsh-attachment-local/lib/index.js'
s=p.read_text().replace('createLazyRequire("sharp", import.meta.url)','createLazyRequire("unsaddled-native-image", import.meta.url)')
s=s.replace('mediaType === "image/webp" ? pipeline.webp({','mediaType === "image/png" ? pipeline.png({').replace('hasAlpha ? "image/webp" : "image/jpeg"','hasAlpha ? "image/png" : "image/jpeg"')
p.write_text(s)
PY
swiftc -O -module-cache-path "$UNSADDLED_PREPARE_ROOT/.build-cache" "$UNSADDLED_PREPARE_ROOT/native/PrepareIcon.swift" -o "$UNSADDLED_PREPARE_ROOT/.build-cache/prepare-icon"
"$UNSADDLED_PREPARE_ROOT/.build-cache/prepare-icon" "$UNSADDLED_PREPARE_ROOT/assets/icon.png" "$UNSADDLED_PREPARE_ROOT/assets/icon-macos.png" "$UNSADDLED_PREPARE_ROOT/assets/icon-preview.png"
python3 "$UNSADDLED_PREPARE_ROOT/scripts/build-icons.py"
python3 "$UNSADDLED_PREPARE_ROOT/scripts/collect-notices.py"
python3 "$UNSADDLED_PREPARE_ROOT/scripts/fetch-upstream-notices.py"
npm install --prefix "$UNSADDLED_PREPARE_ROOT/vendor/portable-images" --omit=dev --ignore-scripts --no-audit --no-fund jimp@2.3.1
python3 "$UNSADDLED_PREPARE_ROOT/scripts/collect-portable-notices.py"
python3 "$UNSADDLED_PREPARE_ROOT/scripts/finish-notices.py"
"$UNSADDLED_PREPARE_ROOT/vendor/node/bin/node" "$UNSADDLED_PREPARE_ROOT/scripts/collect-font-notices.cjs"
python3 "$UNSADDLED_PREPARE_ROOT/scripts/apply-branding.py"
python3 "$UNSADDLED_PREPARE_ROOT/scripts/apply-workspace.py"
python3 "$UNSADDLED_PREPARE_ROOT/scripts/apply-model-compat.py"
python3 "$UNSADDLED_PREPARE_ROOT/scripts/apply-composer-slot.py"
