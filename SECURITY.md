# Security policy

## Supported versions

Security fixes go into the latest minor release. Upgrade with `npx ai-skill-master@latest`.

| Version | Supported |
| ------- | --------- |
| 0.x     | Yes (latest minor only) |

## Reporting a vulnerability

Please **don't open a public issue** for security problems.

Report privately through [GitHub Security Advisories](https://github.com/GhostCrawl3r/ai-skill-package/security/advisories/new). Include:

- the version (`npx ai-skill-master --version`) and OS
- the command you ran and a minimal reproduction (for archive issues, the repo or tarball that triggers it)
- what happened and what you expected

You'll get an acknowledgement within 3 working days and a status update within 10. Once a fix ships, we'll credit you in the advisory unless you'd rather stay anonymous.

## Threat model

AI-Skill-Master writes files into your project and, on `import` and `update`, downloads third-party content. It defends against:

| Risk | Mitigation |
| ---- | ---------- |
| Writing outside the project | Every write and link goes through a guard that resolves the path, follows existing symlinks in its ancestors, and refuses anything outside the project root. |
| Malicious archives | Downloads are capped at 10 MB, files at 1 MB. Entries with absolute paths, `..` segments or NUL bytes abort the import. Symlinks, hard links and device files are never extracted. Extraction happens in a temporary folder that is always deleted. |
| Losing your files | Nothing is deleted. Anything replaced (a hand-written `CLAUDE.md`, an edited skill) is moved to `.ai-skill-master/backup/<timestamp>/`, which is added to `.gitignore`. |
| Surprise changes | Every command shows a file-tree preview first and asks before applying. `--dry-run` writes nothing. |
| Supply chain | No `preinstall`/`postinstall` scripts, a short list of runtime dependencies, and releases published from CI with [npm provenance](https://docs.npmjs.com/generating-provenance-statements). Verify with `npm audit signatures`. |
| Silent network access | The CLI only goes online for `import` and `update`: GitHub for imported sources, plus one anonymous request from `update` to `registry.npmjs.org` for the latest version number. Bundled skills ship inside the package. No telemetry. |

### What it can't protect you from

Skills are instructions your AI agent will follow, and some ship scripts the agent may run. A malicious skill can tell an agent to do harmful things just like a malicious prompt can. AI-Skill-Master shows the full `SKILL.md` and flags scripts before importing, but **you** decide what to trust. Import only from sources you'd be comfortable letting edit your code.

`GITHUB_TOKEN` / `GH_TOKEN`, if set, is sent only to `api.github.com` and `codeload.github.com`.
