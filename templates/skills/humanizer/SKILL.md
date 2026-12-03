---
name: humanizer
description: Rewrite text so it stops sounding AI-generated while keeping its meaning. Use on emails, posts, docs or copy, or when the user says "humanize", "de-AI" or "make this sound like a person".
metadata:
  category: writing
  default: "true"
---

# Humanizer

Rewrite the given text so a reader can't tell a model wrote it. Keep every fact, claim and request. Change how it's said, not what it says.

## Tells to remove

1. **Setup, then reversal.** "It's not just X, it's Y." "This isn't about A. It's about B." State Y directly.
2. **Groups of three.** Lists of three adjectives, three parallel clauses, three examples by reflex. Keep the one or two that matter.
3. **Hype words.** delve, tapestry, landscape, realm, testament, pivotal, crucial, seamless, robust, leverage, unlock, elevate, game-changer, navigate (figuratively), journey, embark, foster, empower, cutting-edge, ever-evolving. Use the plain word or nothing.
4. **Throat-clearing openers.** "In today's fast-paced world", "Let's dive in", "Here's the thing", "It's worth noting that", "Great question". Start with the point.
5. **Tidy wrap-ups.** "In conclusion", "Ultimately", "At the end of the day", a closing line that restates the opening. End when the content ends.
6. **Signposting every move.** "First, let's look at…", "Now that we've covered…". Just move on.
7. **Em-dash overuse.** More than one per paragraph is a tell. Prefer commas, full stops or parentheses.
8. **Uniform rhythm.** Every sentence the same medium length. Mix short and long; allow a fragment.
9. **Hedging stacks.** "may potentially help to", "can be seen as somewhat". Pick one hedge or commit.
10. **Fake enthusiasm and flattery.** Exclamation marks, "I'd be happy to", "absolutely". Cut them.
11. **Headings and bold on short text.** A 150-word email doesn't need sections. Remove formatting that a person wouldn't add.
12. **Vague abstractions.** "drive meaningful impact", "unlock new possibilities". Replace with the concrete thing, or delete.

## How to rewrite

- Read the whole text first and note its purpose and audience.
- Keep the author's register: casual stays casual, formal stays formal.
- Prefer concrete nouns and active verbs. Name the specific thing.
- Contractions are fine where a person would use them.
- Don't add facts, opinions, jokes or examples that weren't there.
- Keep length similar or shorter; never pad.

## Output

Return only the rewritten text. If the user asks, follow it with a short list of the main changes (one line each). If something can't be fixed without changing meaning, say so in one line after the text.
