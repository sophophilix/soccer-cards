---
id: T-0283
title: Let each match moment wait for its commentary
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/**
  - apps/web/src/routes/match/MatchStage.svelte
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/MatchView.svelte.test.ts
  - apps/web/src/routes/match/Penalties.svelte.test.ts
  - apps/web/src/routes/games/pairs/PairsPlay.svelte.test.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

The card match shows a moment every 2.2 seconds, but many commentary
lines run 2.4 to 3.2 seconds, so the next moment cuts a line short or
drops the second commentator (T-0276 review, should_fix F1). On
2026-12-04 the tech lead chose to slow the match so every line is
heard: "let each moment wait, deploy after T-0281".

## Context

- Run after T-0282, which makes room in `sound.svelte.ts`, and T-0281.
- `MatchStage.svelte` has one timer effect that shows the next moment
  (or the half time step) after `MOMENT_MS` (2200), or
  `REDUCED_MOTION_MOMENT_MS` (150) with reduced motion. The chosen
  lines for each step are in `script` (from `commentaryScript`).
- `speech.ts` knows each clip's length (`clipSeconds`). The sound
  module plays lines only with Sounds on, the page shown, after the
  first input, and when the clip loaded.
- The test fakes that build a `Sound` by hand are in the listed screen
  tests and `sound-fakes.ts`; give them the new member only.
- Skills: `sveltekit-web`, `ts-style-guide`, `ts-testing`.

## Acceptance criteria

- The sound module tells a screen how long a set of lines will take to
  say, in milliseconds: the sum of their loaded clips' lengths plus a
  short gap between lines, or 0 when they would not be said (Sounds
  off, page hidden, before the first input, clip not loaded).
- Each step of the card match (kick-off, each moment, half time) lasts
  the longer of `MOMENT_MS` and the time its lines take, plus a short
  pause, so the next step's `say` never replaces or cuts in on lines
  still being said.
- With Sounds off, or no commentary list, the match keeps today's
  2.2 second steps.
- Reduced motion keeps its 150 ms steps; lines it cannot say are
  dropped as today, and the text still shows them.
- Skip still hushes and jumps to full time at once.

## Edge cases

- A clip that failed to load counts as 0 ms.
- Sounds switched off mid-match: the next step uses the short pace.
- A goal still cuts in: only over a line that is already late.

## Tests

- unit: in `apps/web/src/lib/sound/`, the time for lines: loaded
  clips summed with the gap; 0 with Sounds off, before input, or for a
  missing clip.
- component: `MatchStage.svelte.test.ts`: with a fake sound that
  reports 3000 ms for a moment's lines, the next moment waits for them;
  with 0 ms it comes after 2.2 s; reduced motion keeps 150 ms.

## Out of scope

- The shoot-out's pacing: its kicks follow the child's taps.
- Choosing lines, the clips themselves and the text.
