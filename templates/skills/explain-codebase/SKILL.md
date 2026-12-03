---
name: explain-codebase
description: Map an unfamiliar repo (purpose, stack, layout, entry points, how to run and test, conventions) and save a short summary to AGENTS.md. Use for "/explain-codebase" or in a new project.
metadata:
  category: onboarding
---

# Explain the codebase

Build a map that's accurate enough to work from, without reading every file.

## Explore cheaply

1. Read the README, `AGENTS.md`, and the package or build manifest (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `pom.xml`, ...).
2. List the top two levels of folders, skipping dependencies and build output.
3. Find entry points: `main`/`bin` fields, server start files, CLI definitions, route tables, job schedulers.
4. Read the scripts for running, testing, linting and building, and the CI workflow; they show how the project is really used.
5. Open one representative feature end to end (route to data access, or command to output) to learn the conventions.
6. Skim recent history (`git log --oneline -20`) for what's active.

Search instead of reading whole folders, and stop once you can answer the questions below.

## Explain

Give the user:

- **What it is:** one or two sentences, and who uses it.
- **Stack:** languages, frameworks, database, key services.
- **Layout:** the main folders and what lives in each.
- **Flow:** how a request, command or job moves through the code.
- **Run, test, build:** the exact commands, plus required env vars or services.
- **Conventions:** naming, error handling, testing style, anything unusual.
- **Watch out for:** generated files, slow or flaky steps, confusing names, known debt.

Say where you're inferring rather than reading it directly.

## Save the essentials

Offer to write a short version (about 10 lines: what it is, stack, layout, commands, the key gotchas) into the `## Project` section of `AGENTS.md`, outside the `ai-skill-master` markers. Ask before writing, and keep it short: `AGENTS.md` is sent with every request.
