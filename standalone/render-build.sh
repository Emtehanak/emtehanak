#!/usr/bin/env bash
# ============================================================================
# Emtehanak — Render build script
# ============================================================================
# Render builds from a fresh Git checkout, where /opt/hatch does not
# exist — but package.json points the @hatch/space-sdk dependency at a
# Muse-local path (file:/opt/hatch/.../space-sdk.tgz). This script:
#   0. restores the repo's binary files (images + the vendored SDK
#      tarball) from their base64 text twins (<file>.b64) whenever the
#      binary itself is missing — the GitHub upload path used for this
#      repo carries text files only, so every binary ships with a .b64
#      twin and is recreated here, before anything needs it,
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

# --- step 0: recreate missing binaries from their .b64 twins ---------------
# Runs BEFORE bun install: the vendored space-sdk.tgz is one of the
# binaries, and bun install needs it in place. Existing binaries are
# never overwritten — a checkout that already has them (e.g. a full
# clone with the real files) skips every decode.
restored=0
while IFS= read -r -d '' b64; do
  target="${b64%.b64}"
  if [ ! -s "$target" ]; then
    base64 -d "$b64" > "$target"
    restored=$((restored + 1))
  fi
done < <(find . -name '*.b64' -not -path './node_modules/*' -not -path './.git/*' -print0)
echo "render-build: restored $restored binary file(s) from .b64 twins"
[ -f standalone/vendor/space-sdk.tgz ] || {
  echo "render-build: standalone/vendor/space-sdk.tgz is missing and no .b64 twin restored it" >&2
  exit 1
}
# The client build's actionFields macro loads server/src/actions.ts,
# whose `@space/privileged` import resolves (tsconfig paths, honoured
# by Bun ≥ 1.4 — see BUN_VERSION in render.yaml) to the generated
# contract descriptor. That file is generated inside Muse, so a copy
# is checked into this repo; without it the client build cannot run.
[ -f server/.generated/privileged.contract.ts ] || {
  echo "render-build: server/.generated/privileged.contract.ts is missing — it is checked into the repo and must be uploaded with the rest of the tree" >&2
  exit 1
}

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
