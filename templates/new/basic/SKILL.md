---
name: {{name}}
description: {{description}}
metadata:
  category: {{category}}
---

# {{title}}

<!-- One or two sentences: what this skill makes the agent do differently. -->

## When to use

- <!-- The task or request that should trigger this skill. -->

## Rules

1. <!-- The most important instruction, written as a direct command. -->
2. <!-- Keep each rule short and testable: the agent should be able to tell if it followed it. -->
3. <!-- Prefer "do X" over "don't do Y"; say what good looks like. -->

{{#when-not}}
## When not to use

- <!-- Tasks that look similar but should not trigger this skill. -->

{{/when-not}}
{{#io}}
## Inputs and outputs

- **Needs:** <!-- files, context or answers the agent must have first -->
- **Produces:** <!-- the artifact or reply, and where it goes -->

{{/io}}
{{#examples}}
## Examples

**Input**

```text
<!-- a realistic request -->
```

**Output**

```text
<!-- what a good result looks like -->
```

{{/examples}}
{{#verify}}
## Verify

Before finishing, check:

- [ ] <!-- a concrete, observable check -->

{{/verify}}
