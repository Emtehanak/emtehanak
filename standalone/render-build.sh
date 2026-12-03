#!/usr/bin/env bash
# ============================================================================
# Emtehanak — Render build script
# ============================================================================
# Render builds from a fresh Git checkout, where /opt/hatch does not
# exist — but package.json points the @hatch/space-sdk dependency at a
# Muse-local path (file:/opt/hatch/.../space-sdk.tgz). This script:
#   1. temporarily rewrites that ONE dependency line to the vendored copy
#      shipped in this repo (standalone/vendor/space-sdk.tgz — the exact
#      same package bytes),
#   2. installs dependencies and builds the client bundle + the
#      standalone server bundle,
#   3. restores package.json / bun.lock so the checkout stays pristine.
# The running service then starts with: bun standalone/dist/server.js
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

cp package.json package.json.render-backup
if [ -f bun.lock ]; then cp bun.lock bun.lock.render-backup; fi
restore() {
  mv package.json.render-backup package.json
  if [ -f bun.lock.render-backup ]; then mv bun.lock.render-backup bun.lock; fi
}
trap restore EXIT

sed -i 's#file:/opt/hatch/skills/spaces/ts-runtime/dist/space-sdk.tgz#file:./standalone/vendor/space-sdk.tgz#' package.json
grep -q "standalone/vendor/space-sdk.tgz" package.json || {
  echo "render-build: could not rewrite the space-sdk dependency path" >&2
  exit 1
}

bun install
# The client bundler (@hatch/space-sdk/build) refuses to run unless its
# HATCH_SPACES_BUILD_DRIVER switch is set — that guard exists to stop
# hand-building the Muse-hosted artifact instead of publishing it
# through the artifact pipeline. This script is the opposite case: an
# EXTERNAL deployment build (Render), which is exactly what the switch
# exists to allow; the platform version is read from space.json.
HATCH_SPACES_BUILD_DRIVER=1 bun run build:client
bun run build:standalone

echo "render-build: done — client/dist and standalone/dist are ready"
