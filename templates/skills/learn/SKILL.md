---
name: learn
description: Turn a correction or hard-won fix into a one-line lesson saved in AGENTS.md, so future sessions don't repeat the mistake. Use for "/learn", or when the user corrects you on how this project works.
metadata:
  category: memory
---

# Learn

Agents forget everything between sessions. `AGENTS.md` is the memory every tool reads, so lessons go there.

## When to use it

- The user corrects how something is done here ("we use pnpm", "never edit generated files", "tests need the local database running").
- You lost time to something non-obvious that the next session would hit too (a required env var, a flaky command, a misleading folder name).
- The user says `/learn`, optionally with the lesson.

Don't save one-off task details, opinions, or anything already written in the README or `AGENTS.md`.

## How

1. Write the lesson as one imperative line with the reason if it isn't obvious: `Run tests with "pnpm test:unit"; "pnpm test" also starts e2e and needs Docker.`
2. Show it to the user and ask before saving, unless they gave you the exact wording.
3. Add it under a `### Lessons` heading inside the `## Project` section of `AGENTS.md`, creating the heading if needed. Never write between the `ai-skill-master` markers; that part is regenerated.
4. If a lesson contradicts an existing line, replace the old line instead of adding a second one.

## Keep it lean

`AGENTS.md` is sent with every request. Keep each lesson to one line, merge related ones, and suggest removing lessons that no longer apply. If the list grows past about 15 lines, suggest moving the detailed ones into a dedicated skill.
