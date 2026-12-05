---
id: T-0285
title: Lift cross-spawn to 7.1.1 and settle the open scanner advisories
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

Amended 2026-12-05T21:00Z: 7.1.0 matches a third advisory,
GHSA-w3gc-668g-rf8f (high), fixed in 7.1.1, which passes the release
age at 2026-12-05T23:09:49Z. A low advisory, GHSA-3924-r96c-gp9w, also
matches `minimatch` 11.0.9; its fix 11.0.10 passes the release age at
2026-12-07T19:39Z. The tech lead chose on 2026-12-05: "Land 7.1.1
tonight" and "Waive until 2026-12-08" for minimatch.

## Context

- `cross-spawn` comes only through ESLint, a development tool.
- `pnpm-workspace.yaml` already has `overrides` for `minimatch` and
  `ws` (T-0280). Follow them, with a comment naming both advisories.
- `minimumReleaseAge: 10080` stays. Run the install only after
  2026-12-05T23:10Z.
- `minimatch` comes through development tools only.
- Skills: `ci-supply-chain`, `ts-standards`.

## Acceptance criteria

- `pnpm-workspace.yaml` has the override
  `cross-spawn@<7.1.1: ^7.1.1`, with a comment naming the three
  advisories.
- `pnpm install` rewrites `pnpm-lock.yaml`. The lockfile has
  `cross-spawn` 7.1.1 only, and no other package changes version.
- `osv-scanner.toml` has no entry for any cross-spawn advisory, and one
  new entry for GHSA-3924-r96c-gp9w with `ignoreUntil = 2026-12-08`,
  in the same form as the existing entries.
- `docs/security/accepted-advisories.md` moves both cross-spawn rows
  from Open to Closed, naming this task, and lists the minimatch
  advisory under Open with the tech lead's words and a recheck date of
  2026-12-08.
- `osv-scanner scan --config=osv-scanner.toml
  --lockfile=pnpm-lock.yaml` reports no advisory.
- `make check COMPONENT=web` passes, which runs ESLint.

## Edge cases

- pnpm still refuses 7.1.1 for its release age: stop and report. Don't
  lower `minimumReleaseAge`.
- ESLint pins a range that refuses 7.1: stop and report. Don't widen
  the override.

## Tests

- No unit test changes. The scanner and the web gate are the proof.

## Out of scope

- Lifting `minimatch` to 11.0.10 (T-0290, after 2026-12-07T19:39Z).
- The older minimatch and picomatch waivers, which osv-scanner reports
  as unused.
- Replacing `ignoreUntil` with `effectiveUntil`.
- Any other package update.
