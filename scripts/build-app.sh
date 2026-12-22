#!/bin/sh
set -eu
UNSADDLED_BUILD_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
exec node "$UNSADDLED_BUILD_ROOT/scripts/build-desktop.cjs"
