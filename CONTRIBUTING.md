# Contributing

Thanks for helping. Bug reports, new starter skills and tool integrations are all welcome.

## Setup

```bash
git clone https://github.com/GhostCrawl3r/ai-skill-package.git
cd ai-skill-master
npm install
npm test          # vitest, runs in temp folders
npm run typecheck
npm run build     # bundles to dist/cli.js
node dist/cli.js  # try the menu
```

Node 22.12 or newer is required. On Windows, turn on Developer Mode so the link tests can create real symlinks (they fall back to junctions and stubs otherwise).

## Project layout

| Path | What lives there |
| ---- | ---------------- |
| `src/commands/` | One file per CLI command, plus `menu.ts` |
| `src/setup.ts` | Plans every change (skills, AGENTS.md, links, backups) as a `ChangeSet` |
| `src/changes.ts` | Applies a `ChangeSet` in a fixed order: backups, writes, links |
| `src/links.ts`, `src/tools.ts` | Which file each tool reads, and cross-platform linking |
| `src/detect/` | One detector per tool for migrating existing setups |
| `src/sources/` | Source parsing, GitHub download, archive guard, skill discovery, lock file |
| `src/ui/` | Banner, theme, prompts, tree preview |
| `templates/skills/` | The bundled starter skills |
| `templates/new/` | Templates for `asm new` |
| `test/` | Unit and integration tests; `test/fixtures/` has a sample repo per tool |

## Adding a starter skill

1. Create `templates/skills/<name>/SKILL.md` with `name` and `description` frontmatter. Add `metadata.category`, and `metadata.always-on: "true"` for rules.
2. Keep the description to 200 characters or fewer and say *when* to use the skill. `test/catalog.test.ts` enforces this.
3. Write the instructions in your own words. Don't copy other people's skills unless their license allows it, and credit them in the README.
4. Add it to the catalog table in `README.md`.

## Adding a tool

Add an entry to `TOOLS` in `src/tools.ts` (the paths it reads and their link targets), a detector in `src/detect/` if it has its own file format, and a fixture in `test/fixtures/`.

## Pull requests

- Include tests for every behaviour change, including failure paths.
- Run `npm run typecheck && npm test` before pushing.
- Add a line under `## [Unreleased]` in `CHANGELOG.md`. CI fails pull requests that change `src/`, `templates/` or `package.json` without one. The rules for writing entries are in [`.agents/skills/changelog/SKILL.md`](.agents/skills/changelog/SKILL.md), which AI agents in this repo follow automatically.
- Keep changes focused; open an issue first for anything large.

## Releasing (maintainers)

1. `npm version <patch|minor|major> -m "Release v%s"`. It fails if `[Unreleased]` in `CHANGELOG.md` is empty; otherwise it moves those notes under the new version and commits them with the bump.
2. `git push --follow-tags`. The `release` workflow checks the changelog, publishes to npm with provenance, and creates the GitHub release with that version's `CHANGELOG.md` section as its notes. Never run `npm publish` locally.
