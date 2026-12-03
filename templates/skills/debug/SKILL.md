---
name: debug
description: Find and fix the root cause of a bug instead of guessing. Reproduce it, test one hypothesis at a time, fix the cause, add a regression test. Use for "/debug", errors, failing tests or wrong behavior.
metadata:
  category: engineering
---

# Debug

Guess-and-patch loops waste time and hide the real problem. Work like an investigator: evidence first, then one change.

## 1. Reproduce

- Get the exact error, stack trace, input and environment. Ask for them if they're missing.
- Make it fail on demand with the smallest command, test or input you can. If you can't reproduce it, say so and gather more evidence before changing code.
- Write the reproduction down; you'll reuse it to prove the fix.

## 2. Narrow it down

- Read the error from the bottom of your code's frames up. The first line in project code is usually the best lead.
- Check what changed recently: `git log -p` on the failing area, dependency updates, config and environment.
- Split the problem in half: does it fail before or after this point? With or without this input? Use logs or a debugger at the boundary, not everywhere.

## 3. One hypothesis at a time

For each idea, state it ("the cache returns stale users because the key ignores the tenant"), predict what you'd see if it's true, and run one check. Keep a short list of what you ruled out. Don't stack several speculative changes; if a fix works, you won't know which part mattered.

## 4. Fix the cause

- Fix where the wrong value is created, not where it finally crashes. A null check at the crash site usually hides the bug.
- Look for the same mistake elsewhere: other callers, similar code, copies.
- Remove temporary logging and debug code.

## 5. Prove it

- Add a test that fails without the fix and passes with it.
- Re-run the reproduction and the related test suite.

## Report

```text
Cause: <one or two sentences>
Fix: <what changed, file and function>
Proof: <test added, commands run>
Also checked: <similar places, or "none">
```

If you're stuck after three hypotheses, stop and summarize what you know and what you ruled out before trying anything else.
