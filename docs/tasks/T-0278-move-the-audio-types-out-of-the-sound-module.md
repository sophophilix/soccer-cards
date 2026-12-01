---
id: T-0278
title: Move the audio types out of the sound module
component: web
kind: refactor
agent: refactorer
paths:
  - apps/web/src/lib/sound/sound.svelte.ts
  - apps/web/src/lib/sound/audio-types.ts
dependencies: []
max_changed_lines: 120
status: ready
---

## Goal

`sound.svelte.ts` is 391 lines, close to the 400-line lint limit, and
T-0279 adds speech to it. The browser audio interfaces move to their own
file first, so the next task has room. Nothing a player hears changes.

## Context

- `OscillatorLike`, `BufferSourceLike`, `GainLike` and `ContextLike` sit
  at the top of `sound.svelte.ts`. Other files import some of them from
  there.
- The `refactoring` skill: no behaviour change, no test change.

## Acceptance criteria

- The four interfaces live in `apps/web/src/lib/sound/audio-types.ts`.
- `sound.svelte.ts` re-exports the ones other files import, so no other
  file changes.
- `make check COMPONENT=web` passes with no test changed.

## Edge cases

- A type only one file uses stays unexported from the new file, so
  knip stays clean.

## Tests

- None change. The existing sound tests prove the behaviour is the same.

## Out of scope

- Any change to how sound plays.
