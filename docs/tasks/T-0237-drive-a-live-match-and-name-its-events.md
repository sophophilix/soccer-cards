---
id: T-0237
title: Drive a live match frame and name its events
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/play.ts
  - packages/game/src/live/play.test.ts
  - packages/game/src/live/play.property.test.ts
  - packages/game/src/live/events.ts
  - packages/game/src/live/events.test.ts
  - packages/game/src/index.ts
max_changed_lines: 400
dependencies:
  - T-0235
status: ready
---

## Goal

ADR 0014 D3, D5 and D8: the screen needs one call per step that plays the
child's input, the computer side and automatic player switching, and says
what happened, so the commentary and the sounds can follow. The rules are
built (T-0215 to T-0235). This joins them.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3, D5, D6 and D8.
- `packages/game/src/live/match.ts`: `tickMatch`, `pause`, `resume`.
- `packages/game/src/live/computer.ts`: `playComputer`,
  `NEW_COMPUTER_DRIVER`.
- `packages/game/src/live/brain.ts`: `switchPlayer`.

## Acceptance criteria

- `playStep(game, childInput, random)` advances a live game by one step.
  The child plays home and the computer plays away, through its driver at
  the game's division.
- When the away side takes the ball, the child's control moves to their
  player nearest the ball (D3). A Switch input moves it to the next nearest
  player.
- The driver starts fresh at each kick-off, including after half time.
- Each step returns a list of events, each with the player's surname where
  there is one:
  - kick-off
  - pass, from and to
  - shot
  - tackle won
  - save
  - goal, with the scorer
  - half time and full time
- A paused game returns the same game and no events.
- The same seed and inputs give the same games and events.

## Edge cases

- A goal on the last step of a half gives the goal event before half time.
- A pass that no teammate receives names only the passer.
- An away-side event names the computer's player.

## Tests

- unit: `play.test.ts`: the computer side plays, the switch on losing the
  ball, the Switch input, the fresh driver after half time, pause.
- unit: `events.test.ts`: each event above, from a set-up step.
- property: `play.property.test.ts`: over any inputs, events come in step
  order, there is one full time at most, and the same seed gives the same
  events.

## Out of scope

- Drawing, controls, the screen, sound and pay.
