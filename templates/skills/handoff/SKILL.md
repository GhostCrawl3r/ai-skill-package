---
name: handoff
description: Write a compact note that lets a fresh chat or another AI continue this work without losing context. Use for "/handoff", when a chat is getting long, or before switching tools or machines.
metadata:
  category: workflow
  default: "true"
---

# Handoff

Produce a note someone with zero context can paste into a new chat and continue from exactly here. Optimize for the next reader, not for completeness.

## Write this, in this order

```markdown
# Handoff: <task in a few words>

## Goal
<one or two sentences: what we're trying to achieve and why>

## Current state
<what works now, what's half-done; link files and line ranges instead of pasting code>

## Decisions made
- <decision>: <the reason, in one line>

## Tried and ruled out
- <approach>: <why it failed or was rejected>

## Next steps
1. <the very next concrete action>
2. <then this>

## Key files
- `path/to/file`: <why it matters>

## Open questions
- <anything the next session must ask the user>
```

## Rules

- Keep it under about 400 words. Cut history that doesn't change the next step.
- "Tried and ruled out" is mandatory when anything was tried. Without it, the next session re-proposes dead ends.
- Use exact names: file paths, function names, commands, error messages (the key line, not the whole log).
- Write facts, not narrative ("Auth uses JWT in `src/auth.ts`", not "we then looked at auth").
- No secrets, tokens or personal data in the note.

Put the note in a single fenced block so it's easy to copy. If the user wants it saved, write it to `HANDOFF.md` at the project root.
