---
id: T-0268
title: Patch cross-spawn for advisory GHSA-ghv9-86vm-4v8m
component: ci
kind: fix
agent: infra-implementer
paths:
  - pnpm-workspace.yaml
  - pnpm-lock.yaml
dependencies: []
max_changed_lines: 40
status: ready
---

## Goal

On 2026-12-01 the OSV scan in the `dependencies` job started failing
every pull request: `cross-spawn` 7.0.6 in `pnpm-lock.yaml` matches
GHSA-ghv9-86vm-4v8m (critical, command injection on Windows when
spawning batch files, fixed in 7.1.0). Lift `cross-spawn` to 7.1.0 or
later so the scan passes again.

## Context

- `pnpm why cross-spawn -r`: one version, 7.0.6, pulled in by `eslint`, a
  development tool only. The site never runs it.
- `pnpm-workspace.yaml` already lifts `minimatch` with an `overrides`
  entry and a comment naming its alert. Follow that pattern.
- Skills: `ci-supply-chain`, `ts-standards`. Lockfiles are written by
  `pnpm` only (AGENTS.md rule 9).

## Acceptance criteria

- `pnpm why cross-spawn -r` shows no version below 7.1.0.
- Any override is in `pnpm-workspace.yaml` with a comment naming
  GHSA-ghv9-86vm-4v8m and when to drop it, as for `minimatch`.
- `pnpm-lock.yaml` is written by `pnpm install`.
- The OSV scan of `pnpm-lock.yaml` finds no advisory.
- `make check COMPONENT=web`, `game`, `schema` and `ci` pass.

## Edge cases

- If `eslint` or another package needs a `cross-spawn` range that 7.1.0
  does not satisfy, stop and tell the lead.
- If a newer `eslint` already asks for 7.1.0, prefer that update within
  its current major version over an override, and say which you chose.

## Tests

No behaviour changes, so no test changes. The gates are the check:

- ci: `make check COMPONENT=ci` passes.
- web, game, schema: `make check COMPONENT=<name>` passes.

## Out of scope

- The unused ignores that OSV reports in `osv-scanner.toml`.
- Dependabot pull request #454 and any other version update.
