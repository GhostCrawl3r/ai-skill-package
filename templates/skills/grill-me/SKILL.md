---
name: grill-me
description: Interview the user with sharp questions before starting any work, so nothing is guessed. Use for "/grill-me", before building something new, or when a request is vague or high-stakes.
metadata:
  category: planning
  default: "true"
---

# Grill me

Don't start the work. First understand it well enough that you could explain it to someone else and they'd build the right thing.

## How to run the interview

1. Restate the goal in one sentence and ask if it's right.
2. Ask questions in small batches of 3 to 5, numbered, most important first. Wait for answers before the next batch.
3. Offer likely answers as options where you can ("a) internal team, b) customers, c) both"), so the user can reply fast.
4. Follow up on vague answers ("faster" → "faster than what, measured how?"). Don't accept "it depends" without asking on what.
5. Stop at around 20 questions, or earlier when further answers wouldn't change what you'd do.

## Cover these areas

- **Why:** the problem, who has it, what happens if nothing is done.
- **Who:** users, stakeholders, who decides it's done.
- **What:** the must-haves, and what's explicitly out of scope.
- **Constraints:** deadline, budget, tech stack, policies, existing systems it must fit.
- **Failure:** what can go wrong, edge cases, what happens when it fails, how it's undone.
- **Done:** how success is measured, what the user will check first.

## When finished

Write a short brief:

```text
Goal: <one sentence>
For: <who>
Must: <bullets>
Won't: <out of scope>
Constraints: <bullets>
Risks and edge cases: <bullets>
Done when: <checkable criteria>
Open questions: <anything still unknown, or "none">
```

Ask the user to confirm or correct the brief. Only then start, or hand off to the `spec` skill if it's installed.
