---
id: T-0282
title: Move the music dip out of the sound module
component: web
kind: refactor
agent: refactorer
paths:
  - apps/web/src/lib/sound/**
dependencies: []
max_changed_lines: 200
status: ready
---

## Goal

`apps/web/src/lib/sound/sound.svelte.ts` is at 400 lines, the lint
maximum, so T-0283 cannot add to it. This task moves the music dip into
a module of its own, with no change in behaviour.

## Context

- The dip lives in `sound.svelte.ts`: the `dip` state, `clearDip`,
  `dipMusic`, the `talking` flag and the `onSpeaking` handler that
  share one ramp (`duck`, with `DUCK_LEVEL`, `DUCK_DOWN_S` and
  `DUCK_UP_S` from `fades.ts`). T-0279 made speech and sound dips share
  one owner; keep that rule exactly.
- `speech.ts` shows the pattern: a plain factory with its dependencies
  passed in.
- Skills: `refactoring`, `ts-style-guide`.

## Acceptance criteria

- A new module under `apps/web/src/lib/sound/` owns the dip: when the
  music goes down, and that it comes back up only when no clip is
  speaking and no sound dip is pending.
- `sound.svelte.ts` uses it and ends at 360 lines or fewer.
- No test file changes, and every existing test passes as it is.
- The module's public interface (`Sound`) is unchanged.

## Edge cases

- A whistle mid-clip, and speech ending inside a whistle dip: the
  tests in `sound-commentary.test.ts` already cover both and must pass
  unchanged.

## Tests

- None change (refactor). The existing `sound*.test.ts` and
  `music-fades.test.ts` prove behaviour is kept.

## Out of scope

- Any change to timing, levels or what dips the music.
- The music-start-while-speaking case (T-0279 review suggestion).
