<div align="center">

<img src="assets/banner.svg" alt="AI-Skill-Master: One AGENTS.md. Every AI tool." width="100%">

<h3>Write your AI instructions once. Claude Code, Cursor, Copilot, Gemini and Codex all follow them.</h3>

[![npm version](https://img.shields.io/npm/v/ai-skill-master?color=7f5af0&logo=npm&label=npm)](https://www.npmjs.com/package/ai-skill-master)
[![install size](https://img.shields.io/npm/unpacked-size/ai-skill-master?color=2cb67d&label=install%20size)](https://www.npmjs.com/package/ai-skill-master?activeTab=code)
[![CI](https://img.shields.io/github/actions/workflow/status/GhostCrawl3r/ai-skill-package/ci.yml?branch=main&label=CI&logo=github)](https://github.com/GhostCrawl3r/ai-skill-package/actions/workflows/ci.yml)
[![npm provenance](https://img.shields.io/badge/npm-provenance-00b4d8?logo=npm)](https://docs.npmjs.com/generating-provenance-statements)
[![Socket](https://socket.dev/api/badge/npm/package/ai-skill-master)](https://socket.dev/npm/package/ai-skill-master)
<br>
[![License: MIT](https://img.shields.io/github/license/GhostCrawl3r/ai-skill-package?color=blue)](LICENSE)
[![Node](https://img.shields.io/node/v/ai-skill-master?logo=node.js&logoColor=white&color=339933)](https://nodejs.org)
[![install scripts: none](https://img.shields.io/badge/install%20scripts-none-2cb67d)](#security)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](tsconfig.json)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-ff69b4)](CONTRIBUTING.md)

```bash
npx ai-skill-master
```

[Quick start](#quick-start) ·
[Skill catalog](#skill-catalog) ·
[Create a skill](#create-your-own-skill) ·
[Import skills](#bring-the-skills-you-already-have) ·
[Commands](#commands) ·
[Security](#security) ·
[FAQ](#faq)

</div>

---

## Why

Every AI coding tool wants its own instructions file and skills folder:

| Tool | Reads |
| ---- | ----- |
| Claude Code | `CLAUDE.md`, `.claude/skills/` |
| Cursor | `AGENTS.md`, `.cursor/skills/` |
| GitHub Copilot | `.github/copilot-instructions.md`, `.github/skills/` |
| Gemini CLI | `GEMINI.md` |
| OpenAI Codex | `AGENTS.md`, `.agents/skills/` |

Keep five copies in sync by hand and they drift. **AI-Skill-Master** keeps one source of truth, `AGENTS.md` plus `.agents/skills/`, and links every tool to it. Add a skill once, and every tool sees it immediately.

```mermaid
flowchart LR
  Existing["Existing tool files"] -->|"detect + convert"| Skills
  External["GitHub or local folder"] -->|asm import| Skills
  Wizard["asm new"] -->|generate| Skills
  Skills[".agents/skills (source)"]
  AgentsMd["AGENTS.md (source)"]
  ClaudeMd[CLAUDE.md] --> AgentsMd
  GeminiMd[GEMINI.md] --> AgentsMd
  Copilot[".github/copilot-instructions.md"] --> AgentsMd
  ClaudeSkills[".claude/skills"] --> Skills
  CursorSkills[".cursor/skills"] --> Skills
  GithubSkills[".github/skills"] --> Skills
```

## Features

- **One command setup.** `npx ai-skill-master` opens a menu; `init` creates `AGENTS.md`, `.agents/skills` and every link.
- **Works in existing repos.** Finds your Claude skills and slash commands, Cursor rules, Copilot instructions and prompts, and `CLAUDE.md`/`GEMINI.md`/`.cursorrules`. It converts them, merges them, and backs up the originals.
- **17 starter skills** inspired by the most popular community skills (humanizer, grill-me, handoff, spec-driven development), engineering workflows (debug, review, security review), guardrails against destructive actions, and token-saving rules.
- **Skill generator.** `asm new` builds a correct `SKILL.md` from four templates, with a live description counter and edit-in-your-editor.
- **Import from anywhere.** GitHub repos, subfolders, tags, URLs, Claude plugin marketplaces, or local folders. No git needed.
- **One-command updates.** `npx ai-skill-master@latest update` updates starter and imported skills with a diff first, protects your local edits, and offers the skills added since your version.
- **Safe by default.** Previews every change as a file tree, never deletes, backs up anything it replaces, has `--dry-run`, and refuses to write outside your project.
- **Windows-friendly.** Real symlinks with Developer Mode; junctions and stub files without it.
- **Scriptable.** Every prompt has a flag, so it runs in CI with `--yes`.

## Quick start

```bash
cd your-project
npx ai-skill-master
```

<div align="center">
<img src="assets/demo.svg" alt="AI-Skill-Master terminal UI: detects existing files, picks skills and tools, previews every change" width="820">
</div>

Pick **Set up this project**, choose your starter skills and tools, check the preview, and confirm. That's it: open Claude Code, Cursor, Copilot, Gemini CLI or Codex and your skills are there.

Prefer no prompts?

```bash
# Default skills, every tool, migrate existing files
npx ai-skill-master init --yes

# Exactly what you want
npx ai-skill-master init --skills grill-me,handoff,spec,plan,build --tools claude,cursor --yes

# See what would happen first
npx ai-skill-master init --all --dry-run
```

Install it globally to use the short alias:

```bash
npm i -g ai-skill-master
asm            # same as ai-skill-master
```

## What gets created

```text
your-project/
├── AGENTS.md                          # source of truth: your rules + a generated skills list
├── .agents/
│   ├── skills/                        # source of truth: one folder per skill
│   │   ├── grill-me/SKILL.md
│   │   ├── handoff/SKILL.md
│   │   ├── humanizer/SKILL.md
│   │   └── token-efficiency/SKILL.md
│   └── skills-lock.json               # only if you import skills
├── CLAUDE.md                          -> AGENTS.md
├── GEMINI.md                          -> AGENTS.md
├── .claude/skills                     -> .agents/skills
├── .cursor/skills                     -> .agents/skills
└── .github/
    ├── copilot-instructions.md        -> ../AGENTS.md
    └── skills                         -> ../.agents/skills
```

Links are relative, so they survive moving or cloning the repo. **Edit `AGENTS.md` and `.agents/`, never the links.**

`AGENTS.md` keeps what you write. AI-Skill-Master manages the part between two markers, which lists your always-on rules and skills so every agent knows what's available ([existing lists are handled too](#from-this-repo-automatic)):

```markdown
<!-- ai-skill-master:start -->
## Always-on rules
1. **token-efficiency**: Get the same result with fewer tokens. ... See `.agents/skills/token-efficiency/SKILL.md`.

## Skills
- `grill-me`: Interview the user with sharp questions before starting any work...
- `handoff`: Write a compact note that lets a fresh chat continue this work...
<!-- ai-skill-master:end -->
```

## Skill catalog

Every bundled skill is original, written for AI-Skill-Master, and inspired by community favourites ([credits](#credits)). **Always-on** skills are listed as rules in `AGENTS.md`; the rest are used on demand or by name (`/grill-me` in Claude Code, "use the grill-me skill" elsewhere). Skills marked **Default** are pre-selected in `init`.

| Skill | What it does | Type | Try it |
| ----- | ------------ | ---- | ------ |
| `humanizer` | Rewrites text so it stops sounding AI-generated: removes setup-then-reversal sentences, reflexive groups of three, hype words, throat-clearing, tidy wrap-ups. | Default | `/humanizer` + paste your draft |
| `grill-me` | Interviews you with about 20 sharp questions (why, who, scope, constraints, failure modes) before any work, then writes a brief to confirm. | Default | `/grill-me I want to build a booking page` |
| `handoff` | Writes a compact note so a fresh chat or another AI can continue, including what was tried and ruled out. | Default | `/handoff` |
| `token-efficiency` | Search before reading, read targeted ranges, never re-read or echo big output, answer tersely, suggest a handoff when context gets long. | Always-on, Default | (automatic) |
| `safe-actions` | Asks before anything destructive or hard to undo (deleting, force-pushing, resetting, dropping data, deploying), prefers reversible options, and never commits or prints secrets. | Always-on, Default | (automatic) |
| `debug` | Reproduces the bug, tests one hypothesis at a time, fixes the root cause rather than the symptom, and adds a regression test. | | `/debug the login test fails on CI` |
| `review` | Reviews a diff or PR for bugs, edge cases, breaking changes, missing tests and stale docs, ranked by severity with fixes. | | `/review` |
| `security-review` | Traces untrusted input to find injection, broken auth, exposed secrets, data leaks and risky dependencies, with severity and fixes. | | `/security-review` |
| `learn` | Turns a correction into a one-line lesson in `AGENTS.md`, so the next session doesn't repeat the mistake. | | `/learn we use pnpm, not npm` |
| `explain-codebase` | Maps an unfamiliar repo (stack, layout, entry points, commands, gotchas) and offers to save a short summary to `AGENTS.md`. | | `/explain-codebase` |
| `spec` | Interviews you and writes `docs/spec.md`, hunting edge cases people forget (time zones, refunds, double bookings, retries). | | `/spec a refund flow` |
| `plan` | Breaks the spec into small, ordered, verifiable tasks in `docs/plan.md`. | | `/plan` |
| `build` | Implements the plan one task at a time, verifying each and updating its status, so any session can resume. | | `/build` |
| `compress-prompt` | Rewrites a draft prompt or spec into the fewest tokens that keep its meaning, constraints and acceptance criteria. | | `/compress-prompt` + paste |
| `brevity` | Lead with the answer; no preamble, recaps or filler. | Always-on | (automatic) |
| `stay-on-topic` | Do exactly what was asked and flag tangents in one line. | Always-on | (automatic) |
| `testing` | Every code change writes or updates its tests and runs them before calling the task done. | Always-on | (automatic) |

```bash
asm list                     # installed and available skills
asm add spec plan build      # add more later
```

## Create your own skill

```bash
asm new
```

The wizard asks for:

1. **Name**: kebab-case. It becomes the folder name and the slash command.
2. **Description**: what it does and *when* to use it. Agents choose skills from this line alone, and a live counter keeps it under 200 characters, because tools send every description with every request.
3. **Kind**:

   | Kind | You get |
   | ---- | ------- |
   | Basic | When-to-use and rules sections |
   | Workflow | Numbered steps and a completion checklist |
   | Always-on rule | A short rules file, listed under *Always-on rules* in `AGENTS.md` |
   | With scripts | A `scripts/run.mjs` the skill tells the agent to run |

4. **Optional sections**: examples, when not to use, inputs and outputs, a verification step.
5. **Preview**: shows the rendered `SKILL.md`, then lets you write it, edit it in `$EDITOR` first, or cancel.

The skill lands in `.agents/skills/<name>/SKILL.md`, and every linked tool sees it straight away.

Non-interactive:

```bash
asm new release-notes \
  --description "Use when asked for release notes. Drafts a changelog entry from recent commits." \
  --kind workflow --sections examples,verify --yes
```

### The SKILL.md format

Skills follow the open [Agent Skills](https://agentskills.io) format that Claude Code, Cursor, Copilot and Codex share:

```markdown
---
name: release-notes             # kebab-case, matches the folder
description: Use when ... Produces ...   # 200 characters or fewer
metadata:
  category: workflow
  always-on: "true"             # optional: list under Always-on rules in AGENTS.md
---

# Release notes

Instructions the agent follows when this skill is used.
```

Anything else in the folder (scripts, templates, reference docs) travels with the skill.

## Bring the skills you already have

### From this repo (automatic)

When you run `init` in a repo that already has AI tool files, AI-Skill-Master finds them and offers to bring them in:

| Found | Becomes |
| ----- | ------- |
| `.claude/skills/*`, `.cursor/skills/*`, `.github/skills/*` | Moved to `.agents/skills/` unchanged |
| `.claude/commands/**/*.md` (slash commands) | Skills, keeping `description`, `allowed-tools`, `argument-hint` |
| `.cursor/rules/*.mdc` | Skills; rules with `alwaysApply: true` become always-on rules |
| `.github/instructions/*.instructions.md` | Skills; `applyTo: "**"` becomes always-on |
| `.github/prompts/*.prompt.md` | Skills |
| `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.github/copilot-instructions.md` | Merged into `AGENTS.md` under a "From …" heading, then replaced by links |
| Your own `## Always-on rules`, `## Skills` or `## Tool links` sections in `AGENTS.md` | Replaced by the generated list, so nothing is listed twice (the original `AGENTS.md` is backed up; choose "Keep both" to leave them) |
| Skills your `AGENTS.md` lists as always-on rules | Marked with `metadata.always-on: "true"` so they stay rules |

You choose what to migrate from a checklist grouped by tool. Originals move to `.ai-skill-master/backup/<timestamp>/`, which is added to `.gitignore`, and nothing is deleted. Files from tools you didn't select stay where they are. Run it again any time with:

```bash
asm import --local
```

### From GitHub or a folder

```bash
asm import blader/humanizer                    # a repo with one skill at the root
asm import mattpocock/skills                   # a repo with many: pick from a list
asm import mattpocock/skills --skills grilling,to-spec --yes
asm import addyosmani/agent-skills@v1.0.0      # a tag or branch
asm import owner/repo/path/to/skill            # one folder in a repo
asm import https://github.com/owner/repo/tree/main/skills/x
asm import ../shared/team-skills               # a local folder
```

- No git needed: it downloads the repo archive from GitHub. Set `GITHUB_TOKEN` for private repos or to avoid rate limits.
- Finds every `SKILL.md` in the source, including Claude plugin marketplace repos (`.claude-plugin/marketplace.json`).
- Before anything is installed, you see each skill's full `SKILL.md`, any bundled scripts are flagged, and you confirm.
- Name clashes ask you to rename, keep the existing skill, or replace it (the old copy goes to backup).

## Updating

Set up with an older version? One command brings the project up to date:

```bash
npx ai-skill-master@latest update
```

<sub>Use `@latest` so `npx` doesn't reuse an older cached copy. `update` also checks npm and tells you if a newer version is out.</sub>

It does four things, showing a diff and asking before each change:

1. **Starter skills.** Updates each installed starter skill to the version in the package you're running. Copies you haven't edited are updated straight away. Copies you've changed are kept unless you choose to replace them (or pass `--force`), and the old copy goes to backup either way. The package ships a fingerprint of every released version of each starter skill, so this works even for projects set up before `update` covered starter skills.
2. **New starter skills.** Lists the skills added since your project's version, for example `New since 1.0.0: debug, review, safe-actions…`. In the menu you get a checklist with the recommended ones ticked. With `--yes`, nothing is installed unless you add `--new` (all of them) or `--new debug,review` (just those).
3. **Imported skills.** Re-downloads each source in `.agents/skills-lock.json`, applies upstream changes, and protects your local edits the same way.
4. **AGENTS.md.** Refreshes the generated skills list.

```bash
asm update                    # everything
asm update grilling humanizer # just these skills
asm update --yes --new        # in CI or scripts: update and install every new starter skill
```

Every import is recorded in `.agents/skills-lock.json` with its source, ref, commit and a content hash. Commit this file so your team gets the same versions.

## Commands

Run `asm` with no arguments for the interactive menu. Every command also works with flags.

| Command | What it does |
| ------- | ------------ |
| `asm` | Interactive menu |
| `asm init` | Set up `AGENTS.md`, `.agents/skills` and links; migrate existing files |
| `asm add [skills...]` | Add bundled starter skills |
| `asm new [name]` | Create a skill from a template |
| `asm import [source]` | Import skills from GitHub, a URL or a folder |
| `asm import --local` | Migrate this repo's existing Claude, Cursor, Copilot and Gemini files |
| `asm update [skills...]` | Update starter and imported skills (diff first), offer new starter skills, refresh `AGENTS.md` |
| `asm list` | Show installed and available skills (`--json` for scripts) |
| `asm link` | Create or repair the links for each tool |
| `asm doctor` | Check links, skills and `AGENTS.md`; `--fix` repairs them |

<details>
<summary><b>All flags</b></summary>

| Flag | Commands | Meaning |
| ---- | -------- | ------- |
| `-C, --cwd <dir>` | all | Project folder (default: current directory) |
| `-y, --yes` | all that write | No prompts; use flags and defaults |
| `--dry-run` | all that write | Show the planned changes and stop |
| `-f, --force` | all that write | Replace conflicting skills, back up real files that block links, overwrite local edits on update |
| `-a, --all` | `init`, `add`, `import`, `link` | Everything: all skills, all tools, all found skills |
| `-s, --skills <a,b>` | `init`, `import` | Pick skills by name (`all` for every one) |
| `-t, --tools <a,b>` | `init`, `link` | `claude`, `cursor`, `copilot`, `gemini`, `codex`, or `all` |
| `--no-migrate` | `init` | Leave existing tool files alone |
| `--new [skills]` | `update` | Also install the starter skills added since your version, or only the comma-separated ones given |
| `-l, --local` | `import` | Migrate this repo instead of importing from a source |
| `-d, --description <text>` | `new` | Skill description |
| `-k, --kind <kind>` | `new` | `basic`, `workflow`, `rule`, `scripts` |
| `--sections <ids>` | `new` | `examples`, `when-not`, `io`, `verify` |
| `--category <name>` | `new` | Category stored in the skill's metadata |
| `--fix` | `doctor` | Repair broken links, refresh the skills list, drop stale lock entries |
| `--json` | `list` | Machine-readable output |

`asm doctor` exits with code 1 when it finds errors, so you can run it in CI.

</details>

## Token efficiency

Every line of `AGENTS.md` and every skill description is sent with **every** request, so a bloated setup costs you on every turn. AI-Skill-Master helps in three ways:

1. **The `token-efficiency` rule** (on by default) makes agents search before reading, read only relevant ranges, avoid re-reading files, never paste long logs back, and reply tersely. On long agent sessions, that's where most tokens go.
2. **Short descriptions.** Tools load only each skill's name and description until it's used. `asm new` and `asm doctor` keep descriptions under 200 characters.
3. **A lean `AGENTS.md`.** Skills are listed in one line each; their full instructions load only when needed.

For prompts you reuse, the `compress-prompt` skill rewrites them into fewer tokens without losing constraints.

What a skill **can't** do: rewrite your prompt before it's sent. The model reads skills after your message arrives. True in-flight compression needs a proxy between your tool and the API, which is outside this package's scope.

## Windows

- **Developer Mode on** (Settings > System > For developers): real relative symlinks, exactly like macOS and Linux.
- **Developer Mode off:** folder links become **junctions** (no admin rights needed), and file links become tiny **stub files**. `CLAUDE.md` and `GEMINI.md` contain `@AGENTS.md`, which both tools resolve as an import; the Copilot file points to `AGENTS.md`. The CLI tells you when this happens.
- AI-Skill-Master sets `git config core.symlinks true` so git stores the links as links. Teammates on Windows without Developer Mode can run `npx ai-skill-master link` after cloning.
- Line-ending differences (`core.autocrlf`) never count as edits when comparing skills.

## Security

AI-Skill-Master writes to your repo and can download third-party content, so it's built to be boring and predictable.

| | |
| --- | --- |
| **No install scripts** | No `preinstall`/`postinstall`. Installing it runs nothing. |
| **Small dependency tree** | 7 direct runtime dependencies (15 packages in total), all widely used: `@clack/prompts`, `@clack/core`, `commander`, `picocolors`, `gradient-string`, `yaml`, `tar`. |
| **Offline unless you ask** | Bundled skills ship in the package. The network is only used by `import` and `update`: GitHub for imported sources, and one anonymous request to the npm registry from `update` to see if a newer version is out. No telemetry. |
| **Confined writes** | Every write and link is checked to stay inside your project, including through existing symlinks. |
| **Hardened archive extraction** | 10 MB download cap and 1 MB per file. Paths with `..`, absolute paths and NUL bytes abort the import. Symlinks, hard links and device files are never extracted. Extraction happens in a temp folder that is always removed. |
| **Nothing is deleted** | Replaced files and edited skills move to `.ai-skill-master/backup/<timestamp>/` (git-ignored). |
| **You see it first** | Every command previews its changes as a file tree and asks before applying. `--dry-run` writes nothing. Imports show the full `SKILL.md` and flag bundled scripts. |
| **Verifiable releases** | Published from GitHub Actions with [npm provenance](https://docs.npmjs.com/generating-provenance-statements). Verify with `npm audit signatures`. |

> [!WARNING]
> **Skills are instructions your agent will follow**, and some include scripts it may run. Treat a third-party skill like a third-party dependency: read it before you import it, and only use sources you trust.

Found a vulnerability? Please report it privately; see [SECURITY.md](SECURITY.md).

## FAQ

<details>
<summary><b>Should I commit the links and <code>.agents/</code>?</b></summary>

Yes. Commit `AGENTS.md`, `.agents/` (including `skills-lock.json`) and the links, so everyone on the team and every tool gets the same setup. `.ai-skill-master/` (backups) is git-ignored automatically.
</details>

<details>
<summary><b>Does it work in a monorepo?</b></summary>

Run it at the repo root for shared skills. Tools that support nested instruction files will also pick up a package-level setup: run `asm init --cwd packages/app` there.
</details>

<details>
<summary><b>How do I update the bundled starter skills?</b></summary>

Run `npx ai-skill-master@latest update`. It updates the starter skills you haven't edited, asks about the ones you have (your old copy goes to backup), and offers the skills added since your version. See [Updating](#updating).
</details>

<details>
<summary><b>Will it overwrite my AGENTS.md or CLAUDE.md?</b></summary>

No. In `AGENTS.md` it manages the block between its markers. The only other change: if you already wrote your own "Always-on rules", "Skills" or "Tool links" section, it offers to replace that section with the generated list so agents don't read it twice, and backs up the original first. An existing `CLAUDE.md` (or `GEMINI.md`, `.cursorrules`, Copilot instructions) is merged into `AGENTS.md` and backed up before the link replaces it, and only if you agree.
</details>

<details>
<summary><b>How do I uninstall?</b></summary>

Delete the links (`CLAUDE.md`, `GEMINI.md`, `.claude/skills`, `.cursor/skills`, `.github/skills`, `.github/copilot-instructions.md`) and, if you want, the managed block in `AGENTS.md`. Your skills in `.agents/skills` are plain files and keep working with Codex and any tool that reads that folder. Backups of anything that was replaced are in `.ai-skill-master/backup/`.
</details>

<details>
<summary><b>Which tool versions are supported?</b></summary>

Any version that reads the paths in the [Why](#why) table: Claude Code with skills, Cursor with Agent Skills, GitHub Copilot with custom instructions and skills, Gemini CLI, and Codex. If a tool changes its paths, `asm doctor` will tell you and a new release will follow.
</details>

## Contributing

Issues and pull requests are welcome, especially new starter skills and tool integrations. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, project layout and the checklist for adding a skill.

```bash
npm install && npm test
```

## Credits

The starter skills are original, written for this package, and inspired by these community projects. Check them out:

- [blader/humanizer](https://github.com/blader/humanizer): spotting the tells of AI writing, based on Wikipedia's guide.
- [mattpocock/skills](https://github.com/mattpocock/skills): grill-me and handoff.
- [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills): spec-driven development, planning and incremental implementation.
- Frank Andrade's [I Tried 23 Viral Claude Skills](https://artificialcorner.com/p/viral-claude-skills), which ranked them.

You can import any of those originals directly with `asm import`.

## License

[MIT](LICENSE) © GhostCrawl3r
