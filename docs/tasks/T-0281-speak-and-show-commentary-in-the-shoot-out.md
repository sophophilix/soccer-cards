---
id: T-0281
title: Speak and show commentary in the shoot-out
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/match/MatchStage.svelte
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/commentary.ts
  - apps/web/src/routes/match/commentary.test.ts
  - apps/web/src/routes/match/Penalties.svelte
  - apps/web/src/routes/match/Penalties.svelte.test.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

This task brings the commentators into the penalty shoot-out, as T-0276
did for the card match. Each kick gets its spoken lines, and the text
shows them with who said them (ADR 0015 D5, D7).

## Context

- T-0276 gave `MatchStage.svelte` the commentary list and
  `commentarySeed`. It did not pass them to `Penalties`.
- `MatchStage.svelte` draws each kick's text line in its commentary log,
  with `said: []` (about line 101). Its `say` helper speaks lines and
  hushes on leaving. `Penalties.svelte` plays the kick sound.
- `commentaryScript` in `commentary.ts` chooses the card match's lines up
  front. Kicks depend on the player's picks, so each kick's lines are
  chosen when the kick is taken, not up front.
- `chooseLines` (`apps/web/src/lib/commentary/`) picks the lines;
  `sound.say` and `sound.hush` say them. The second commentator answers
  a shoot-out goal about one time in three (tech lead, 2026-12-02:
  "keep it one in three for penalties").
- The first run stopped on 2026-12-05: the brief named only
  `Penalties.svelte`, and the kick text lives in `MatchStage.svelte`.
  This version adds `MatchStage.svelte` and its test.
- `MatchStage.svelte` is at 343 lines and the lint limit is 400. Keep
  the choosing in `commentary.ts` and the screen wiring short.
- Skills: `sveltekit-web`, `ts-style-guide`, `ts-testing`,
  `child-safety-privacy`.

## Acceptance criteria

- Each kick gets `pk-goal`, `pk-save` or `pk-miss` lines, said after
  the kick sound. A goal cuts in.
- The kick that ends the shoot-out is chosen with `deciding: true`.
  Every other kick uses `deciding: false`.
- The shoot-out's line memory starts from the card match's memory at
  full time, so `chooseLines` avoids lines the match just said.
- Under each kick's text line in the `MatchStage` log, each spoken
  line, starting "Commentator:" or "Second commentator:", shown whether
  Sounds is on or off.
- Leaving the screen hushes the commentary.
- The same seed and the same kicks give the same lines. A kick's lines
  don't change when a later kick is taken.

## Edge cases

- No commentary list in the build: the shoot-out plays as today, with
  no spoken lines and no extra text.
- Reduced motion: the text still shows every chosen line.
- Sudden death kicks after the first five each get their lines, and
  the deciding one is marked.

## Tests

- unit: `apps/web/src/routes/match/commentary.test.ts`: the event for
  each kick outcome; the deciding flag only on the last kick of an
  over shoot-out; the same seed gives the same lines; the shoot-out
  starts from the match's final memory.
- component: `apps/web/src/routes/match/MatchStage.svelte.test.ts`:
  each kick says the lines for its outcome; a goal cuts in; the log
  shows each line with its speaker; no list, no extra text; leaving
  hushes.
- component: `apps/web/src/routes/match/Penalties.svelte.test.ts`, only
  if `Penalties.svelte` changes.

## Out of scope

- The card match's lines (T-0276).
- Choosing lines and playing clips.
- Pacing a step by its clip length (T-0283).
