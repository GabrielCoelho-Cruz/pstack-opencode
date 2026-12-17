#!/usr/bin/env node

// Builds opencode/ from the vendored upstream pstack/ tree, after cursor/plugins' generate-pstack-harness-trees.mjs.
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PSTACK = join(ROOT, "pstack");
const SKILLS = join(PSTACK, "skills");
const OUT = join(ROOT, "opencode");
const ADAPTER_SOURCE = join(ROOT, "docs", "harness", "opencode.md");
const ADAPTER = "docs/harness/opencode.md";
const GUIDE = "docs/guide";
const COMMAND = "node scripts/generate-opencode-tree.mjs";
const GITHUB = "https://github.com/cursor/plugins";
const LINK = /\]\(([^)\s]+)\)/g;
// These IDs would shadow skills of the same name from other sources, because the `skills` config entry has the highest precedence.
const RENAMES = { tdd: "pstack-tdd", teach: "pstack-teach" };
const README = `# pstack OpenCode tree

This folder is generated from \`pstack/skills\`, \`pstack/agents\`, \`pstack/${GUIDE}\`, \`pstack/README.md\`, \`pstack/LICENSE\`, \`pstack/plugin.json\`, and \`${ADAPTER}\`. Do not edit it by hand.

OpenCode loads \`skills/\` through the \`skills\` array in \`opencode.json\`, and \`install.sh\` links \`agents/\` and \`commands/\` into \`~/.config/opencode/\`. A relative link to a pstack file that the tree leaves out, such as \`pstack/automations\`, points at that file on GitHub \`main\` instead.

After editing those sources, run \`${COMMAND}\` from the repository root and commit the result.
`;

