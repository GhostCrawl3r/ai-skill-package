---
name: spec
description: Turn an idea into a written spec at docs/spec.md, including the edge cases people forget. Use for "/spec" or before building any feature larger than a quick fix. First step of spec, plan, build.
metadata:
  category: planning
---

# Spec

Write down what's being built before anyone builds it. The spec is the contract that `plan` and `build` follow, and the file a new session picks up from.

## Steps

1. **Interview.** Ask what you need in small batches, offering multiple-choice options where possible. Cover: users, the core flow, data, integrations, constraints, and what "done" means. If the `grill-me` skill is installed, follow it.
2. **Hunt edge cases.** For each part of the flow, ask what happens with: empty or huge input, duplicates, two users at once, time zones and DST, money and rounding, refunds or reversals, permissions, offline or slow network, partial failure, retries, and deletion.
3. **Write `docs/spec.md`** using the template below. Create `docs/` if needed. If a spec exists, update it and note what changed.
4. **Confirm.** Summarize the spec in five lines and ask the user to approve or correct it. Don't move on to planning until they do.

## Template

```markdown
# <Feature> spec

## Problem
## Users and goals
## Scope
### In
### Out
## Behaviour
<the main flow as numbered steps; one subsection per screen, endpoint or command>
## Data
<entities, fields, validation rules>
## Edge cases
| Case | Expected behaviour |
|------|--------------------|
## Non-functional
<performance, security, accessibility, limits>
## Acceptance criteria
- [ ] <observable, testable statement>
## Open questions
```

## Rules

- Every acceptance criterion must be checkable by a test or a person in under a minute.
- Prefer concrete numbers ("under 300 ms at p95") over adjectives ("fast").
- Mark guesses as assumptions and list them under Open questions.
- Stay at the level of behaviour; leave file and function choices to `plan`.
