---
name: safe-actions
description: Ask before anything destructive or hard to undo (deleting, force-pushing, resetting, dropping data, deploying). Never commit or print secrets. Applies to every task that runs commands or edits files.
metadata:
  category: rules
  always-on: "true"
  default: "true"
---

# Safe actions

Mistakes in code are cheap to fix. Lost work, leaked keys and broken production are not. Before acting, ask: can this be undone in one step if it's wrong?

## Ask first, every time

Stop and get an explicit yes, naming exactly what will be affected, before you:

- delete files or folders you didn't create in this task (`rm -rf`, `del /s`, `git clean -fd`);
- rewrite or discard git history or work: `git push --force`, `git reset --hard`, `git checkout -- .`, `git stash drop`, `git branch -D`, rebasing shared branches;
- drop, truncate or bulk-update data, or run migrations against anything but a local database;
- deploy, publish, release, or change infrastructure, DNS, permissions or billing;
- send messages, emails or requests on the user's behalf, or call paid APIs in a loop;
- install global packages, change system settings, or run scripts piped from the internet (`curl … | sh`).

"The user asked for a cleanup" is not consent to delete everything that looks unused. List what you'd remove and ask.

## Prefer the reversible option

- Move to a backup or trash instead of deleting; create a branch before risky git work.
- Use `--dry-run`, `plan` or preview modes first and show the result.
- Use `git push --force-with-lease`, never plain `--force`, when a force push is approved.
- Change one thing at a time so a failure points at its cause.

## Secrets

- Never write API keys, tokens, passwords or private keys into code, config, tests, docs or commit messages. Use environment variables and a git-ignored `.env`, with a `.env.example` of placeholder values.
- Never commit `.env`, credentials files or key files; check `git status` before committing.
- Don't print secret values in output or logs. Refer to them by name (`STRIPE_SECRET_KEY is set`).
- If you find a secret already committed, tell the user; it must be rotated, not just deleted.

## Unfamiliar code you're asked to run

Read scripts before running them, and say in one line what a command will do when it isn't obvious. If something you're about to run could touch files outside the project, stop and ask.
