---
id: T-0225
title: Pass and shoot in the live match
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/kick.ts
  - packages/game/src/live/kick.test.ts
  - packages/game/src/live/kick.property.test.ts
  - packages/game/src/live/pitch.ts
  - packages/game/src/live/pitch.test.ts
  - packages/game/src/index.ts
dependencies:
  - T-0224
max_changed_lines: 400
status: ready
---

## Goal

ADR 0014 D3 and D4 let the child pass to a teammate and shoot at goal. The
card's `control` shapes a pass and its `attack` shapes a shot, inside
narrow bounds.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3, D4 and D9.
- `packages/game/src/live/pitch.ts`: `step`, `SideInput`, `PlayerState`,
  the carried ball.
- `packages/game/src/random.ts`: `Random`, seeded.
- `packages/game/src/cards.ts`: `Card` with `control` and `attack`.

## Acceptance criteria

- `SideInput` gains an action: none, pass or shoot. Only the side's player
  who carries the ball can pass or shoot. Any other action is ignored.
- `PlayerState` keeps the card's `control` and `attack`, set by
  `createPitch`.
- A pass sends a loose ball towards the teammate nearest the way the
  carrier faces. With no teammate in front, it goes the way they face.
- A shot sends a loose ball towards the goal the side attacks, aimed by
  the way the carrier faces, faster than a pass.
- Pass accuracy and shot accuracy spread by a named range that narrows as
  `control` or `attack` rises from 1 to 99. Shot power rises with
  `attack`, between named bounds. The spread uses the seeded `Random`
  passed to `step`, so a replay gives the same states.
- A ball just passed or shot can't be taken back by the kicker for a named
  number of steps, so it leaves their feet.
- A shot can go into the goal and count by T-0215's goal rule.

## Edge cases

- A carrier who has never moved (facing zero) passes and shoots towards the
  goal they attack.
- A pass with every teammate behind the carrier still leaves the carrier.
- `control` or `attack` at 1 and at 99 stay inside the bounds.

## Tests

- unit: `kick.test.ts`: a pass reaches the teammate in front, a shot
  heads for the goal and scores, a non-carrier's action is ignored, the
  zero-facing case, the kicker can't retake the ball at once.
- property: `kick.property.test.ts`: for any `control` and `attack` from 1
  to 99 and any seed, the ball's speed stays inside the bounds, and the
  same seed and inputs give equal states.

## Out of scope

- Tackles, saves, the clock, the computer team, drawing and controls.
