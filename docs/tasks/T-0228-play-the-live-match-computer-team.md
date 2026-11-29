---
id: T-0228
title: Play the live match computer team and teammates
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/brain.ts
  - packages/game/src/live/brain.test.ts
  - packages/game/src/live/brain.property.test.ts
  - packages/game/src/index.ts
dependencies:
  - T-0226
max_changed_lines: 400
status: ready
---

## Goal

ADR 0014 D3 and D5: the computer side plays by simple rules, and the
child's other four players move by the same rules. A higher division
plays faster and makes fewer mistakes.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3 and D5.
- `packages/game/src/live/pitch.ts`, `kick.ts` and `defend.ts`.
- `packages/game/src/divisions.ts`: the division ids.

## Acceptance criteria

- `chooseInput(state, side, division, random)` returns the `SideInput`
  for a side the computer plays. It reads only `PitchState`, so it sees
  nothing the child can't.
- The rules, in order: chase a loose ball, pass forward when a marker is
  within a named distance, shoot when within a named distance of the
  goal, otherwise run with the ball towards goal. Without the ball, the
  player nearest the carrier presses and the rest keep shape.
- `teammateMoves(state, side, controlled)` moves the side's other players
  by the same keep-shape and chase rules.
- A division sets a reaction delay and a mistake chance from a named
  table. A higher division reacts sooner and errs less.
- `switchPlayer(state, side)` picks the side's outfield player nearest
  the ball, for D3's switch and for when the other side has the ball.
- The same seed and state give the same choice.

## Edge cases

- A computer carrier with no teammate in front shoots or runs on, never
  stands still.
- Players keeping shape never leave the pitch.

## Tests

- unit: `brain.test.ts`: chase a loose ball, pass when marked, shoot when
  near, the switch picks the nearest, a higher division errs less over a
  fixed seed.
- property: `brain.property.test.ts`: for any state, the chosen input is a
  direction no longer than 1 and an action the carrier can take, and the
  same seed gives the same choice.

## Out of scope

- Drawing, controls and the screen.
