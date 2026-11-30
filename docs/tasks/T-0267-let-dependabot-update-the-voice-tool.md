---
id: T-0267
title: Let Dependabot update the voice tool's packages
component: ci
kind: chore
agent: infra-implementer
paths:
  - .github/dependabot.yml
dependencies: []
max_changed_lines: 30
status: ready
---

## Goal

The commentary voice tool in `data/voice` (T-0265) has its own `uv`
project, and its lockfile has known advisories in packages Chatterbox
pins. It runs only on the tech lead's computer. On 2026-12-01 the tech lead
accepted that risk for this local tool ("yes agree, add dependabot for
data/voice") on condition that Dependabot watches it, so fixes arrive as
pull requests.

## Context

- `.github/dependabot.yml`: the `uv` entries for `/data/pipeline` and
  `/apps/api` are the pattern to follow.
- T-0265 adds `data/voice/pyproject.toml` and `data/voice/uv.lock`. Its
  `[tool.uv]` section has `override-dependencies` (numpy) and
  `constraint-dependencies` (setuptools below 81).
- Skill: `ci-supply-chain`.

## Acceptance criteria

- `.github/dependabot.yml` has a `uv` entry for `/data/voice` on the same
  terms as `/apps/api`: weekly on Monday, a 14-day cooldown, minor and
  patch updates grouped, and `build` commit messages with the scope.
- A comment on the entry says it is a local-only tool, which is why it is
  watched but not scanned in CI.
- `make check COMPONENT=ci` passes.

## Edge cases

- Run this after T-0265 merges, so the directory exists when Dependabot
  first reads it.

## Tests

No behaviour changes, so no test changes. The gate is the check:

- ci: `make check COMPONENT=ci` passes, including the workflow linter.

## Out of scope

- Adding `data/voice/uv.lock` to the OSV scan in `scans.yml`.
- Changing any package version in `data/voice`.
