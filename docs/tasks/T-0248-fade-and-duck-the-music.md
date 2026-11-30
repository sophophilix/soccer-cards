---
id: T-0248
title: Fade the music in and out, and between levels
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/fades.ts
  - apps/web/src/lib/sound/sound.svelte.ts
  - apps/web/src/lib/sound/sound-fakes.ts
  - apps/web/src/lib/sound/music-fades.test.ts
  - apps/web/src/lib/sound/sound.svelte.test.ts
  - apps/web/src/lib/sound/sound-files.test.ts
dependencies: []
max_changed_lines: 350
status: ready
---

## Goal

ADR 0015 Amendment 1, D3a: the music never starts, stops or changes level with
a jump. The dips under big sounds are T-0260.

Start after T-0259 is merged. The first build is on branch `wip/T-0248-full`;
start a new branch from `main` and take the fade parts from there.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1, D3a.
- `apps/web/src/lib/sound/sound.svelte.ts` after T-0247.

## Acceptance criteria

- Music fades in over 2 s from silence when it starts.
- Music fades out over 1.5 s on `stopMusic()`, on Music switched off and on the
  page hidden. The source stops only after the fade.
- Changing between `match` and `calm` changes the level over 1 s, without
  restarting the loop.
- The fade times and the dip level are named constants in one place.

## Edge cases

- `startMusic` during a fade-out: the music fades back in from where it is, and
  doesn't play twice.
- The page shown again: the music fades in.

## Tests

- unit: `sound.svelte.test.ts`, with a fake clock and fake gain: each ramp's
  target and end time for start, stop, switch-off, hidden, level change, a dip
  and two overlapping dips; no second source after a quick stop and start.

## Out of scope

- Dips (T-0260). Which screen plays what (T-0249, T-0250).
