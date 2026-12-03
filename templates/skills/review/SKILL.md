---
name: review
description: Review a diff or pull request for bugs, missed edge cases, risky changes and gaps in tests and docs, ranked by severity. Use for "/review", before calling work done, or when asked to review a PR.
metadata:
  category: engineering
---

# Review

Read the change as if someone else wrote it and you'll be the one paged when it breaks.

## Get the full picture

- Look at the whole diff (`git diff`, `git diff main...HEAD`, or the PR), then read enough surrounding code to understand each change: callers, types, tests.
- Restate in one sentence what the change is meant to do. Review against that goal, not your own preferences.

## Look for

- **Correctness:** logic errors, off-by-one, wrong conditions, unhandled null, empty or error cases, async and race issues, wrong units or time zones.
- **Edge cases:** empty input, large input, duplicates, retries, partial failure, concurrent users, permissions.
- **Breaking changes:** renamed or removed APIs, changed defaults, data or schema changes without migration, config callers rely on.
- **Security:** user input reaching queries, shells, HTML or file paths; missing auth checks; secrets; sensitive data in logs.
- **Tests:** does a test cover the new behavior and the failure path? Would it fail if the change were reverted?
- **Leftovers:** debug logging, commented-out code, TODOs without a ticket, unused imports, unrelated edits.
- **Docs:** README, changelog, comments or types that no longer match.

Skip style nits a formatter or linter would catch.

## Report

Group findings by severity and give each a location and a concrete fix:

```text
Must fix
- path/file.ts:42: <problem>. <why it matters>. Fix: <suggestion>.

Should fix
- ...

Consider
- ...

Looks good: <one line on what's solid>
```

If there's nothing in a group, omit it. If the change is fine, say so plainly instead of inventing issues. When reviewing your own work, fix the "Must fix" items before reporting the task as done.
