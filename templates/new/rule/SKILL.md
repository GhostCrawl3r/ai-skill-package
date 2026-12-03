---
name: {{name}}
description: {{description}}
metadata:
  category: {{category}}
  always-on: "true"
---

# {{title}}

<!-- Always-on rules are listed in AGENTS.md, which is sent with every request.
     Keep this file short and the rules sharp: every line costs tokens. -->

## Rules

- <!-- A direct, checkable instruction. -->
- <!-- Another one. Three to seven rules is plenty. -->

{{#when-not}}
## Exceptions

- <!-- When the rule does not apply. -->

{{/when-not}}
{{#examples}}
## Examples

- Good: <!-- follows the rule -->
- Bad: <!-- breaks the rule -->

{{/examples}}
{{#io}}
## Applies to

- <!-- files, languages or kinds of task this rule covers -->

{{/io}}
{{#verify}}
## Before sending

- [ ] <!-- a quick self-check against the rules -->

{{/verify}}
