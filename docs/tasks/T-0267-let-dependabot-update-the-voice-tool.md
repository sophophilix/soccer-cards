---
id: T-0267
title: Watch the voice tool with Dependabot, not dependency review
component: ci
kind: chore
agent: infra-implementer
paths:
  - .github/dependabot.yml
  - .github/workflows/scans.yml
  - .github/dependency-review-config.yml
dependencies: []
max_changed_lines: 100
status: ready
---

## Goal

The commentary voice tool in `data/voice` (T-0265) has its own `uv`
project, and its lockfile has known advisories in packages Chatterbox
pins. It runs only on the tech lead's computer. On 2026-12-01 the tech lead
accepted that risk for this local tool ("yes agree, add dependabot for
data/voice") on condition that Dependabot watches it, so fixes arrive as
pull requests.

The `dependency-review` job, a required check, fails on T-0265's pull
request (#449) because of those accepted advisories in
`data/voice/uv.lock`. Under that same decision, a pull request whose
only dependency changes are in `data/voice` gets the review as warnings,
while every other pull request is reviewed as now.

## Context

- `.github/dependabot.yml`: the `uv` entries for `/data/pipeline` and
  `/apps/api` are the pattern to follow.
- T-0265 adds `data/voice/pyproject.toml` and `data/voice/uv.lock`. Its
  `[tool.uv]` section has `override-dependencies` (numpy) and
  `constraint-dependencies` (setuptools below 81).
- `.github/workflows/scans.yml`, job `dependency-review`:
  `actions/dependency-review-action` v5.0.0, pinned by commit, with no
  configuration today.
- The waiver and its controls are in #449's description.
- Skill: `ci-supply-chain`.

## Acceptance criteria

- `.github/dependabot.yml` has a `uv` entry for `/data/voice` on the same
  terms as `/apps/api`: weekly on Monday, a 14-day cooldown, minor and
  patch updates grouped, and `build` commit messages with the scope.
- A comment on the entry says it is a local-only tool, which is why it is
  watched but not scanned in CI.
- The pinned action has no setting to leave out one path (found
  2026-12-01, reading `action.yml` and `src/schemas.ts` at the pinned
  commit). On 2026-12-01 the tech lead chose its documented `warn-only`
  setting instead, applied only as follows (the tech lead approves this
  by merging this brief change).
- A step before the action lists the pull request's changed files, from
  the GitHub API with the job's own token and read-only permissions, or
  from `git diff` against the base commit. It handles more than 100
  files. No new action or package.
- A changed file is a dependency file when its name is `package.json`,
  `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `pyproject.toml`, `uv.lock` or
  matches `requirements*.txt`, or when it is under `.github/`.
- `warn-only` is `true` only when the pull request changes at least one
  dependency file under `data/voice/` and no dependency file anywhere
  else. In every other case the action runs exactly as before, failing
  on findings. If listing the files fails, the step fails; it never
  falls back to warnings.
- A comment by the step names the waiver in #449 and its review date,
  2027-03-01.
- `make check COMPONENT=ci` passes.

## Edge cases

- A pull request that changes `data/voice/uv.lock` and also
  `pnpm-lock.yaml`, or a workflow: full check, failing on findings.
- A pull request that changes `data/voice/uv.lock` and `.gitignore`
  (T-0265's shape): warnings only, since `.gitignore` is not a
  dependency file.
- A file name with spaces or a renamed file: compared by its new path.
- This merges before T-0265, which it unblocks. Dependabot reports a
  missing directory until T-0265 lands; that is expected.

## Tests

No behaviour changes, so no test changes. The gate is the check:

- ci: `make check COMPONENT=ci` passes, including the workflow linter.

## Out of scope

- Adding `data/voice/uv.lock` to the OSV scan in `scans.yml`.
- Any change to the other jobs in `scans.yml`.
- Changing any package version in `data/voice`.
