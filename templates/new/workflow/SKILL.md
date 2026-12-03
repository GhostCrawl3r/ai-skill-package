---
name: {{name}}
description: {{description}}
metadata:
  category: {{category}}
---

# {{title}}

<!-- One sentence: the outcome this workflow produces. -->

## When to use

- <!-- The request that starts this workflow, e.g. "/{{name}}" or "set up X". -->

{{#io}}
## Inputs and outputs

- **Needs:** <!-- what to gather before step 1 -->
- **Produces:** <!-- the final artifact and its path -->

{{/io}}
## Steps

1. **Gather context.** <!-- What to read or ask first. Stop and ask if anything is ambiguous. -->
2. **Do the work.** <!-- The core action, in small checkable pieces. -->
3. **Check the result.** <!-- Run, test or reread against the goal. -->
4. **Report.** <!-- What to tell the user: result first, then anything they must decide. -->

## Checklist

Copy this into your reply and tick items as you go:

```text
- [ ] Context gathered
- [ ] Work done
- [ ] Result checked
- [ ] User told the outcome
```

{{#when-not}}
## When not to use

- <!-- Situations where a lighter approach is better. -->

{{/when-not}}
{{#examples}}
## Example

```text
User: <!-- request -->
Agent: <!-- how the steps play out, briefly -->
```

{{/examples}}
{{#verify}}
## Verify

- [ ] <!-- the observable signal that the workflow succeeded -->

{{/verify}}
