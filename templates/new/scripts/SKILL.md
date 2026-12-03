---
name: {{name}}
description: {{description}}
metadata:
  category: {{category}}
---

# {{title}}

<!-- One sentence: what this skill automates. -->

## When to use

- <!-- The request that should trigger this skill. -->

## How to run

Run the bundled script from the project root instead of re-deriving its logic:

```bash
node .agents/skills/{{name}}/scripts/run.mjs <args>
```

- Read the script's output and act on it; don't paste it back in full.
- If the script fails, show the error line and ask before retrying with different arguments.

{{#io}}
## Inputs and outputs

- **Needs:** <!-- arguments and files the script expects -->
- **Produces:** <!-- what it prints or writes -->

{{/io}}
{{#when-not}}
## When not to use

- <!-- Cases the script does not handle. -->

{{/when-not}}
{{#examples}}
## Example

```bash
node .agents/skills/{{name}}/scripts/run.mjs --help
```

{{/examples}}
{{#verify}}
## Verify

- [ ] The script exited with code 0.
- [ ] <!-- a check on the output -->

{{/verify}}
