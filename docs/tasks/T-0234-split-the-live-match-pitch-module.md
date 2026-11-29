---
id: T-0234
title: Split the live match pitch module
component: game
kind: refactor
agent: refactorer
paths:
  - packages/game/src/live/pitch.ts
  - packages/game/src/live/ball.ts
  - packages/game/src/live/kickoff.ts
max_changed_lines: 400
dependencies: []
status: ready
---

## Goal

`pitch.ts` is 398 lines, against the 400-line lint cap, so the next change
to it can't land. This task moves the ball's motion and the kick-off
placing into their own modules. Behaviour stays the same.

## Context

- `packages/game/src/live/pitch.ts`: `bounceAxis`, `rollBall`,
  `kickedBall` and `takerOf` (the ball), and `kickOffPlayers`,
  `atKickOff` and `toPlayers` (the kick-off).
- `refactoring` skill.

## Acceptance criteria

- `ball.ts` holds the ball's motion and who takes a loose ball.
- `kickoff.ts` holds the kick-off places and `atKickOff`, which it
  exports.
- `pitch.ts` keeps `createPitch`, `step`, the constants and the types, and
  every name it exported before is still exported from it.
- No test changes, and every test still passes.
- `pitch.ts` ends under 250 lines.

## Edge cases

- An import cycle between `pitch.ts` and the new modules: the types and
  constants stay where both can import them without one.

## Tests

- None change (kind refactor). The existing `pitch`, `kick`, `defend`,
  `match` and `brain` tests prove the behaviour is unchanged.

## Out of scope

- Any behaviour change, including moving teammates (T-0235).
