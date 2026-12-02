---
id: T-0280
title: Lift ws to 8.23.0 to fix its advisory
component: ci
kind: fix
agent: infra-implementer
paths:
  - pnpm-workspace.yaml
  - pnpm-lock.yaml
dependencies: []
max_changed_lines: 60
status: ready
---

## Goal

OSV-Scanner reports GHSA-37g9-w4hg-h9qr (high, CVSS 7.5) in `ws` 8.21.0
and 8.22.2, fixed in 8.23.0. The required `dependencies` check fails on
every pull request until it is fixed. `ws` 8.23.0 was released on
2026-11-12, so it is past the seven-day release age and can be used now.

## Context

- `ws` 8.21.0 comes from `wrangler` through `miniflare`. `ws` 8.22.2
  comes from `@vitest/browser`. Both are development tools. The site
  never runs `ws`.
- `pnpm-workspace.yaml` already has an `overrides` block
  (`minimatch@>=7.0.0 <11.0.1: ^11.0.1`). Follow it.
- `minimumReleaseAge: 10080` stays. With it, pnpm picks 8.23.0, not
  8.23.1 (2026-11-27).
- Skills: `ci-supply-chain`, `ts-standards`.

## Acceptance criteria

- `pnpm-workspace.yaml` adds the override `ws@>=8.0.0 <8.23.0: ^8.23.0`.
- `pnpm install` rewrites `pnpm-lock.yaml`. The lockfile has no `ws`
  below 8.23.0, and no other package changes version.
- `osv-scanner scan source --config=osv-scanner.toml
  --lockfile=pnpm-lock.yaml` reports no `ws` advisory.
- `make check COMPONENT=web` passes, which covers the browser tests that
  use `ws`.

## Edge cases

- `wrangler` or `@vitest/browser` pins a range that refuses 8.23:
  stop and report. Don't widen the override.

## Tests

- No unit test changes. The scanner and the web gate are the proof.

## Out of scope

- The cross-spawn waiver (T-0268) and its follow-up.
- Unused ignores in `osv-scanner.toml`.
- Any other package update.
