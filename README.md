# pstack for OpenCode

An OpenCode port of [pstack](https://github.com/cursor/plugins/tree/main/pstack), Lauren Tan's ([poteto](https://x.com/poteto)) Cursor plugin. The skills, playbooks, principles, guide and agents are the upstream files, unchanged. An adapter maps each Cursor name to OpenCode, in the same way as the official Claude Code tree.

Upstream: `cursor/plugins` at the commit in [`UPSTREAM`](./UPSTREAM) (pstack 0.15.51). License: MIT, see [`pstack/LICENSE`](./pstack/LICENSE).

## What you get

| Cursor | OpenCode |
|---|---|
| 60 skills, such as `poteto-mode`, `arena`, `swarm`, `interrogate`, and 24 `principle-*` skills | 60 skills, loaded from `opencode/skills` through the `skills` array in `opencode.json` |
| `/poteto-mode`, `/setup-pstack`, `/poteto-help`, and the other slash skills | 60 commands, `/poteto-mode` and so on. Each one loads the skill with the same name. |
| `poteto-agent` and `comment-sicko` subagents | The same two agents, as `mode: subagent` |
| `/poteto-mode` as a Custom Mode (Option+Enter, Use as Mode) | The `poteto-mode` primary agent. Select it with Tab. It loads the `poteto-mode` skill at each new task. |
| `/loop` and scheduled Cursor Automations | OpenCode automations (`tools.automation.create` in Code Mode) |
| `make-bot-ui` webhook routines | The page server sends each event to the session with `opencode api post /api/session/<id>/prompt` |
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

A GitHub Actions workflow, [`sync-upstream.yml`](./.github/workflows/sync-upstream.yml), checks `cursor/plugins` every 6 hours:

- When upstream is unchanged, it does nothing.
- When upstream changed and the generator passes, it commits the new `pstack/`, `opencode/` and `UPSTREAM` to `main`.
- When the generator fails, it opens a PR named `chore: sync upstream pstack (<version>)` with the failure. This usually means a skill now uses a Cursor name that `docs/harness/opencode.md` has no row for. Add the row, run `node scripts/generate-opencode-tree.mjs`, and commit `opencode/` on that branch.

To run it now, use **Actions > Sync upstream pstack > Run workflow**, or run the same steps locally:

```bash
./scripts/sync-upstream.sh
```

Your local copy picks up a sync with `git pull`. OpenCode reads the skills and commands from this folder, so no reinstall is needed. Run `./install.sh` again only when upstream adds a skill, so its command gets linked.

## Layout

| Path | What it is |
|---|---|
| `pstack/` | Upstream pstack, unchanged |
| `docs/harness/opencode.md` | The OpenCode adapter |
| `scripts/generate-opencode-tree.mjs` | Builds `opencode/` from `pstack/` and the adapter |
| `scripts/sync-upstream.sh` | Pulls the latest upstream `pstack/` and regenerates `opencode/` |
| `opencode/` | Generated. Do not edit by hand. |
| `install.sh` | Links the tree into `~/.config/opencode` |

## Differences from Cursor

- OpenCode has no todo tool. Skills that open a todo list keep it in the reply.
- Bugbot setup and Cursor cloud agents are not available. A step that needs one is skipped with a one-line note. `environment: "cloud"` workers run in git worktrees.
- Automations triggered by Slack or GitHub events run only when a connected MCP server sends that event. Otherwise the step is skipped with a one-line note.
- `pstack/automations/benny` is not installed. It is a pack of Cursor Automations triggered by Slack messages, and it needs a Slack MCP server that sends events.
- Transcripts come from `opencode session list` and `opencode session export`, not `~/.cursor/projects`.
- Fable and Gemini 4 Neon seats run on another listed model or the parent model when your providers do not offer them. `/setup-pstack` tells you which.
