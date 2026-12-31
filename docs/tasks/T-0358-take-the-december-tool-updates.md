---
id: T-0358
title: Take the December package updates and the Playwright 1.66 image
component: ci
kind: chore
agent: infra-implementer
paths:
  - package.json
  - apps/web/package.json
  - packages/*/package.json
  - pnpm-lock.yaml
  - pnpm-workspace.yaml
  - knip.json
  - .github/workflows/checks.yml
  - .github/workflows/preview.yml
dependencies: []
max_changed_lines: 150
status: ready
---

## Goal

Dependabot's pull request #612 updates 16 packages within their current
major versions, but CI fails on it before any test runs, because the
web job's container image holds Playwright 1.65.1 and the lockfile holds
1.66.0. Take the same updates on a task branch, move the image to
Playwright 1.66.0 by digest, and close #612 in favour of this task's
pull request. This follows T-0262, which did the same in November.

## Context

- #612 bumps, all within their major versions:
  - tools: `@playwright/test` 1.65.1 to 1.66.0, `eslint` 10.16.0 to
    10.17.0, `globals` 17.14.0 to 17.15.0, `knip` 6.49.0 to 6.56.0,
    `prettier` 3.10.1 to 3.10.3, `svelte-check` 4.7.8 to 4.8.0,
    `typescript-eslint` 8.74.0 to 8.75.0, `wrangler` 4.169.1 to 4.173.1,
    `@types/node` 26.6.11 to 26.6.12;
  - the site: `svelte` 5.59.2 to 5.61.0, `@sveltejs/kit` 3.4.1 to 3.5.2,
    `@sveltejs/vite-plugin-svelte` 7.3.2 to 7.3.3, `vite` 8.4.0 to 8.4.3,
    and the three `@fontsource` packages 5.3.0 to 5.3.1.
    No new package.
- The failure, the `web` job: "The container image holds Playwright 1.65.1
  and pnpm-lock.yaml holds 1.66.0. Set the image tag and digest of the web
  job to the lockfile's version." The image is pinned by tag and digest in
  `.github/workflows/checks.yml` (line 178) and
  `.github/workflows/preview.yml` (line 83).
- The digest of `mcr.microsoft.com/playwright:v1.66.0-noble`: the sandbox
  blocks `mcr.microsoft.com`, so the tech lead read it from the registry
  on 2026-12-31:
  `sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe`.
  Use only that value.
- The T-0357 overrides in `pnpm-workspace.yaml` (js-yaml, ws, minimatch)
  stay. `minimumReleaseAge: 10080` stays.
- `svelte`, `@sveltejs/kit` and `vite` ship in the site. Their changes
  reach players, so the full web gate, browser tests included, is the
  proof, in CI if the sandbox stops it here.
- Skills: `ci-supply-chain`, `ts-standards`. Lockfiles are written by
  `pnpm` only (AGENTS.md rule 9).

## Acceptance criteria

- The 16 packages are at the versions listed above in the `package.json`
  files and `pnpm-lock.yaml`, written by `pnpm`. No other package changes
  major version.
- Both workflows pin `mcr.microsoft.com/playwright:v1.66.0-noble` by the
  given digest, with the version in the trailing comment.
- `osv-scanner scan source --config=osv-scanner.toml
--lockfile=pnpm-lock.yaml` reports no advisory beyond the waived ones.
- `make check COMPONENT=web`, `game`, `schema` and `ci` pass, with any
  part the sandbox stops reported as unavailable.

## Edge cases

- pnpm refuses a version for its release age: take the newest version
  that passes and report it. Don't lower `minimumReleaseAge`.
- `knip` 6.56 or `svelte-check` 4.8 reports new findings: fix them in
  `knip.json` only if the fix is a config change in the T-0262 form, with
  nothing wider. Otherwise stop and report.
- `prettier` 3.10.3 formats existing files differently: stop and report
  rather than reformatting files outside the paths.
- A `svelte` or `@sveltejs/kit` change breaks a test: stop and report the
  failing test. Don't change product code or tests.

## Tests

No behaviour changes, so no test changes. The gates are the check:

- ci: `make check COMPONENT=ci` passes, including the workflow linter.
- web, game, schema: `make check COMPONENT=<name>` passes with the new
  packages, browser tests in CI.

## Out of scope

- Major version updates.
- Any change to product code, tests or other workflows.
- The GHSA-p9q2-3w37-w9wr waiver and the 11.0.25 follow-up.
