---
name: plan
description: Break an approved spec into small, ordered, verifiable tasks in docs/plan.md. Use for "/plan" after a spec exists, or when work is too big to do in one go. Second step of spec, plan, build.
metadata:
  category: planning
---

# Plan

Turn `docs/spec.md` into a task list that someone could execute one task at a time, checking each before moving on.

## Steps

1. Read `docs/spec.md`. If it's missing or unapproved, say so and offer to run `spec` first.
2. Read the parts of the codebase the spec touches (search first, then read only the relevant ranges). Note existing patterns to follow.
3. Write `docs/plan.md` with the template below.
4. Show the task list (titles only) and ask the user to approve, reorder or cut tasks.

## Template

```markdown
# <Feature> plan

Spec: docs/spec.md

## Approach
<three to six sentences: architecture, key choices, and why>

## Tasks

### 1. <verb-first title>
- Files: `path/a`, `path/b`
- Do: <what changes>
- Done when: <a test or check that proves it, tied to an acceptance criterion>
- Status: todo

### 2. ...

## Risks
- <risk>: <mitigation>
```

## Rules for good tasks

- Each task is small enough to finish and verify in one sitting, ideally under about 200 changed lines.
- Order by dependency, and put the riskiest unknown early so surprises surface fast.
- Every task has a "Done when" check. If you can't write one, split or rethink the task.
- Tests are part of the task that changes the behaviour, not a separate task at the end.
- Map every acceptance criterion in the spec to at least one task. List any that aren't covered.
