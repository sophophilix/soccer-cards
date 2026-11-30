---
id: T-0248
title: Fade the music in and out, and dip it under big sounds
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/**
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

ADR 0015 Amendment 1, D3a: the music never starts, stops or changes level with
a jump, and it dips so the whistle, the goal cheer and recorded lines stand out.

Start after T-0247 is merged.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1, D3a.
- `apps/web/src/lib/sound/sound.svelte.ts` after T-0247.

## Acceptance criteria

- Music fades in over 2 s from silence when it starts.
- Music fades out over 1.5 s on `stopMusic()`, on Music switched off and on the
  page hidden. The source stops only after the fade.
- Changing between `match` and `calm` changes the level over 1 s, without
  restarting the loop.
- `play('whistle')` and `play('goal')` lower the music to 40 % of its level
  over 0.15 s, and raise it back over 0.8 s after the sound ends.
- A second dip during a dip extends it. It doesn't stack lower.
- The fade times and the dip level are named constants in one place.

## Edge cases

- `startMusic` during a fade-out: the music fades back in from where it is, and
  doesn't play twice.
- Page hidden during a dip: the fade-out wins.
- The page shown again: the music fades in.

## Tests

- unit: `sound.svelte.test.ts`, with a fake clock and fake gain: each ramp's
  target and end time for start, stop, switch-off, hidden, level change, a dip
  and two overlapping dips; no second source after a quick stop and start.

## Out of scope

- Which screen plays what (T-0249, T-0250).
