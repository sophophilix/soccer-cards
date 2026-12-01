---
id: T-0268
title: Waive the cross-spawn advisory until its fix is a week old
component: ci
kind: fix
agent: infra-implementer
paths:
  - osv-scanner.toml
  - docs/security/accepted-advisories.md
dependencies: []
max_changed_lines: 30
status: ready
---

## Goal

On 2026-12-01 the OSV scan in the required `dependencies` job started
failing every pull request: `cross-spawn` 7.0.6 in `pnpm-lock.yaml`
matches GHSA-ghv9-86vm-4v8m (critical, command injection on Windows when
spawning batch files, fixed in 7.1.0). Every fixed release is under the
7-day `minimumReleaseAge`, so `pnpm` refuses to install one until
2026-12-05. The tech lead chose to waive the advisory until 2026-12-06
and keep the 7-day rule. A later task applies the real fix.

## Context

- `cross-spawn` 7.0.6 comes in only through `eslint`, a development tool.
  The site never runs it, and CI runs on Linux.
- Fixed releases: 7.1.0 (2026-11-28T18:48:48Z), 7.1.1, 7.1.2 and 8.0.0,
  all from the package's sole maintainer. 7.1.0 passes the 7-day rule on
  2026-12-05.
- The tech lead's decision, 2026-12-01, chosen from the lead's options:
  "Waive until 6 Dec (Recommended)": "Add a waiver for this one advisory
  to osv-scanner.toml, set to expire on 2026-12-06 so it can't be
  forgotten. The 7-day rule stays as it is. When 7.1.0 is old enough on
  5 Dec, T-0268 applies the real fix and removes the waiver." The real
  fix is now a separate task, after this one.
- `osv-scanner.toml` and `docs/security/accepted-advisories.md` hold the
  existing waivers; follow their pattern exactly.
- Skill: `ci-supply-chain`.

## Acceptance criteria

- `osv-scanner.toml` has one new `[[IgnoredVulns]]` entry for
  `GHSA-ghv9-86vm-4v8m` with `ignoreUntil = 2026-12-06` and a `reason`
  that names the package, the path through `eslint`, the scope, the date
  accepted and the follow-up fix.
- `docs/security/accepted-advisories.md` has a matching row under "Open",
  with the tech lead's words quoted above and the recheck date
  2026-12-06. Update "Last reviewed" to the current UTC time.
- No other entry changes, and the 7-day rule in `pnpm-workspace.yaml` is
  untouched.
- `make check COMPONENT=ci` passes, and an OSV scan of `pnpm-lock.yaml`
  with this config reports no unwaived advisory.

## Edge cases

- The scan also reports two unused ignores. Leave them; they are out of
  scope.

## Tests

No behaviour changes, so no test changes. The gate is the check:

- ci: `make check COMPONENT=ci` passes.

## Out of scope

- The `pnpm` override and lockfile change; the follow-up task does them
  on or after 2026-12-05.
- Any change to `minimumReleaseAge` or its exclusions.
- The unused ignores.
