---
name: changelog
description: Every change to src/, templates/, package.json or documented behavior adds a CHANGELOG.md entry under [Unreleased] in the same commit. Use for every code change and every release.
metadata:
  category: project
  always-on: "true"
---

# Changelog (ai-skill-master maintainers)

`CHANGELOG.md` is mandatory. A release with an empty `[Unreleased]` section cannot be cut: `npm version` fails, and the release workflow refuses to publish a version without its own section.

## On every change

Add the entry **in the same commit** as the change, whenever it touches:

- `src/` or `templates/` (anything shipped in the npm package)
- `package.json`: dependencies, engines, `bin`, `files`
- behavior the README documents (commands, flags, what gets written)

Skip it only for tests, CI, and internal docs with no user-visible effect.

Write entries under `## [Unreleased]`, grouped by [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) headings in this order: `### Added`, `### Changed`, `### Deprecated`, `### Removed`, `### Fixed`, `### Security`.

Each entry is one bullet that:

- describes the effect for users, not the implementation ("`doctor --fix` reports what is left after fixing", not "refactored doctorCommand");
- names the command, flag or file in backticks;
- says what used to happen when fixing a bug.

## Releasing

1. Check that `[Unreleased]` covers everything since the last tag: `git log --oneline $(git describe --tags --abbrev=0)..HEAD`.
2. Pick the bump by semver: `patch` for fixes, `minor` for new features or flags, `major` for breaking changes to commands, flags or the files written.
3. Run `npm version <patch|minor|major> -m "Release v%s"`. The `preversion` script fails if `[Unreleased]` is empty; the `version` script moves the entries under `## [x.y.z] - date`, updates the compare links, and stages `CHANGELOG.md` in the release commit.
4. Run `git push --follow-tags`. GitHub Actions publishes to npm with provenance and creates the GitHub release, using the version's `CHANGELOG.md` section as its notes, so write entries for readers of that page. Never run `npm publish` locally.
5. Verify: the Release workflow passed, `npm view ai-skill-master version` shows the new version, and the GitHub release exists.

## Checklist before saying a change is done

- [ ] `CHANGELOG.md` has a bullet under `[Unreleased]` for this change
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
- [ ] README updated if a command, flag or written file changed
