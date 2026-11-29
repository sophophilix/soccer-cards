---
id: T-0242
title: Drive a live match step for the child and the computer
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/play.ts
  - packages/game/src/live/play.test.ts
  - packages/game/src/live/play.property.test.ts
  - packages/game/src/index.ts
max_changed_lines: 400
dependencies:
  - T-0237
status: ready
---

## Goal

ADR 0014 D3, D5 and D8: the screen needs one call per step that plays the
child's input, the computer side and automatic player switching, and
returns the step's events (T-0237).

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3, D5, D6 and D8.
- `packages/game/src/live/match.ts`: `tickMatch`, `pause`, `resume`.
- `packages/game/src/live/computer.ts`: `playComputer`,
  `NEW_COMPUTER_DRIVER`.
- `packages/game/src/live/brain.ts`: `switchPlayer`.
- `packages/game/src/live/events.ts` (T-0237): `describeStep`.
- The branch `wip/T-0242-full` holds a first version of this work, built
  before the split. Read it with `git show wip/T-0242-full:<path>`.

## Acceptance criteria

- `startLiveGame(home, away, division, names)` builds a live game.
  `playStep(game, childInput, random)` advances it by one step. The child
  plays home and the computer plays away, through its driver at the
  game's division.
- When the away side takes the ball, the child's control moves to their
  player nearest the ball (D3). A Switch input moves it to the next
  nearest player.
- The driver starts fresh at each kick-off, including after half time.
- Each step returns the step's events from `describeStep`.
- A paused game returns the same game and no events.
- The same seed and inputs give the same games and events.

## Edge cases

- Switch from the farthest player goes round to the nearest.
- A kick-off after a goal also starts the driver fresh.

## Tests

- unit: `play.test.ts`: the computer side plays, the switch on losing the
  ball, the Switch input, the fresh driver after half time and after a
  goal, pause.
- property: `play.property.test.ts`: over any inputs, events come in step
  order, there is one full time at most, and the same seed gives the same
  events.

## Out of scope

- Drawing, controls, the screen, sound and pay.
