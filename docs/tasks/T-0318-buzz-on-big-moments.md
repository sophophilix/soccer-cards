---
id: T-0318
title: Buzz the phone on the game's big moments
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/ui/haptics.ts
  - apps/web/src/lib/ui/haptics.test.ts
  - apps/web/src/routes/packs/PacksView.svelte
  - apps/web/src/routes/packs/PacksView.svelte.test.ts
  - apps/web/src/routes/match/MatchStage.svelte
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/MatchStage.buzz.svelte.test.ts
  - apps/web/src/routes/packs/PacksView.buzz.svelte.test.ts
dependencies: []
max_changed_lines: 250
status: ready
---

## Goal

Native games on Android give a short buzz when something big happens. A
pack tearing open and a goal should feel like that on the tech lead's
Pixel.

## Context

- `navigator.vibrate` exists in Chrome on Android, and not in Safari.
- `apps/web/src/lib/sound/settings.svelte.ts`: the player's `sounds`
  switch. A buzz is part of the game's feedback, so it follows that switch:
  sounds off means no buzz. This needs no new setting.
- `apps/web/src/lib/ui/motion.ts`: `prefersStill()`. Reduced motion also
  means no buzz.
- The callers:
  - `apps/web/src/routes/packs/PacksView.svelte`: where `tearPack` runs
    (about line 167), and where a Legend or Icon card is revealed.
  - `apps/web/src/routes/match/MatchStage.svelte`: where a moment is
    revealed and `isGoal` is worked out (about line 213), for the home
    side's goals only, and at full time when the player wins.

## Acceptance criteria

- `haptics.ts` exports `buzz(pattern)` and a `BUZZ` table of named
  patterns: `tear`, `bigCard`, `goal`, `win`. Each pattern is 200ms or less
  in total and never repeats.
- `buzz` does nothing when `navigator.vibrate` is missing, when sounds are
  off, or when `prefersStill()` is true. It never throws.
- The pack tear buzzes `tear`, and a Legend or Icon reveal buzzes
  `bigCard`.
- A home goal buzzes `goal`, an away goal doesn't, and a win at full time
  buzzes `win`.
- A replay of the match doesn't buzz again.

## Edge cases

- `navigator.vibrate` throws or returns false: ignored.
- Sounds switched off during a match: the next goal doesn't buzz.
- A skipped reveal: the buzz for it doesn't fire after the skip.
- Penalties: a scored home penalty buzzes `goal`.

## Tests

- unit: `haptics.test.ts`: each guard (no API, sounds off, reduced
  motion, a throwing API) and the pattern lengths.
- component: `PacksView.buzz.svelte.test.ts` and
  `MatchStage.buzz.svelte.test.ts` (the existing test files are near the
  400-line lint limit):
  with a fake `navigator.vibrate`, the pattern for each moment, and none
  for an away goal or a replay.

## Out of scope

- A separate on/off switch for vibration.
- Buzzing on ordinary taps or in the training sessions.
- Keeping the screen awake (T-0320).
