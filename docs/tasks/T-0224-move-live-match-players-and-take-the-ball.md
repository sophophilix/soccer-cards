---
id: T-0224
title: Move the live match's players and let them take the ball
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/pitch.ts
  - packages/game/src/live/pitch.test.ts
  - packages/game/src/live/pitch.property.test.ts
  - packages/game/src/index.ts
dependencies:
  - T-0215
max_changed_lines: 400
status: ready
---

## Goal

T-0215 builds the pitch, the ball and goals. This task lets each side move
the player it controls, at a speed set by the card, and lets a player take
a loose ball and run with it (ADR 0014 D2, D4 and D9).

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D2, D4 and D9.
- `packages/game/src/live/pitch.ts`: `createPitch` and `step` from T-0215.
- `packages/game/src/cards.ts`: `Card` with `overall` from 1 to 99.

## Acceptance criteria

- An input per side says which player it controls and a move direction.
  Only that player moves. A diagonal move is no faster than a straight one.
- A player's top speed is a base speed times a factor from 0.9 at
  `overall` 1 to 1.1 at `overall` 99, in a straight line (D4).
- A player stays on the pitch.
- A player who touches a loose ball takes it, and the ball stays at their
  feet while they run.
- The same start and the same inputs give the same states, step by step.

## Edge cases

- Two players reach a loose ball on the same step: a fixed rule picks one,
  the same every time.
- An input that names a player the side doesn't have is ignored.
- A slow ball that stops part-way over the goal line is not a goal and
  stays in play. A player can reach it there and take it (review finding
  F1 on T-0215, pull request #380).

## Tests

- unit: `pitch.test.ts`: only the controlled player moves, the diagonal
  speed, the speed at `overall` 1 and 99, taking a loose ball and keeping
  it while running, the same-step tie, taking a ball stopped part-way over
  the goal line.
- property: `pitch.property.test.ts`: for random inputs, the ball and
  players stay on the pitch, speed never exceeds the top speed, and two
  runs with the same inputs give equal states.

## Out of scope

- Passing, shooting, tackling, saves, the computer team, the clock, the
  penalty shoot-out, drawing and controls.
