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
  name=$(node -p "const p = require(process.argv[1]); p.private ? '' : p.name" "$package_json")
  [ -n "$name" ] || continue

  echo "📦 $name"
  # Packages are already built; skip prepack so pack does not rebuild them.
  tarball=$(pnpm -C "$(dirname "$package_json")" pack --pack-destination "$tmpdir" --json --ignore-scripts | node -p "JSON.parse(require('fs').readFileSync(0, 'utf8')).filename")
  pnpm -C "$ROOT_DIR" exec publint run "$tarball" --strict || failed=1
  # Same attw options as the packages' tsdown configs.
  pnpm dlx "$ATTW" "$tarball" --profile esm-only --ignore-rules cjs-resolves-to-esm || failed=1
done

if [ "$failed" -ne 0 ]; then
  echo "❌ publint or attw reported problems"
  exit 1
fi

echo "✅ All published packages pass publint and attw"
