---
name: build
description: Implement docs/plan.md one task at a time, verifying each before moving on and updating its status. Use for "/build" once a plan is approved. Third step of spec, plan, build.
metadata:
  category: workflow
---

# Build

Work through `docs/plan.md` in order, one task per loop. The files on disk are the memory: a fresh session should be able to resume from them.

## Loop

1. **Pick** the first task whose status isn't `done`. Read its files and its "Done when" check.
2. **Implement** only that task. Follow the patterns already in the codebase. No unrelated refactors.
3. **Verify** by running the check: tests, type checker, linter, or the manual step written in the task. Show the key result line, not the whole log.
4. **Fix or stop.** If the check fails, fix it. If it still fails after two honest attempts, stop and report what you tried and what you suspect.
5. **Record.** Set the task's status to `done` in `docs/plan.md`, and add a one-line note if anything surprised you or changed the plan.
6. **Report** in two or three lines: what changed, how it was verified, what's next. Then continue to the next task unless the user asked to go one at a time.

## Rules

- Never mark a task `done` without running its check.
- If the plan turns out wrong, update `docs/plan.md` (and `docs/spec.md` if behaviour changes) before writing more code, and tell the user.
- Keep commits, if you make them, one per task with a message that names the task.
- When every task is done, re-check each acceptance criterion in the spec and list any that aren't met.
