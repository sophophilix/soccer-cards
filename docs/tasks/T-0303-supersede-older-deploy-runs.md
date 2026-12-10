---
id: T-0303
title: Cancel older deploy runs that are still waiting when main moves
component: ci
kind: fix
agent: infra-implementer
paths:
  - .github/workflows/deploy.yml
  - docs/how-to/set-up-hosting.md
dependencies: []
max_changed_lines: 120
status: ready
---

## Goal

On 2026-12-09 and 2026-12-10, merges in a row left an older deploy run
waiting for approval in the `deploy-production` concurrency group. The
newest run's deploy job then sat in `pending` behind it, or GitHub cancelled
the newest one instead. Twice the tech lead had to cancel runs by hand
before the newest commit could be approved. This task makes a new deploy
run cancel older ones that can no longer ship.

## Context

- `.github/workflows/deploy.yml` lines 15 to 19 explain the queue:
  `deploy` and `apply` each have a group with `cancel-in-progress: false`.
  A job waiting for approval is never cancelled by GitHub.
- The head-of-main guard (line 67) already stops an older commit from
  deploying, so an older run waiting for approval can never ship. Cancelling
  it loses nothing.
- `docs/how-to/set-up-hosting.md` has the section on approving deploys.

## Acceptance criteria

- A first job in `deploy.yml`, with no `needs`, lists the workflow's other
  runs on `main` and cancels each one that:
  - is for a commit older than this run's commit on `main`, and
  - has status `waiting`, `pending`, `queued` or `requested`.
- It runs again after `checks`, before `deploy`, because an older run may
  still have been in its checks the first time and be waiting by now.
- It never cancels a run whose status is `in_progress`, so a deploy or apply
  that has started always finishes.
- The job has only the permissions it needs (`actions: write`, plus
  `contents: read` if a step reads the repository). The workflow's default
  stays `contents: read`.
- It uses `gh` from the runner image with the job's `GITHUB_TOKEN`. No new
  action and no downloaded tool.
- The comment at lines 15 to 19 is updated to describe the new behaviour.
- The approving-deploys section of `set-up-hosting.md` says older runs
  are now cancelled for you.

## Edge cases

- Two pushes seconds apart: the newer run cancels the older one, and the
  older one's cancel step can't cancel the newer one because the newer
  commit isn't older on `main`.
- A rerun of an old run (`run_attempt` above 1) on a commit that is no
  longer the head: it cancels nothing newer, and the head-of-main guard
  still stops it.
- The API call fails: the job warns and the run carries on. A failed
  clean-up never blocks a deploy.

## Tests

- `make check COMPONENT=ci`: actionlint and zizmor pass with no new ignore.
- manual, reported in the pull request: after it merges, two plan pull
  requests merged a minute apart leave only the newer deploy run waiting.

## Out of scope

- Preview runs left waiting on closed pull requests (`preview.yml`). A
  separate brief if the tech lead wants it.
- Changing who approves or what deploys.
