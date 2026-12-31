# Accepted advisories and exceptions

> Status: Draft
> Created: 2026-11-16T20:49:05Z
> Last reviewed: 2026-12-30T10:00:00Z
> Next review: 2026-11-23

Only the tech lead accepts a security risk (AGENTS.md rule 1). This page
lists each acceptance in the tech lead's own words, so a scanner finding
can be matched to a decision. The lead adds a row when the tech lead
decides, and checks every open row when it writes a plan.

Each row records a decision already made. The page itself has not been
reviewed.

## Open

| Item                                                                                                                       | Package                                                                                                                                         | Scope                                                                                                                               | Accepted               | Tech lead's words                                                                                                                        | Recheck                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9), moderate                                         | `pillow` 13.0.0, in the data pipeline                                                                                                           | Offline build only. The flaw is in `ImageMath`, which the pipeline never imports. The worst case is a crash.                        | 2026-12-22             | "fix everything", in reply to the lead's offer of a time-limited waiver                                                                  | 2027-01-05. Upgrade when a fixed release exists. None existed on 2026-12-22.                                              |
| [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr), moderate                                         | `minimatch` 11.0.10, through ESLint and typescript-eslint                                                                                       | Development tools only. The globs come from this repository, and nothing reaches the browser.                                       | 2026-12-30             | "yes, add the waiver", to the lead's offer of a waiver until 2027-01-02                                                                  | 2027-01-02. After 2027-01-01T21:29Z, when 11.0.25 is seven days old, raise the override to `^11.0.25` and close this row. |
| Every advisory OSV lists for `data/voice/uv.lock` on 2026-12-31 (88 groups, listed by ID in `data/voice/osv-scanner.toml`) | `orjson` 3.13.0, `pillow` 12.3.0, `transformers` 5.2.0, `torch`, `starlette`, `gradio`, `diffusers`, `setuptools`, in the commentary voice tool | Runs only on the tech lead's computer. CI scans the lock and warns on any advisory not in that file. `orjson` has no fixed release. | 2026-12-01, 2026-12-31 | "yes agree, add dependabot for data/voice" (#449), and "yes pls" on 2026-12-31, to the lead's offer to accept the advisories added since | 2027-03-01. Upgrade when `chatterbox-tts` allows it, or ask the tech lead to extend.                                      |
| Release age under seven days                                                                                               | `pnpm` 12.21.0, published 2026-11-13                                                                                                            | The package manager pin                                                                                                             | 2026-11-16             | "keep pnpm 12.21.0"                                                                                                                      | Closes by itself on 2026-11-20, when the release is seven days old.                                                       |

## Closed

| Item                                                                     | Package                                                   | Closed     | Why                                                                                                                                                  |
| ------------------------------------------------------------------------ | --------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) | `deepmerge` 4.3.1, through `@sveltejs/vite-plugin-svelte` | 2026-11-18 | GitHub withdrew the advisory on 2026-11-16T18:55:38Z, and OSV-Scanner no longer reports it. The tech lead had said "accept deepmerge" on 2026-11-16. |
| [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) | `cross-spawn` 7.0.6, through ESLint                       | 2026-12-05 | T-0285 overrides `cross-spawn` to 7.1.1, the fixed release, and removes the waiver.                                                                  |
| [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) | `cross-spawn` 7.0.6, through ESLint                       | 2026-12-05 | T-0285 overrides `cross-spawn` to 7.1.1, the fixed release, and removes the waiver.                                                                  |
| [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) | `minimatch` 11.0.9, through development tools             | 2026-12-08 | T-0290 overrides `minimatch` 11.x to 11.0.10, the fixed release, and removes the waiver.                                                             |
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `minimatch` 10.2.6, through ESLint and typescript-eslint  | 2026-12-22 | No affected `minimatch` is left in the lockfile; it resolves 11.0.10. The waiver lapsed on 2026-12-18 and is removed.                                |
| [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) | `picomatch` 4.0.7                                         | 2026-12-22 | GitHub withdrew the advisory on 2026-11-18T15:38:56Z. The waiver lapsed on 2026-12-18 and is removed.                                                |

## How to recheck

1. Run the scanner on `pnpm-lock.yaml`.
2. For each open row, look for a fixed release of the package.
3. If one exists, write a task that upgrades it, and move the row to
   "Closed" in the pull request that lands the upgrade.
4. If a row's date has passed with no fix, ask the tech lead to extend it
   or to choose another fix.
