---
name: compress-prompt
description: Rewrite a draft prompt, spec or instructions file into the fewest tokens that keep its meaning, constraints and acceptance criteria. Use for "/compress-prompt" on reused prompts and long specs.
metadata:
  category: writing
---

# Compress prompt

Shrink the text the user gives you so it costs fewer tokens every time it's sent, without losing anything the model needs to do the job.

## Keep (never drop)

- The goal and the deliverable.
- Every hard constraint: must, must not, limits, formats, versions, deadlines.
- Acceptance criteria and examples that pin down ambiguous behaviour (shorten them, don't delete them).
- Names that matter: files, APIs, fields, commands, people.

## Cut

- Politeness, motivation and backstory that don't change the output.
- Repetition: the same rule said twice, a summary of the list above it.
- Filler qualifiers: "please make sure to", "it is important that", "basically", "in order to" → "to".
- Explanations of things any capable model knows.
- Markdown decoration that carries no structure.

## Techniques

- Imperative voice: "Return JSON" not "I would like you to return JSON".
- Lists over paragraphs; one rule per line.
- Merge rules that share a subject.
- Replace long examples with one minimal example that still shows the edge case.
- Use consistent short labels for repeated concepts and define each once.

## Output

1. The compressed text in one fenced block, ready to paste.
2. One line: approximate size before and after (words or tokens) and the percentage saved.
3. A short list of anything you removed that the user might actually want (an empty list is fine).

If compressing further would risk changing behaviour, stop and say so. Compressing a one-off prompt usually costs more than it saves; mention this if the input is short and unlikely to be reused.
