#!/usr/bin/env bash
# Pull the latest pstack from cursor/plugins into pstack/, record it in UPSTREAM, and regenerate opencode/.
# Exit 0: up to date or synced. Exit 2: synced pstack/, but the generator failed (usually a missing adapter row).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="https://github.com/cursor/plugins"
current="$(awk '{print $2}' "$ROOT/UPSTREAM")"
latest="$(git ls-remote "$REPO" HEAD | cut -f1)"

if [ "$current" = "$latest" ]; then
	echo "pstack is up to date at $current"
	exit 0
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git clone --quiet --depth 1 --filter=blob:none --sparse "$REPO" "$work/plugins"
git -C "$work/plugins" sparse-checkout set pstack
rsync -a --delete "$work/plugins/pstack/" "$ROOT/pstack/"

version="$(node -p "require('$ROOT/pstack/plugin.json').version")"
printf '%s %s pstack %s\n' "$REPO" "$latest" "$version" > "$ROOT/UPSTREAM"
sed -i.bak -E "s/\(pstack [0-9][0-9.]*\)/(pstack $version)/" "$ROOT/README.md" && rm -f "$ROOT/README.md.bak"
echo "pstack $version at $latest"

node "$ROOT/scripts/generate-opencode-tree.mjs" || exit 2
