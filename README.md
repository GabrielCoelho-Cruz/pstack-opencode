# pstack for OpenCode

An OpenCode port of [pstack](https://github.com/cursor/plugins/tree/main/pstack), Lauren Tan's ([poteto](https://x.com/poteto)) Cursor plugin. The skills, playbooks, principles, guide and agents are the upstream files, unchanged. An adapter maps each Cursor name to OpenCode, in the same way as the official Claude Code tree.

Upstream: `cursor/plugins` at the commit in [`UPSTREAM`](./UPSTREAM) (pstack 0.15.51). License: MIT, see [`pstack/LICENSE`](./pstack/LICENSE).

## What you get

| Cursor | OpenCode |
|---|---|
| 60 skills, such as `poteto-mode`, `arena`, `swarm`, `interrogate`, and 24 `principle-*` skills | 60 skills, loaded from `opencode/skills` through the `skills` array in `opencode.json` |
| `/poteto-mode`, `/setup-pstack`, `/poteto-help`, and the other slash skills | 60 commands, `/poteto-mode` and so on. Each one loads the skill with the same name. |
| `poteto-agent` and `comment-sicko` subagents | The same two agents, as `mode: subagent` |
| `~/.cursor/rules/pstack-models.mdc` | `~/.config/opencode/pstack-models.md`, loaded through `instructions` |
| Cursor tool and field names in the skills | [`docs/harness/opencode.md`](./docs/harness/opencode.md), the adapter. Each skill that uses a Cursor name links to it. |

Two skill IDs change so that they do not shadow other skills with the same name: `tdd` is `pstack-tdd` and `teach` is `pstack-teach`. The commands stay `/tdd` and `/teach`.

## Install

Requires OpenCode 2 and Node. Some skills also use `bun` (`poteto-mode/scripts/watch-pr`, `statechart`), `gh`, and `rg`.

```bash
git clone https://github.com/GabrielCoelho-Cruz/pstack-opencode ~/code/pstack-opencode
cd ~/code/pstack-opencode
./install.sh
```

`install.sh` does three things:

1. It links `opencode/agents/*.md` and `opencode/commands/*.md` into `~/.config/opencode/agents` and `~/.config/opencode/commands`. It keeps a file with the same name that is not from pstack, and links the pstack file as `pstack-<name>.md`.
2. It adds `opencode/skills` to the `skills` array and `~/.config/opencode/pstack-models.md` to the `instructions` array of `~/.config/opencode/opencode.json`. It saves a backup as `opencode.json.bak-pstack`.
3. With `--clean-broken`, it also removes broken symlinks to an old pstack copy in `~/.config/opencode/skills`.

Then, in OpenCode:

1. Run `/setup-pstack`. Pick a budget and the models for each role. It writes `~/.config/opencode/pstack-models.md`.
2. Use `/poteto-mode <task>` for any work that needs rigor.

To remove it, run `./install.sh --uninstall`.

## Update from upstream

```bash
git clone https://github.com/cursor/plugins /tmp/cursor-plugins
rsync -a --delete /tmp/cursor-plugins/pstack/ pstack/
node scripts/generate-opencode-tree.mjs
```

Record the new commit in `UPSTREAM`. The generator fails when a skill starts to use a Cursor name that the adapter has no row for. Add the row to `docs/harness/opencode.md`, then run it again. `node scripts/generate-opencode-tree.mjs --check` fails when `opencode/` is out of date.

## Layout

| Path | What it is |
|---|---|
| `pstack/` | Upstream pstack, unchanged |
| `docs/harness/opencode.md` | The OpenCode adapter |
| `scripts/generate-opencode-tree.mjs` | Builds `opencode/` from `pstack/` and the adapter |
| `opencode/` | Generated. Do not edit by hand. |
| `install.sh` | Links the tree into `~/.config/opencode` |

## Differences from Cursor

- OpenCode has no todo tool. Skills that open a todo list keep it in the reply.
- Cursor Automations, Bugbot setup and Cursor cloud agents are not available. A step that needs one is skipped with a one-line note. `environment: "cloud"` workers run in git worktrees.
- `pstack/automations/benny` is not installed. It is a set of Cursor Automations.
- Transcripts come from `opencode session list` and `opencode session export`, not `~/.cursor/projects`.
- Fable and Gemini 4 Neon seats run on another listed model or the parent model when your providers do not offer them. `/setup-pstack` tells you which.
