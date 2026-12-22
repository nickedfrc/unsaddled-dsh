#!/bin/sh
set -eu
UNSADDLED_PACKAGE_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
exec python3 "$UNSADDLED_PACKAGE_ROOT/scripts/package-desktop.py"
