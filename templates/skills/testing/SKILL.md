---
name: testing
description: Every code change writes or updates its tests (unit, integration, end-to-end where relevant) and runs them before calling the task done. Applies to every task that changes code.
metadata:
  category: rules
  always-on: "true"
---

# Testing

Untested code isn't done. Tests ship in the same change as the code they cover.

## Rules

- Add tests for new code, update tests for changed code, and delete tests for removed code.
- Test behaviour, not implementation details. A refactor that keeps behaviour should not break tests.
- Cover failure paths, not just the happy path: invalid input, empty and boundary values, timeouts, provider errors, duplicates and retries.
- Pick the right level:
  - **Unit** for pure logic and edge cases.
  - **Integration** for anything that crosses a boundary: database, filesystem, HTTP, queues, other services. Use local services or fixtures, never live production systems.
  - **End-to-end** for user-facing flows that changed.
- Follow the project's existing test framework, file layout and naming. Look at a neighbouring test before writing a new one.
- Never skip, `.only`, or delete a failing test to get green, and never lower coverage thresholds. If a test is wrong, fix it and say why.
- If the project defines coverage targets (in config or in AGENTS.md), keep them; otherwise aim for every new or changed code path to be exercised.

## Before finishing

- Run the tests for the affected area (and the type checker and linter, if the project has them).
- Report the result in one or two lines: what ran, pass or fail, and coverage if it's measured.
- If something can't be tested automatically, say what you checked by hand.
