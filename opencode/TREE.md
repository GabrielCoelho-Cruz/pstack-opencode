# pstack OpenCode tree

This folder is generated from `pstack/skills`, `pstack/agents`, `pstack/docs/guide`, `pstack/README.md`, `pstack/LICENSE`, `pstack/plugin.json`, and `docs/harness/opencode.md`. Do not edit it by hand.

OpenCode loads `skills/` through the `skills` array in `opencode.json`, and `install.sh` links `agents/` and `commands/` into `~/.config/opencode/`. A relative link to a pstack file that the tree leaves out, such as `pstack/automations`, points at that file on GitHub `main` instead.

After editing those sources, run `node scripts/generate-opencode-tree.mjs` from the repository root and commit the result.
