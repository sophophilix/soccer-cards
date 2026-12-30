---
id: T-0357
title: Lift js-yaml, ws and minimatch past their new advisories
component: ci
kind: fix
agent: infra-implementer
paths:
  - pnpm-workspace.yaml
  - pnpm-lock.yaml
  - .github/workflows/scans.yml
  - docs/tasks/T-0357-lift-js-yaml-ws-and-minimatch.md
dependencies: []
max_changed_lines: 90
status: ready
---

## Goal

The `dependencies` scan in `scans.yml` now fails on every branch,
`main` included, so no pull request can merge. OSV added five advisories
to packages in `pnpm-lock.yaml` on 2026-12-30. All three packages come
through development tools only, and each fixed release is older than the
seven-day release age:

| Package          | Locked  | Advisories                                     | Fixed   | Fix published |
| ---------------- | ------- | ---------------------------------------------- | ------- | ------------- |
| `js-yaml` 4.x    | 4.3.2   | GHSA-2xrw-5p2q-h55j (7.5)                      | 4.3.3   | 2026-12-06    |
| `ws`             | 8.23.0  | GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr (7.5) | 8.23.2  | 2026-12-09    |
| `minimatch` 11.x | 11.0.10 | GHSA-2mvf-44v5-7m6v, GHSA-49wm-jrhm-7jr8 (3.7) | 11.0.12 | 2026-12-08    |

This task lifts all three, so the scan passes again with no new waiver.

## Context

- `js-yaml` 4.3.2 comes from `json-schema-to-typescript` through
  `@apidevtools/json-schema-ref-parser`, a dev dependency of
  `packages/schema`. A separate `js-yaml` 5.5.0 is not affected; leave
  it alone.
- `ws` 8.23.0 comes from `@vitest/browser` and from `miniflare` through
  `wrangler`, both dev tools.
- `pnpm-workspace.yaml` already overrides `minimatch@>=7.0.0 <11.0.10`
  to `^11.0.10` and `ws@>=8.0.0 <8.23.0` to `^8.23.0`. Change those two
  entries' bounds, and add one in the same form for `js-yaml` 4.x
  (`js-yaml@>=4.0.0 <4.3.3: ^4.3.3`). Each comment names its advisories.
- GHSA-p9q2-3w37-w9wr (`minimatch`, fixed in 11.0.25) stays waived in
  `osv-scanner.toml` until its fix clears the release age at
  2027-01-01T21:29Z. That is a separate follow-up. Don't touch it here.
- `dependency-review` (round 2, found in CI on #627): it has no allow
  list, so the tech lead's waiver of GHSA-p9q2-3w37-w9wr (until
  2027-01-02) reached only OSV-Scanner. Because `minimatch` now changes
  version, `dependency-review` flags 11.0.22 for that advisory. In
  `.github/workflows/scans.yml`, give the pinned
  `actions/dependency-review-action` step `allow-ghsas:
  GHSA-p9q2-3w37-w9wr`, with a comment naming the waiver, its end date
  and that the 11.0.25 follow-up removes it. No other advisory.
- `minimumReleaseAge: 10080` stays.
- Skills: `ci-supply-chain`, `ts-standards`.

## Acceptance criteria

- `pnpm-lock.yaml` has no `js-yaml` 4.x below 4.3.3, no `ws` below
  8.23.2 and no `minimatch` 11.x below 11.0.12. It is written by
  `pnpm install`, never by hand.
- No other package changes version.
- `osv-scanner scan source --config=osv-scanner.toml
--lockfile=pnpm-lock.yaml` reports no advisory.
- `dependency-review` passes on the pull request, with only
  GHSA-p9q2-3w37-w9wr allowed.
- `make check COMPONENT=ci` passes for the workflow change.
- `make check COMPONENT=web` and `make check COMPONENT=schema` pass,
  or the browser part is reported unavailable if the sandbox stops it.

## Edge cases

- pnpm refuses a fixed release for its age: stop and report. Don't
  lower `minimumReleaseAge`.
- A package pins a range that refuses the fix: stop and report. Don't
  widen an override beyond its major version.

## Tests

- No unit test changes. The scanner and the web and schema gates are
  the proof.

## Out of scope

- GHSA-p9q2-3w37-w9wr and its waiver.
- The Dependabot group in #612.
