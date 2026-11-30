---
id: T-0262
title: Take the November tool updates and patch minimatch
component: ci
kind: chore
agent: infra-implementer
paths:
  - package.json
  - apps/web/package.json
  - packages/*/package.json
  - pnpm-workspace.yaml
  - knip.json
  - .github/workflows/checks.yml
  - .github/workflows/preview.yml
dependencies: []
max_changed_lines: 120
status: ready
---

## Goal

Dependabot's pull request #436 updates 8 development tools, but CI fails
on it for two reasons, and GitHub has an open alert on `minimatch`. Take
the same updates on a task branch, fix both failures, and patch the alert,
so the tools stay current and the alert closes. #436 is then closed in
favour of this task's pull request.

## Context

- Pull request #436 bumps, within their current major versions:
  `@playwright/test` 1.65.0 to 1.65.1, `eslint` 10.14.0 to 10.15.0, `knip`
  6.44.2 to 6.45.1, `prettier` 3.9.10 to 3.10.1, `typescript-eslint`
  8.72.1 to 8.72.2, `wrangler` 4.158.0 to 4.162.0, `@sveltejs/kit` 3.1.1 to
  3.2.0 and `vite` 8.3.7 to 8.3.8. No new package.
- Failure 1, the `web` job: "The container image holds Playwright 1.65.0
  and pnpm-lock.yaml holds 1.65.1. Set the image tag and digest of the web
  job to the lockfile's version." The image is pinned by tag and digest in
  `.github/workflows/checks.yml` and `.github/workflows/preview.yml`.
- Failure 2, the `schema` and `game` jobs: `knip` 6.45.1 exits 1 with
  ".css Compiled extension excluded by knip.json → apps/web → project
  (imports not followed)". The `apps/web` project globs in `knip.json` list
  `.ts` and `.svelte` files only.
- Dependabot alert 1: `minimatch` from 7.0.0 up to but not including
  11.0.1, "potential denial of service via globparts amplification",
  development scope only, fixed in 11.0.1.
- Skills: `ci-supply-chain`, `ts-standards`. Lockfiles are written by
  `pnpm` only (AGENTS.md rule 9).

## Acceptance criteria

- The 8 tools are at the versions listed above in the `package.json` files
  and `pnpm-lock.yaml`, written by `pnpm`.
- Both workflows pin `mcr.microsoft.com/playwright:v1.65.1-noble` by its
  published digest, with the version in the trailing comment.
- `knip` passes in the `schema`, `game` and `web` gates. The `apps/web`
  project follows `.css` files, which clears the `.css` hint, and the
  `ignoreDependencies` entries that knip then reports as unneeded are
  removed. The one other finding allowed to be ignored is `$app` as an
  unlisted dependency in `apps/web/tsconfig.json`: it is SvelteKit's
  generated alias (`extends: "$app/tsconfig"`), not a package. Ignore it
  with `ignoreIssues` for that one file and the `unlisted` type only, with
  nothing wider. (Added 2026-11-30 after review; the tech lead approves it
  by merging this brief change.)
- `pnpm why minimatch -r` shows no version from 7.0.0 to 11.0.0; any
  override is in `pnpm-workspace.yaml` with a comment naming the alert.
- `make check COMPONENT=web`, `game`, `schema` and `ci` pass.

## Edge cases

- The digest must be the one Microsoft publishes for `v1.65.1-noble`;
  read it from the registry, never copy it from another project.
- A `minimatch` override must not push a package that needs an older
  major version onto one it can't use; check that `pnpm install` and the
  gates pass with it.
- `prettier` 3.10 may format some files differently; if the format check
  fails on existing files, stop and tell the lead rather than reformatting
  outside the paths.

## Tests

No behaviour changes, so no test changes. The gates are the check:

- ci: `make check COMPONENT=ci` passes, including the workflow linter.
- web, game, schema: `make check COMPONENT=<name>` passes with the new
  tools.

## Out of scope

- Major version updates.
- Any change to product code, tests or other workflows.
- Merging or closing #436; the lead closes it after this task merges.
