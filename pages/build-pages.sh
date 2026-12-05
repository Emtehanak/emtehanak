#!/usr/bin/env bash
# ============================================================================
# Emtehanak — GitHub Pages build script
# ============================================================================
# Builds the STATIC edition of the platform and assembles the deployable
# site in ./site :
#
#   site/index.html      the app shell (with the static-edition flag set)
#   site/assets/…        the built client bundle (relative paths, so the
#                        site works under the /emtehanak/ project path)
#   site/banks/*.json    the 86 question banks + the Qur'an file, fetched
#                        by the browser on demand (one file per exam)
#   site/404.html        SPA fallback (a copy of index.html)
#   site/.nojekyll       stop GitHub Pages from running Jekyll
#
# There is NO server in this edition: sign-in, accounts and progress run
# against Supabase (Auth + tables) from the browser, and the login codes
# are emailed by Supabase through the project's Brevo SMTP. See
# PUBLISHING.md for the full picture and the honest feature list.
#
# The build mirrors standalone/render-build.sh's approach for building
# outside Muse: restore binaries from their .b64 twins, point the
# @hatch/space-sdk dependency at the vendored copy in this repo, build,
# then restore package.json / bun.lock untouched.
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

# --- step 0: recreate missing binaries from their .b64 twins ---------------
restored=0
while IFS= read -r -d '' b64; do
  target="${b64%.b64}"
  if [ ! -s "$target" ]; then
    base64 -d "$b64" > "$target"
    restored=$((restored + 1))
  fi
done < <(find . -name '*.b64' -not -path './node_modules/*' -not -path './.git/*' -not -path './site/*' -print0)
echo "pages-build: restored $restored binary file(s) from .b64 twins"
[ -f standalone/vendor/space-sdk.tgz ] || {
  echo "pages-build: standalone/vendor/space-sdk.tgz is missing and no .b64 twin restored it" >&2
  exit 1
}
[ -f server/.generated/privileged.contract.ts ] || {
  echo "pages-build: server/.generated/privileged.contract.ts is missing — it is checked into the repo and must be uploaded with the rest of the tree" >&2
  exit 1
}

# --- step 1: point the space-sdk dependency at the vendored copy -----------
cp package.json package.json.pages-backup
if [ -f bun.lock ]; then cp bun.lock bun.lock.pages-backup; fi
restore() {
  mv package.json.pages-backup package.json
  if [ -f bun.lock.pages-backup ]; then mv bun.lock.pages-backup bun.lock; fi
}
trap restore EXIT

sed -i 's#file:/opt/hatch/skills/spaces/ts-runtime/dist/space-sdk.tgz#file:./standalone/vendor/space-sdk.tgz#' package.json
grep -q "standalone/vendor/space-sdk.tgz" package.json || {
  echo "pages-build: could not rewrite the space-sdk dependency path" >&2
  exit 1
}

# --- step 2: install + build the client bundle ------------------------------
bun install
# Same external-deployment build switch as the standalone build: the
# bundler's guard exists to stop hand-building the Muse-hosted artifact;
# this is the opposite case (an external static deployment build).
HATCH_SPACES_BUILD_DRIVER=1 bun run build:client

# --- step 3: assemble the static site ---------------------------------------
rm -rf site
mkdir -p site/banks
cp -r client/dist/. site/
cp server/data/*.json site/banks/

# Mark the bundle as the static edition BEFORE the app script runs: the
# client checks this flag (client/src/edition.ts) and routes its actions
# to the in-browser Supabase backend instead of a platform server.
grep -q '<script type="module"' site/index.html || {
  echo "pages-build: built index.html has no module script tag to anchor the static flag" >&2
  exit 1
}
sed -i 's#<script type="module"#<script>window.__EMTEHANAK_STATIC__=true;</script><script type="module"#' site/index.html
grep -q "__EMTEHANAK_STATIC__" site/index.html || {
  echo "pages-build: static flag injection failed" >&2
  exit 1
}

# Home-screen icon = the platform logo. Without a web app manifest
# and icon files, Android Chrome invents a grey letter tile for
# "Add to Home screen" (the owner saw a grey "G" on his phone).
# Ship the logo-derived PNGs (pages/icon-*.png, restored from their
# .b64 twins in step 0 like every binary in this repo) plus the
# manifest, and link them from the built shell before the 404 copy
# is made, so both pages carry them.
cp pages/icon-192.png pages/icon-512.png pages/apple-touch-icon.png pages/manifest.webmanifest site/
grep -q 'rel="manifest"' site/index.html || sed -i 's|</head>|<link rel="manifest" href="./manifest.webmanifest" /><link rel="icon" type="image/png" sizes="192x192" href="./icon-192.png" /><link rel="apple-touch-icon" href="./apple-touch-icon.png" /><meta name="theme-color" content="#0e6b5c" /></head>|' site/index.html
grep -q 'rel="manifest"' site/index.html || {
  echo "pages-build: home-screen icon link injection failed" >&2
  exit 1
}

# SPA fallback + no Jekyll processing.
cp site/index.html site/404.html
touch site/.nojekyll

echo "pages-build: done — static site assembled in ./site"
du -sh site | cut -f1 | xargs echo "pages-build: site size:"
