---
id: T-0294
title: Save each card's training in the player state
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/state.ts
  - packages/game/src/state.test.ts
  - packages/game/src/state.property.test.ts
  - packages/game/src/index.ts
  - packages/game/src/results.test.ts
  - packages/game/src/testing/state.ts
  - packages/game/src/economy.ts
  - packages/game/src/economy.test.ts
  - packages/game/src/live/match.test.ts
  - apps/web/src/lib/state/check-player-state.ts
  - apps/web/src/lib/state/check-player-state.test.ts
  - apps/web/src/lib/state/player-store.test.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

Training needs a place on the device to keep each card's bar, level and
rating bonus (ADR 0010 Amendment 1, D3; ADR 0001 D6). This task adds it to
the player state, raises the state version, and moves every saved state up
to it without losing anything.

## Context

- `PlayerState` and `STATE_VERSION` (2 today) are in
  `packages/game/src/state.ts`.
- Saved states are checked and migrated in
  `apps/web/src/lib/state/check-player-state.ts`. `MIGRATIONS` is empty
  today. Children have saved version 2 on the live site, so this is the
  first real migration.
- The prototype's shape is `S.train[id] = { pts, level, b }` and
  `S.trainPts`. The site uses rating names, not indices.

## Acceptance criteria

- `PlayerState` gains:
  - `training`: for each trained card id, `{ points, level, bonus }`.
    `points` is 0 to 9, `level` 0 or more, and `bonus` maps a rating name
    to 1 to 5. An untrained card has no entry.
  - `trainingPointsTowardsCoin`: 0 to 14, the points not yet paid as a
    coin.
- The limits the check needs live in `economy.ts` with the other numbers
  of the game's economy (ADR 0010 D1): `TRAINING_POINTS_PER_LEVEL = 10`,
  `TRAINING_POINTS_PER_COIN = 15` and `MAX_RATING_BONUS = 5`. The economy
  version goes up by one. The twelve rating names are exported from
  `state.ts`.
- `STATE_VERSION` is 3. `createPlayerState()` starts both empty.
- A version 2 save migrates to version 3 with an empty `training` and 0
  points. Every other field is kept exactly.
- The check refuses a version 3 save whose training entry is out of range,
  names an unknown rating, or is for a card id that isn't in the
  collection. A refused entry is dropped, not the whole save.

Amended 2026-12-10: `results.test.ts`, `player-store.test.ts` and the
test helper `testing/state.ts` assert or build version 2 and were missed.
The training constants belong in `economy.ts`, as T-0295 expects.
`live/match.test.ts` has a test, "leaves the economy version alone",
that guarded the live match task. Remove it: `economy.test.ts` pins the
version.

## Edge cases

- A save at version 1, or with no version: follows the existing rules.
- A version 4 save (from a newer tab): `newer-version`, as today.
- A bonus of 0 or a fraction: dropped. A bonus above 5: dropped.

## Tests

- unit: the v2 to v3 migration keeps coins, collection, favourites,
  division and results.
- unit: each refusal in the acceptance criteria.
- property: any valid version 3 state survives a save and a check
  unchanged.

## Out of scope

- The rules that change training (T-0295).
- Any screen.
