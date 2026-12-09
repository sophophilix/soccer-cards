---
id: T-0291
title: Take Dependabot's December 7 minor and patch updates
component: web
kind: chore
agent: web-implementer
paths:
  - package.json
  - apps/web/package.json
  - pnpm-lock.yaml
  - apps/web/src/**/*.svelte
  - docs/tasks/T-0291-take-the-december-7-dev-updates.md
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

Dependabot PR #485 updates ten existing packages to newer minor or patch
releases. Its `web` gate fails because `prettier-plugin-svelte` 4.2.0
formats 18 Svelte files differently from 4.1.1. This task takes the same
updates and reformats those files, so the change lands with every gate
passing. PR #485 is then closed in its favour.

## Context

- The updates, from PR #485:

  | Package | From | To |
  | --- | --- | --- |
  | `@vitest/browser-playwright` | 5.1.0 | 5.1.1 |
  | `@vitest/coverage-v8` | 5.1.0 | 5.1.1 |
  | `fast-check` | 4.10.2 | 4.11.0 |
  | `knip` | 6.45.1 | 6.48.0 |
  | `prettier-plugin-svelte` | 4.1.1 | 4.2.0 |
  | `typescript-eslint` | 8.72.2 | 8.73.0 |
  | `vitest` | 5.1.0 | 5.1.1 |
  | `wrangler` | 4.162.0 | 4.166.0 |
  | `@sveltejs/kit` | 3.2.0 | 3.4.0 |
  | `svelte` | 5.57.3 | 5.59.1 |

- No new package. Change only the version ranges in `package.json` and
  `apps/web/package.json`, then run `pnpm install` to write the lockfile.
- `minimumReleaseAge` in `pnpm-workspace.yaml` stays as it is.
- CI's `web` log on PR #485 lists the 18 files Prettier flags, all under
  `apps/web/src`.
- Skills: `ts-standards`, `sveltekit-web`, `ci-supply-chain`.

## Acceptance criteria

- The ten packages are at the versions in the table, or the newest
  release that pnpm's release age allows, with the reason stated.
- No other direct dependency changes version.
- `pnpm exec prettier --write` has been run on the flagged files, and the
  Svelte diff is formatting only.
- `make check COMPONENT=web` passes, including `format:check`,
  `typecheck` and `lint`.
- `make check COMPONENT=game` and `make check COMPONENT=schema` pass.
- `osv-scanner scan --config=osv-scanner.toml --lockfile=pnpm-lock.yaml`
  reports nothing new.

## Edge cases

- pnpm refuses a version for its release age: take the newest allowed
  release, and report it. Don't lower `minimumReleaseAge`.
- `typecheck` or `lint` fail for a reason other than formatting (for
  example a new `svelte-check` or `typescript-eslint` rule): fix it only
  if the fix is under 30 lines and changes no behaviour. Otherwise drop
  that package's update and report it.
- The change goes over 400 lines: stop and report the count per file.

## Tests

- No test changes. Formatting and version updates change no behaviour,
  and the existing suites are the proof.

## Out of scope

- `minimatch` 11.0.10 (T-0290).
- Dependabot PR #484 (GitHub Actions).
- Any change to behaviour or to Prettier's configuration.
