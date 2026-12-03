# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.2.0] - 2026-12-03

### Added

- `update` now updates starter skills too, so `npx ai-skill-master@latest update` brings a project set up with any older version up to date. Unedited starter skills are updated after a diff; edited ones are kept unless you confirm or pass `--force` (the old copy goes to backup). This works for existing projects as well, because the package ships fingerprints of every released starter skill (`templates/skills-history.json`).
- `update` lists the starter skills added since your project's version. Interactively you pick from a checklist with the recommended ones ticked; with `--yes`, `--new` installs all of them and `--new debug,review` only those.
- `update` checks the npm registry and tells you when a newer version of the CLI is out, with the `npx ai-skill-master@latest update` command to use it.

### Changed

- `update` also refreshes the skills list in `AGENTS.md`, and `asm update <name>` accepts starter skills as well as imported ones.

## [1.1.0] - 2026-12-03

### Added

- Six starter skills: `safe-actions` (always-on and pre-selected: asks before destructive or hard-to-undo actions and never commits or prints secrets), `debug` (reproduce, one hypothesis at a time, root-cause fix, regression test), `review` (diff and PR review ranked by severity), `security-review`, `learn` (saves corrections as one-line lessons in `AGENTS.md`) and `explain-codebase` (maps an unfamiliar repo and offers to save a summary to `AGENTS.md`).
- `init --yes` now installs `safe-actions` along with the other default skills. Existing projects can add it with `asm add safe-actions`.

## [1.0.3] - 2026-12-03

### Changed

- Releases require a changelog: `npm version` fails while `[Unreleased]` is empty and moves its entries under the new version, the release workflow refuses to publish a version without a `CHANGELOG.md` section, and pull requests that change `src/`, `templates/` or `package.json` must update `CHANGELOG.md`.

## [1.0.2] - 2026-12-03

### Fixed

- `init` no longer lists rules and skills twice when `AGENTS.md` already has its own "Always-on rules", "Skills" or "Tool links" sections. It replaces them with the generated list (the original is backed up), or keeps both if you choose.
- Skills that `AGENTS.md` lists as always-on rules but whose `SKILL.md` lacks `metadata.always-on` are marked always-on by `init`, and `doctor` warns about them (`--fix` adds the flag). Previously they were demoted to on-demand skills.
- `doctor --fix` re-runs its checks after fixing and reports what is left, instead of the counts from before the fix.
- The change preview shows a file that is backed up and rewritten as "~ update (original backed up)".

## [1.0.1] - 2026-12-03

### Changed

- Published from GitHub Actions with npm provenance.
- README: images use repository-relative paths, and the license and install-size badges replace ones that showed "not found" on npm.
- Packaged files use LF line endings.

## [1.0.0] - 2026-12-03

### Added

- `init`: scaffolds `AGENTS.md` and `.agents/skills`, links Claude Code, Cursor, GitHub Copilot and Gemini CLI to them (Codex reads them natively), and migrates existing tool files.
- Interactive main menu with a gradient banner, file-tree previews of every change, and boxed summaries. Every flow also works non-interactively with flags.
- `new`: guided skill generator with four templates (basic, workflow, always-on rule, with scripts), optional sections, a live description counter, and edit-in-`$EDITOR`.
- `import`: skills from GitHub (`owner/repo`, subpaths, refs, URLs, Claude plugin marketplaces) or local folders, with archive safety checks and a full preview. `--local` migrates `.claude`, `.cursor`, `.github` and `GEMINI.md` content.
- `update`: checks imported skills against upstream using `.agents/skills-lock.json`, shows a diff, and protects local edits.
- `doctor`: checks links, skill frontmatter, description length and the `AGENTS.md` skills list; `--fix` repairs them.
- `add`, `list`, `link` commands.
- Windows support: real symlinks with Developer Mode, junctions and stub files without it.
- Eleven starter skills: humanizer, grill-me, handoff, spec, plan, build, token-efficiency, compress-prompt, brevity, stay-on-topic, testing.

[Unreleased]: https://github.com/GhostCrawl3r/ai-skill-package/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/GhostCrawl3r/ai-skill-package/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/GhostCrawl3r/ai-skill-package/compare/v1.0.3...v1.1.0
[1.0.3]: https://github.com/GhostCrawl3r/ai-skill-package/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/GhostCrawl3r/ai-skill-package/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/GhostCrawl3r/ai-skill-package/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/GhostCrawl3r/ai-skill-package/releases/tag/v1.0.0
