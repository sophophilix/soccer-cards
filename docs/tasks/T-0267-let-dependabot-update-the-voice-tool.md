---
id: T-0267
title: Watch the voice tool with Dependabot, not dependency review
component: ci
kind: chore
agent: infra-implementer
paths:
  - .github/dependabot.yml
  - .github/workflows/scans.yml
  - .github/dependency-review-config.yml
dependencies: []
max_changed_lines: 60
status: ready
---

## Goal

The commentary voice tool in `data/voice` (T-0265) has its own `uv`
project, and its lockfile has known advisories in packages Chatterbox
pins. It runs only on the tech lead's computer. On 2026-12-01 the tech lead
accepted that risk for this local tool ("yes agree, add dependabot for
data/voice") on condition that Dependabot watches it, so fixes arrive as
pull requests.

The `dependency-review` job, a required check, fails on T-0265's pull
request (#449) because of those accepted advisories in
`data/voice/uv.lock`. Under that same decision, dependency review skips
that one lockfile, while it keeps checking every other manifest as now.

## Context

- `.github/dependabot.yml`: the `uv` entries for `/data/pipeline` and
  `/apps/api` are the pattern to follow.
- T-0265 adds `data/voice/pyproject.toml` and `data/voice/uv.lock`. Its
  `[tool.uv]` section has `override-dependencies` (numpy) and
  `constraint-dependencies` (setuptools below 81).
- `.github/workflows/scans.yml`, job `dependency-review`:
  `actions/dependency-review-action` v5.0.0, pinned by commit, with no
  configuration today.
- The waiver and its controls are in #449's description.
- Skill: `ci-supply-chain`.

## Acceptance criteria

- `.github/dependabot.yml` has a `uv` entry for `/data/voice` on the same
  terms as `/apps/api`: weekly on Monday, a 14-day cooldown, minor and
  patch updates grouped, and `build` commit messages with the scope.
- A comment on the entry says it is a local-only tool, which is why it is
  watched but not scanned in CI.
- Dependency review leaves out `data/voice/uv.lock` only, using a
  setting the pinned action documents (read its `action.yml` at the
  pinned commit; don't guess). A comment names the waiver in #449 and its
  review date, 2027-03-01. Every other manifest is still reviewed with the
  same severity and licence rules as before.
- If the pinned action has no way to leave out one path, stop and tell
  the lead; don't list advisory ids one by one.
- `make check COMPONENT=ci` passes.

## Edge cases

- This merges before T-0265, which it unblocks. Dependabot reports a
  missing directory until T-0265 lands; that is expected.

## Tests

No behaviour changes, so no test changes. The gate is the check:

- ci: `make check COMPONENT=ci` passes, including the workflow linter.

## Out of scope

- Adding `data/voice/uv.lock` to the OSV scan in `scans.yml`.
- Any change to the other jobs in `scans.yml`.
- Changing any package version in `data/voice`.
