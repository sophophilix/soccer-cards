---
id: T-0260
title: Dip the music under the whistle and the goal cheer
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/fades.ts
  - apps/web/src/lib/sound/sound.svelte.ts
  - apps/web/src/lib/sound/sound-fakes.ts
  - apps/web/src/lib/sound/music-fades.test.ts
dependencies: []
max_changed_lines: 200
status: ready
---

## Goal

ADR 0015 Amendment 1, D3a: the music dips so the whistle and the goal cheer
stand out, then comes back.

Start after T-0248 is merged. The first build of this part is on branch
`wip/T-0248-full`. Start a new branch from `main` and take the dip parts from there.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1, D3a.
- `apps/web/src/lib/sound/fades.ts` and `sound.svelte.ts` after T-0248.

## Acceptance criteria

- `play('whistle')` and `play('goal')` lower the music to 40 % of its level over
  0.15 s, and raise it back over 0.8 s after the sound ends. A file's length is
  its decoded length, and a tone's length is its notes' length.
- A second dip during a dip extends it. It doesn't stack lower.
- `play('kick')`, `right` and `wrong` don't dip the music.
- The dip level and times are named constants in `fades.ts`.

## Edge cases

- Page hidden during a dip: the dip's timer is cleared and the fade-out wins.
- Music off during a dip: nothing comes back up.

## Tests

- unit: `music-fades.test.ts`: the dip's ramps, two overlapping dips, no dip for
  a kick, hidden during a dip, and music off during a dip.

## Out of scope

- Which screen plays what (T-0249, T-0250).
