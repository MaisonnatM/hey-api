#!/usr/bin/env bash

# Run publint and attw on every published package, failing on any finding.
# tsdown runs both during build but only logs warnings. Run after building packages.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ATTW="@arethetypeswrong/cli@0.18.5"
tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT

failed=0
for package_json in "$ROOT_DIR"/packages/*/package.json; do
  dir=$(dirname "$package_json")
  if [ "$(node -p "require('$package_json').private === true")" = true ]; then
    continue
  fi

  name=$(node -p "require('$package_json').name")
  echo "📦 $name"
  (
    cd "$dir"
    tarball=$(pnpm pack --pack-destination "$tmpdir" | tail -n 1)
    pnpm -w exec publint run "$dir" --pack pnpm --strict
    pnpm dlx "$ATTW" "$tarball" --profile esm-only --ignore-rules cjs-resolves-to-esm
  ) || failed=1
done

if [ "$failed" -ne 0 ]; then
  echo "❌ publint or attw reported problems"
  exit 1
fi

echo "✅ All published packages pass publint and attw"
