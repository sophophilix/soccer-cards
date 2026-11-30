---
id: T-0263
title: Stop playing the goal cheer
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/lib/sound/**
  - apps/web/src/routes/match/MatchStage.svelte
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/Penalties.svelte
  - apps/web/src/routes/match/Penalties.svelte.test.ts
  - apps/web/src/routes/games/pairs/PairsPlay.svelte
  - apps/web/src/routes/games/pairs/PairsPlay.svelte.test.ts
  - apps/web/src/routes/guide/sound-credits.ts
  - apps/web/src/routes/guide/*.test.ts
dependencies: []
max_changed_lines: 200
status: ready
---

## Goal

The tech lead dropped the goal cheer as "a bit cheap" (ADR 0015 Amendment
2, D3). Remove the `goal` sound so nothing plays a cheer, from a file or a
browser tone. The commentators' goal call replaces it in a later task.

## Context

- ADR 0015, Amendment 2, D3.
- `apps/web/src/lib/sound/tones.ts`: `SoundName` includes `'goal'`.
- `apps/web/src/lib/sound/sound-files.ts`: `EFFECT_ROLES.goal` maps to the
  `goal-roar` file.
- `apps/web/src/lib/sound/fades.ts`: `DUCKING_SOUNDS` is
  `['whistle', 'goal']`.
- Callers: `MatchStage.svelte` (a goal moment), `Penalties.svelte` (a
  scored kick) and `PairsPlay.svelte` (the board is complete).
- `apps/web/src/routes/guide/sound-credits.ts` names `goal-roar` as "Goal
  cheer".

## Acceptance criteria

- `'goal'` is no longer a `SoundName`; no code plays it, and no file or
  tone exists for it.
- A goal in the card match and a scored penalty play no cheer. The crowd
  loop and the whistle are unchanged.
- Completing the Pairs board plays the `right` chime, the same as a found
  pair, as ADR 0015 D3 sets for games.
- The music still dips for the whistle.
- The sound module never fetches `goal-roar`, even while `sounds.json`
  still lists it; the guide credits no longer name it.
- Tests that played `'goal'` now use `'whistle'` or are removed where they
  only covered the cheer.

## Edge cases

- `sounds.json` still lists `goal-roar` until T-0264 removes it: the
  site must ignore it, not fail.
- Sound muted, and a browser without Web Audio: unchanged behaviour.

## Tests

- unit: `apps/web/src/lib/sound/sound-files.test.ts`: a list that still
  holds `goal-roar` loads the other files and never fetches it.
- unit: `apps/web/src/lib/sound/music-fades.test.ts`: the whistle dip
  tests still pass without the `goal` cases.
- component: `apps/web/src/routes/match/Penalties.svelte.test.ts`: a
  scored kick plays the kick and no cheer.
- component: `apps/web/src/routes/games/pairs/PairsPlay.svelte.test.ts`:
  completing the board plays `right`.

## Out of scope

- Removing `goal-roar` from the pipeline and published data (T-0264).
- Commentary of any kind.
