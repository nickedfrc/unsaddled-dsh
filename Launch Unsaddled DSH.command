#!/bin/sh
set -eu
UNSADDLED_LAUNCH_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
cd "$UNSADDLED_LAUNCH_ROOT"
exec node scripts/run-desktop.cjs
