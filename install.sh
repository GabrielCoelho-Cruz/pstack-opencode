#!/usr/bin/env bash
# Install pstack into OpenCode's global config.
#   ./install.sh                 link agents and commands, add the skills and instructions entries
#   ./install.sh --clean-broken  also remove broken pstack symlinks in ~/.config/opencode/skills
#   ./install.sh --uninstall     remove everything this script added
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TREE="$ROOT/opencode"
CONFIG_DIR="${OPENCODE_CONFIG_DIR:-$HOME/.config/opencode}"
CONFIG="$CONFIG_DIR/opencode.json"
MODELS="$CONFIG_DIR/pstack-models.md"
CLEAN_BROKEN=0
UNINSTALL=0
for arg in "$@"; do
	case "$arg" in
		--clean-broken) CLEAN_BROKEN=1 ;;
		--uninstall) UNINSTALL=1 ;;
		*) echo "unknown flag: $arg" >&2; exit 64 ;;
	esac
done

node "$ROOT/scripts/generate-opencode-tree.mjs" --check >/dev/null

mkdir -p "$CONFIG_DIR/agents" "$CONFIG_DIR/commands"
[ -f "$CONFIG" ] || printf '{\n  "$schema": "https://opencode.ai/config.json"\n}\n' > "$CONFIG"

# Adds or removes our entries in the `skills` and `instructions` arrays. Plain JSON only; a .jsonc config is left alone.
edit_config() {
	node - "$CONFIG" "$1" "$TREE/skills" "$MODELS" <<'EOF'
const fs = require("node:fs");
const [config, mode, skills, models] = process.argv.slice(2);
const json = JSON.parse(fs.readFileSync(config, "utf8"));
const entries = { skills, instructions: models };
let changed = false;
for (const [key, value] of Object.entries(entries)) {
  const list = Array.isArray(json[key]) ? json[key] : [];
  const has = list.includes(value);
  if (mode === "add" && !has) { json[key] = [...list, value]; changed = true; }
  if (mode === "remove" && has) {
    json[key] = list.filter((item) => item !== value);
    if (json[key].length === 0) delete json[key];
    changed = true;
  }
}
if (changed) {
  fs.copyFileSync(config, `${config}.bak-pstack`);
  fs.writeFileSync(config, `${JSON.stringify(json, null, 2)}\n`);
}
console.log(changed ? `updated ${config} (backup: ${config}.bak-pstack)` : `${config} already up to date`);
EOF
}

# Links one file. An existing file that is not ours is kept, and the link goes in under a pstack- prefix.
link() {
	local source="$1" dir="$2" name="$3"
	local target="$dir/$name"
	if [ -L "$target" ] && [ "$(readlink "$target")" = "$source" ]; then return; fi
	if [ -e "$target" ] || [ -L "$target" ]; then
		target="$dir/pstack-$name"
		echo "kept $dir/$name (not pstack); linked $target instead"
	fi
	ln -sfn "$source" "$target"
}

# Removes every link in a directory that points into this tree.
unlink_ours() {
	local dir="$1" entry
	for entry in "$dir"/*; do
		[ -L "$entry" ] || continue
		case "$(readlink "$entry")" in "$TREE"/*) rm "$entry" ;; esac
	done
}

if [ "$UNINSTALL" = 1 ]; then
	unlink_ours "$CONFIG_DIR/agents"
	unlink_ours "$CONFIG_DIR/commands"
	edit_config remove
	echo "pstack removed. $MODELS is kept; delete it by hand if you no longer want it."
	exit 0
fi

for file in "$TREE"/agents/*.md; do link "$file" "$CONFIG_DIR/agents" "$(basename "$file")"; done
for file in "$TREE"/commands/*.md; do link "$file" "$CONFIG_DIR/commands" "$(basename "$file")"; done
edit_config add

if [ "$CLEAN_BROKEN" = 1 ]; then
	for entry in "$CONFIG_DIR"/skills/*; do
		[ -L "$entry" ] && [ ! -e "$entry" ] || continue
		case "$(readlink "$entry")" in */pstack/*) rm "$entry"; echo "removed broken $entry" ;; esac
	done
fi

[ -f "$MODELS" ] || echo "no $MODELS yet: run /setup-pstack in OpenCode to pick models per role."
echo "pstack $(node -p "require('$TREE/plugin.json').version") installed from $TREE"
