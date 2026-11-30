---
id: T-0259
title: Move the sound module's test fakes into one shared file
component: web
kind: refactor
agent: refactorer
paths:
  - apps/web/src/lib/sound/sound-fakes.ts
  - apps/web/src/lib/sound/sound.svelte.test.ts
  - apps/web/src/lib/sound/sound-files.test.ts
dependencies: []
tests_may_change: true
max_changed_lines: 300
status: ready
---

## Goal

T-0248's first build came to 612 lines. About 240 of them moved the fake audio
context, gains, sources and clock out of `sound.svelte.test.ts` into a shared
`sound-fakes.ts`, because the lint rule `max-lines` (400) needs the tests split.
This task makes only that move, so the fade work that follows is small.

Its first build is on branch `wip/T-0248-full`. Start a new branch from `main`
and take only the move from there.

## Context

- `apps/web/src/lib/sound/sound.svelte.test.ts` and `sound-files.test.ts` (T-0247):
  the fakes each test file builds.
- `wip/T-0248-full`: `apps/web/src/lib/sound/sound-fakes.ts`.

## Acceptance criteria

- `sound-fakes.ts` exports the fake context, gain, oscillator, buffer source and
  clock that both test files use, and nothing that no test uses (knip passes).
- `sound.svelte.test.ts` and `sound-files.test.ts` import them instead of
  defining their own.
- No test is added, removed or changed in what it checks. The same tests pass,
  with the same names.
- No file outside the test files and `sound-fakes.ts` changes.

## Edge cases

- A fake that only one file uses may stay in that file.

## Tests

- The existing tests in both files pass unchanged in what they assert.

## Out of scope

- Any change to `sound.svelte.ts`, fades or dips (T-0248, T-0260).