const TERMS = [
  { key: "`Task`", re: /`Task`|\bTask (tool|subagent|call)/ },
  { key: "`AskQuestion`", re: /AskQuestion/ },
  { key: "todolist", re: /\btodo ?list\b/i },
  { key: "generalPurpose", re: /generalPurpose/ },
  { key: "poteto-agent", re: /poteto-agent/ },
  { key: "comment-sicko", re: /comment-sicko/ },
  { key: "`readonly: true`", re: /readonly: (true|false)|readonly\/Ask/ },
  { key: "`environment: \"cloud\"`", re: /environment: "(cloud|local)"/ },
  { key: "cloud_base_branch", re: /cloud_base_branch/ },
  { key: "`run_in_background: true`", re: /run_in_background/ },
  { key: "`resume`", re: /`resume`/ },
  { key: "`file_attachments`", re: /file_attachments/ },
  { key: "claude-", re: /\bclaude-[a-z]+-\d/ },
  { key: "grok-", re: /\bgrok-\d/ },
  { key: "gpt-", re: /\bgpt-\d/ },
  { key: "inherit-parent", re: /inherit-parent/ },
  { key: "pstack-models.mdc", re: /pstack-models\.mdc/ },
  { key: ".cursor/skills/", re: /\.cursor\/skills/ },
  { key: "~/.cursor/plugins/", re: /\.cursor\/plugins|\.cursor-plugin/ },
  { key: ".cursor/rules/", re: /\.cursor\/rules|always-applied rule/ },
  { key: "agent-transcripts", re: /agent-transcripts|\.cursor\/projects/ },
  { key: "Cursor-only features", re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool/ },
  { key: "Plan Mode", re: /Plan Mode/ },
  { key: "allow_multiple", re: /allow_multiple/ },
  { key: "principle skill", re: /\*\* principle skill/ },
  { key: "image-generation tool", re: /image-generation tool/ },
  { key: "/visualize", re: /\/visualize\b/ },
  { key: "Embed a screenshot", re: /[Ee]mbed(ded)? (screenshots|the video|a video)/ },
  { key: "`/loop`", re: /`\/loop/ },
  { key: "`create-skill`", re: /create-skill/ },
  { key: "`deslop`", re: /deslop/ },
  { key: "`control-ui`", re: /control-ui|control-cli|the control skill|matching control skill/ },
  { key: "Cancel or stop a subagent", re: /cancel any nested subagents|[Rr]eplace a stuck agent/ },
  { key: "Project worker", re: /Project worker/ },
  { key: "Path-scoped rules", re: /path-scoped rules/ },
  { key: "the root agent's store", re: /root agent's store/ },
  { key: "Application Support/Cursor", re: /Application Support\/Cursor/ },
  { key: "worktree-audit.sh", re: /worktree-audit\.sh/ },
  { key: "sidebar", re: /pinned and active chats|from the user or sidebar/ },
  { key: "Cmd+Shift+I", re: /Cmd\+Shift\+I/ },
  { key: "`update_state`", re: /update_state/ },
  { key: "SendToUser", re: /SendToUser/ },
  { key: "A routine wake", re: /\[routine\]|webhook_event/ },
  { key: "scheduled automation", re: /scheduled automation/ },
  { key: "/add-plugin", re: /\/add-plugin/ },
  { key: "Custom Modes", re: /Custom Mode/ },
];
const ROUTE_KEY = "Run another pstack skill";
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name === ".DS_Store" || name === "node_modules") return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function file(path) {
  return { bytes: readFileSync(path), executable: (statSync(path).mode & 0o111) !== 0 };
}

function frontmatter(text) {
  const block = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!block) return { fields: {}, body: text };
  // Raw YAML values, with indented continuation lines kept, so they can be written back unchanged.
  const fields = {};
  let key;
  for (const line of block[1].split("\n")) {
    const match = line.match(/^([a-z_-]+):\s*(.*)$/);
    if (match) [, key, fields[match[1]]] = match;
    else if (key && /^\s/.test(line)) fields[key] += `\n${line}`;
  }
  return { fields, body: text.slice(block[0].length) };
}

const unquote = (value) => value?.trim().replace(/^(["'])(.*)\1$/, "$2");
const skills = readdirSync(SKILLS).filter((name) => existsSync(join(SKILLS, name, "SKILL.md")));
const id = (skill) => RENAMES[skill] ?? skill;

function classify(skill) {
  const dir = join(SKILLS, skill);
  const others = skills.filter((name) => name !== skill).join("|");
  const route = new RegExp(`the \\*\\*(?<bold>${others})\\*\\* skill|\`/(?<command>${others})\``, "g");
  const linksToSkill = (line, name) => line.includes(`(../${name}/`);
  const namesBareSkill = (line) =>
    [...line.matchAll(route)].some(({ groups }) => !linksToSkill(line, groups.bold ?? groups.command));
  const usesCursorNames = new Set();
  for (const path of walk(dir).filter((path) => path.endsWith(".md"))) {
    const text = readFileSync(path, "utf8");
    for (const term of TERMS) if (term.re.test(text)) usesCursorNames.add(term.key);
    if (text.split("\n").some(namesBareSkill)) usesCursorNames.add(ROUTE_KEY);
  }
  const text = readFileSync(join(dir, "SKILL.md"), "utf8");
  return { usesCursorNames, wrap: usesCursorNames.size > 0 && /^# /m.test(text) };
}

const classes = new Map(skills.map((skill) => [skill, classify(skill)]));
const problems = [];
const users = new Map();
for (const [skill, { usesCursorNames, wrap }] of classes) {
  if (usesCursorNames.size > 0 && !wrap) problems.push(`skills/${skill}/SKILL.md uses Cursor names but has no H1`);
  for (const key of usesCursorNames) users.set(key, [...(users.get(key) ?? []), skill]);
  const name = unquote(frontmatter(readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8")).fields.name);
  if (name !== skill) problems.push(`skills/${skill}/SKILL.md has name ${JSON.stringify(name ?? "")}, not its folder name ${skill}`);
  if (!SKILL_NAME.test(id(skill)) || id(skill).length > 64) problems.push(`skills/${skill} has an ID that is not lowercase words joined by hyphens, at most 64 characters`);
}
for (const agent of readdirSync(join(PSTACK, "agents"))) {
  const text = readFileSync(join(PSTACK, "agents", agent), "utf8");
  for (const term of TERMS) if (term.re.test(text)) users.set(term.key, [...(users.get(term.key) ?? []), `agents/${agent}`]);
}
const adapter = readFileSync(ADAPTER_SOURCE, "utf8");
for (const [key, using] of users) {
  if (!adapter.includes(key)) problems.push(`OpenCode adapter has no row for ${key}, used by ${using.join(", ")}`);
}
for (const [from, to] of Object.entries(RENAMES)) {
  if (!adapter.includes(`\`${from}\` is \`${to}\``)) problems.push(`OpenCode adapter does not name the ${from} -> ${to} rename`);
}
for (const problem of problems) console.log(`FAIL ${problem}`);
if (problems.length > 0) process.exit(1);

// The tree path for a pstack-relative source path. Skill folders take their OpenCode ID.
function place(path) {
  const parts = path.split("/");
  if (parts[0] === "skills" && parts[1] in RENAMES) parts[1] = RENAMES[parts[1]];
  return parts.join("/");
}

// The pstack-relative path that a relative link in `from` points at, if that path exists.
function resolve(from, href) {
  const target = href.replace(/[#?].*/, "");
  if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) return undefined;
  const path = posix.join(posix.dirname(from), target).replace(/\/$/, "");
  return existsSync(join(PSTACK, path)) ? path : undefined;
}

function has(sources, path) {
  return sources.has(path) || [...sources].some((key) => key.startsWith(`${path}/`));
}

function skillText(skill, text) {
  const { fields } = frontmatter(text);
  let out = text;
  if (skill in RENAMES) out = out.replace(/^name:.*$/m, `name: ${RENAMES[skill]}`);
  if (classes.get(skill).wrap) {
    const line =
      `In OpenCode, read [the OpenCode adapter](../../${ADAPTER}) once per session before you follow this skill. ` +
      `Its path is \`${ADAPTER}\` two folders above this skill's base directory, not inside it. ` +
      "It maps the Cursor names in pstack skills to OpenCode.";
    out = out.replace(/^(# .*)\n+/m, `$1\n\n${line}\n\n`);
  }
  return { out, fields };
}

// The Cursor plugin search in poteto-agent.md, and its OpenCode replacement.
const PLUGIN_SEARCH =
  /With no path, before any other work, search `~\/\.cursor\/plugins\/` for a file whose path ends in `skills\/poteto-mode\/SKILL\.md`\. If more than one file matches, use the copy whose `\.cursor-plugin\/plugin\.json` has the highest `version`\./;
const SKILL_LOAD =
  "With no path, before any other work, load the `poteto-mode` skill with the `skill` tool. " +
  "The tool reports its base directory, `<pstack>/skills/poteto-mode`, so `<pstack>` is two levels up. " +
  "If the tool refuses the ID, find `skills/poteto-mode/SKILL.md` under the `skills` entries in `~/.config/opencode/opencode.json`. " +
  "Then read `<pstack>/docs/harness/opencode.md` once. It maps the Cursor names in pstack to OpenCode.";

function agentText(name, text) {
  const { fields, body } = frontmatter(text);
  const head = ["---", `description: ${fields.description}`, "mode: subagent", "---", ""].join("\n");
  if (name !== "poteto-agent.md") return head + body;
  if (!PLUGIN_SEARCH.test(body)) {
    console.log("FAIL agents/poteto-agent.md no longer has the Cursor plugin search sentence");
    process.exit(1);
  }
  return head + body.replace(PLUGIN_SEARCH, SKILL_LOAD);
}

function commandText(skill, description) {
  return [
    "---",
    `description: ${description}`,
    "---",
    "",
    `Use the \`skill\` tool to load the \`${id(skill)}\` skill, then follow it. Treat this as the user typing \`/${skill}\` in Cursor.`,
    "",
    "$ARGUMENTS",
    "",
  ].join("\n");
}

// Cursor's Custom Mode keeps /poteto-mode on every turn. In OpenCode that is a primary agent.
const MODE_AGENT = [
  "---",
  "description: pstack's poteto-mode on every task, like Cursor's Custom Mode. Select it with Tab.",
  "mode: primary",
  "---",
  "",
  "You are in pstack's poteto-mode, the OpenCode form of Cursor's Custom Mode. Before you work on a new task, load the `poteto-mode` skill with the `skill` tool and follow it. The OpenCode adapter is `docs/harness/opencode.md` two folders above that skill's base directory. A casual question or a follow-up inside the current task does not need a new load. When the user says \"new task\", load it again and match a fresh playbook.",
  "",
].join("\n");

function render() {
  const sources = [
    ...walk(SKILLS),
    ...walk(join(PSTACK, "agents")),
    ...walk(join(PSTACK, GUIDE)),
    join(PSTACK, "README.md"),
    join(PSTACK, "LICENSE"),
    join(PSTACK, "plugin.json"),
  ].map((path) => relative(PSTACK, path));
  const sourceSet = new Set(sources);
  const files = new Map();
  for (const path of sources) {
    const entry = file(join(PSTACK, path));
    const parts = path.split("/");
    let text = path.endsWith(".md") ? entry.bytes.toString("utf8") : undefined;
    if (parts[0] === "skills" && parts[2] === "SKILL.md" && parts.length === 3) {
      const { out, fields } = skillText(parts[1], text);
      text = out;
      files.set(`commands/${parts[1]}.md`, { bytes: Buffer.from(commandText(parts[1], fields.description)), executable: false });
    }
    if (parts[0] === "agents") text = agentText(parts[1], text);
    if (text !== undefined) {
      // Relative links follow the renamed folders. Links to pstack files outside the tree point at GitHub main.
      text = text.replace(LINK, (link, href) => {
        const target = resolve(path, href);
        if (!target || target.split("/")[0] === "..") return link;
        const suffix = href.slice(href.search(/[#?]|$/));
        if (!has(sourceSet, target)) {
          const kind = statSync(join(PSTACK, target)).isDirectory() ? "tree" : "blob";
          return `](${GITHUB}/${kind}/main/pstack/${target}${suffix})`;
        }
        let moved = posix.relative(posix.dirname(place(path)), place(target)) || ".";
        if (href.replace(/[#?].*/, "").endsWith("/")) moved += "/";
        return `](${moved}${suffix})`;
      });
      entry.bytes = Buffer.from(text);
    }
    files.set(place(path), entry);
  }
  files.set(ADAPTER, file(ADAPTER_SOURCE));
  files.set("agents/poteto-mode.md", { bytes: Buffer.from(MODE_AGENT), executable: false });
  return files;
}

const files = render();
const rendered = new Map([["TREE.md", { bytes: Buffer.from(README), executable: false }]]);
const dangling = [];
for (const [path, entry] of files) {
  rendered.set(path, entry);
  if (!path.endsWith(".md")) continue;
  for (const [, href] of entry.bytes.toString("utf8").matchAll(LINK)) {
    const target = href.replace(/[#?].*/, "");
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    const resolved = posix.join(posix.dirname(path), target).replace(/\/$/, "");
    if (resolved.startsWith("..")) continue;
    if (!files.has(resolved) && ![...files.keys()].some((key) => key.startsWith(`${resolved}/`))) {
      if (existsSync(join(PSTACK, resolved))) dangling.push(`opencode/${path} links to ${href}, which is not in the tree`);
    }
  }
}
for (const link of dangling) console.log(`FAIL ${link}`);
if (dangling.length > 0) process.exit(1);

if (process.argv.includes("--check")) {
  const onDisk = new Map(existsSync(OUT) ? walk(OUT).map((path) => [relative(OUT, path), file(path)]) : []);
  const drifted = [...new Set([...rendered.keys(), ...onDisk.keys()])].sort().filter((path) => {
    const [want, have] = [rendered.get(path), onDisk.get(path)];
    return !want || !have || !want.bytes.equals(have.bytes) || want.executable !== have.executable;
  });
  for (const path of drifted.slice(0, 20)) console.log(`opencode/${path}`);
  if (drifted.length > 0) {
    console.log(`opencode/ is out of date. Run \`${COMMAND}\` and commit the result.`);
    process.exit(1);
  }
  console.log("opencode/ is up to date.");
} else {
  rmSync(OUT, { recursive: true, force: true });
  for (const [path, { bytes, executable }] of rendered) {
    mkdirSync(dirname(join(OUT, path)), { recursive: true });
    writeFileSync(join(OUT, path), bytes);
    chmodSync(join(OUT, path), executable ? 0o755 : 0o644);
  }
  const wrapped = [...classes.values()].filter(({ wrap }) => wrap).length;
  console.log(`${skills.length} skills, ${wrapped} SKILL.md files with the adapter line, ${skills.length} commands`);
}
