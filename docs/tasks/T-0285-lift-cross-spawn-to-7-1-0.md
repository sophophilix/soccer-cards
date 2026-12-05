---
id: T-0285
title: Lift cross-spawn to 7.1.0 and end its two waivers
component: ci
kind: fix
agent: infra-implementer
paths:
  - pnpm-workspace.yaml
  - pnpm-lock.yaml
  - osv-scanner.toml
  - docs/security/accepted-advisories.md
dependencies: []
max_changed_lines: 60
status: ready
---

## Goal

`cross-spawn` 7.0.6 matches GHSA-ghv9-86vm-4v8m and GHSA-m6qr-m48x-3xhh.
Both are waived in `osv-scanner.toml` until 2026-12-06 (T-0268,
T-0284). The fix, 7.1.0, passes the seven-day release age at
2026-12-05T18:48Z. This task lifts `cross-spawn` to 7.1.0 and removes
both waivers before they end.

## Context

- `cross-spawn` comes only through ESLint, a development tool.
- `pnpm-workspace.yaml` already has `overrides` for `minimatch` and
  `ws` (T-0280). Follow them, with a comment naming both advisories.
- `minimumReleaseAge: 10080` stays. Run this task only after
  2026-12-05T18:48Z.
- Skills: `ci-supply-chain`, `ts-standards`.

## Acceptance criteria

- `pnpm-workspace.yaml` adds the override
  `cross-spawn@<7.1.0: ^7.1.0`.
- `pnpm install` rewrites `pnpm-lock.yaml`. The lockfile has no
  `cross-spawn` below 7.1.0, and no other package changes version.
- `osv-scanner.toml` has no entry for either cross-spawn advisory.
- `docs/security/accepted-advisories.md` moves both rows from Open to
  Closed, naming this task.
- `osv-scanner scan source --config=osv-scanner.toml
  --lockfile=pnpm-lock.yaml` reports no `cross-spawn` advisory.
- `make check COMPONENT=web` passes, which runs ESLint.

## Edge cases

- pnpm still refuses 7.1.0 for its release age: stop and report. Don't
  lower `minimumReleaseAge`.
- ESLint pins a range that refuses 7.1: stop and report. Don't widen
  the override.

## Tests

- No unit test changes. The scanner and the web gate are the proof.

## Out of scope

- The minimatch and picomatch waivers, which osv-scanner reports as
  unused.
- Replacing `ignoreUntil` with `effectiveUntil`.
- Any other package update.
