---
id: T-0284
title: Waive the second cross-spawn advisory until its fix is a week old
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

On 2026-12-04 the OSV scan in the required `dependencies` job started
failing every pull request again: `cross-spawn` 7.0.6 in
`pnpm-lock.yaml` matches GHSA-m6qr-m48x-3xhh (high, argument injection
on Windows through `cmd.exe`, published 2026-12-04T00:14Z, fixed in
7.1.0). It is the same package, path and fix as GHSA-ghv9-86vm-4v8m,
waived until 2026-12-06 by T-0268. The tech lead chose the same waiver
on 2026-12-04: "Waive until 2026-12-06 (Recommended)".

## Context

- `cross-spawn` comes only through ESLint, a development tool. The site
  never runs it, and CI runs on Linux.
- 7.1.0 clears the seven-day `minimumReleaseAge` at 2026-12-05T18:48Z.
  The follow-up fix then removes both waivers.

## Acceptance criteria

- `osv-scanner.toml` ignores GHSA-m6qr-m48x-3xhh until 2026-12-06, with
  a reason that names the package, the path and the tech lead's words.
- `docs/security/accepted-advisories.md` lists it under Open.
- The `dependencies` job passes.

## Edge cases

- The waiver ends by itself on 2026-12-06, so it can't be forgotten.

## Tests

- CI: the `dependencies` job.

## Out of scope

- The upgrade to `cross-spawn` 7.1.0 (the follow-up on 2026-12-05).
