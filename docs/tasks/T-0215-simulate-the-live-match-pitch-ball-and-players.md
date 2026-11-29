---
id: T-0215
title: Simulate the live match's pitch, ball and goals
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/pitch.ts
  - packages/game/src/live/pitch.test.ts
  - packages/game/src/live/pitch.property.test.ts
  - packages/game/src/index.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0014 D9 runs the live match as a pure, fixed-step simulation in
`packages/game`, so a test can replay a match exactly. This first task
moves the ball on a walled pitch, places the players and counts goals.
Player movement and taking the ball come in T-0224. Passing, shooting, the
computer team and the clock come in later tasks.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D1, D2, D4 and D9.
- `packages/game/src/cards.ts`: `Card` with `overall` from 1 to 99.
- `packages/game/src/random.ts`: `createRandom(seed)`.
- The rules know nothing of the screen. Units are pitch units, not pixels.

## Acceptance criteria

- A pitch with named constant width, length, goal width and wall bounce.
  The ball bounces off the walls and never leaves the pitch, except into a
  goal.
- `createPitch(home, away)` takes two sides of five players (one goalkeeper
  and four outfield) and places them for a kick-off.
- `step(state, inputs)` advances one fixed step (a named constant, such as
  1/60 s) and returns a new state. It never changes its input.
- The ball slows by a named friction each step and stops.
- A ball wholly over the goal line between the posts is a goal for the
  other side. The state records it, and both sides go back to kick-off
  positions with the side that let it in to kick off (D1).
- The same start and the same inputs give the same states, step by step.
  The `inputs` argument exists, and T-0224 gives it meaning.

## Edge cases

- A ball moving fast enough to pass a wall in one step still bounces and
  doesn't pass through it.
- A side without five players or without a goalkeeper is refused with a
  reason, not thrown.

## Tests

- unit: `pitch.test.ts`: kick-off places, wall bounce, friction stops the
  ball, a goal resets to kick-off, a ball past the post is no goal, the
  refused side.
- property: `pitch.property.test.ts`: for random starting ball speeds, the
  ball stays on the pitch, and two runs from the same start give equal
  states.

## Out of scope

- Player movement, top speed and taking a loose ball (T-0224).
- Passing, shooting, tackling, saves, the computer team, the clock, the
  penalty shoot-out, drawing and controls.
