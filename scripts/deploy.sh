#!/usr/bin/env bash
# Tests, builds and publishes dist/ to the gh-pages branch, which GitHub Pages serves at
# https://ryuk.live (public/CNAME). Run from a clean checkout of the branch you want live:
#
#   npm run deploy
#
# The gh-pages branch only ever holds the latest build, so it is force-pushed each time.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Uncommitted changes: commit or stash them first, so the live site matches a commit." >&2
  exit 1
fi

npm test
npm run build

sha=$(git rev-parse --short HEAD)
origin=$(git remote get-url origin)
name=$(git config user.name || echo deploy)
email=$(git config user.email || echo deploy@localhost)
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
cp -r dist/. "$out"

git -C "$out" init -q -b gh-pages
git -C "$out" add -A
git -C "$out" -c user.name="$name" -c user.email="$email" commit -q -m "Deploy $sha"
git -C "$out" push -q -f "$origin" gh-pages
echo "Published $sha to gh-pages. GitHub Pages usually updates within a minute or two."
