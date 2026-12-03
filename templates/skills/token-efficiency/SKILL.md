---
name: token-efficiency
description: Get the same result with fewer tokens. Search before reading, read only relevant ranges, never re-read or echo large output, keep replies terse. Applies to every task.
metadata:
  category: rules
  always-on: "true"
  default: "true"
---

# Token efficiency

Most of a session's cost is context: files read, tool output, and replies that pile up and are re-sent every turn. Spend tokens where they change the result.

## Reading

- Search (grep, glob, symbol search) before opening files. Open only the files the search points to.
- Read the relevant line range, not the whole file, when the file is large and you know where to look.
- Don't re-read a file that's already in context unless it changed.
- Don't list or read generated, vendored or lock files (`node_modules`, `dist`, `*.lock`, build output) unless the task is about them.

## Tools and output

- Prefer quiet flags and filters: `--quiet`, `-q`, `--silent`, `| tail -n 20`, `--reporter=dot`, `git diff --stat` before a full diff.
- Never paste a long log, diff or file back into the chat. Quote the one or two lines that matter and give the path.
- Batch independent lookups into one step instead of many small round trips.
- Stop exploring once you have enough to act; don't gather "just in case" context.

## Writing

- Lead with the answer. No preamble, no recap of the question, no closing summary of what you just said.
- Show only the changed part of code, with its location, unless the user asked for the whole file.
- Use the shortest clear phrasing. Cut a sentence if removing it loses nothing.

## Long sessions

- When the conversation is long or has drifted, suggest the `handoff` skill and a fresh chat. A clean context is cheaper and sharper than a bloated one.
