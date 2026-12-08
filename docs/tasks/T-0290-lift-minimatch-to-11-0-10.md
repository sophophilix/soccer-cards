---
id: T-0290
title: Lift minimatch to 11.0.10 and end its waiver
component: ci
kind: fix
agent: infra-implementer
paths:
  - pnpm-workspace.yaml
  - pnpm-lock.yaml
  - osv-scanner.toml
  - docs/security/accepted-advisories.md
  - docs/tasks/T-0290-lift-minimatch-to-11-0-10.md
dependencies: []
max_changed_lines: 60
status: ready
---

## Goal

`minimatch` 11.0.9 matches GHSA-3924-r96c-gp9w (low). The tech lead
waived it on 2026-12-05 "until 2026-12-08" (T-0285), and named this
task to apply the fix. The waiver stops hiding the finding at
2026-12-08T00:00Z. The fix, 11.0.10, passes the seven-day release age
at 2026-12-07T19:39Z. This task lifts `minimatch` to 11.0.10 and
removes the waiver before it ends.

## Context

- `minimatch` comes through development tools only.
- `pnpm-workspace.yaml` already overrides `minimatch@>=7.0.0 <11.0.1`
  to `^11.0.1`, and has overrides for `ws` and `cross-spawn`. Follow
  their form.
- `minimumReleaseAge: 10080` stays. Run the install only after
  2026-12-07T19:40Z.
- Skills: `ci-supply-chain`, `ts-standards`.

## Acceptance criteria

- `pnpm-workspace.yaml` lifts every `minimatch` 11.x below 11.0.10 to
  `^11.0.10`, with a comment naming GHSA-3924-r96c-gp9w.
- `pnpm install` rewrites `pnpm-lock.yaml`. The lockfile has no
  `minimatch` 11.x below 11.0.10, and no other package changes version.
- `osv-scanner.toml` has no entry for GHSA-3924-r96c-gp9w.
- `docs/security/accepted-advisories.md` moves the GHSA-3924-r96c-gp9w
  row from Open to Closed, naming this task.
- `osv-scanner scan --config=osv-scanner.toml
  --lockfile=pnpm-lock.yaml` reports no advisory.
- `make check COMPONENT=web` passes, which runs ESLint.

## Edge cases

- pnpm refuses 11.0.10 for its release age: stop and report. Don't
  lower `minimumReleaseAge`.
- A package pins a range that refuses 11.0.10: stop and report. Don't
  widen the override.

## Tests

- No unit test changes. The scanner and the web gate are the proof.

## Out of scope

- The minimatch 10.x and picomatch waivers, which end on 2026-12-18
  (T-0030).
- Replacing `ignoreUntil` with `effectiveUntil`.
- Any other package update, including Dependabot PRs #484 and #485.
