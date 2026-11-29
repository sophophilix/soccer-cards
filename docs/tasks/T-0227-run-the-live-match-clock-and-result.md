---
id: T-0227
title: Run the live match clock and result
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/match.ts
  - packages/game/src/live/match.test.ts
  - packages/game/src/live/match.property.test.ts
  - packages/game/src/index.ts
dependencies:
  - T-0224
max_changed_lines: 400
status: ready
---

## Goal

ADR 0014 D1, D6 and D7: a live match has two halves of 1 minute, stops
while paused, goes to the existing penalty shoot-out when level, and pays
like a current match win.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D1, D6, D7 and D8.
- `packages/game/src/live/pitch.ts`: `PitchState`, `step`, `STEP_SECONDS`.
- `packages/game/src/penalties.ts`: the shoot-out.
- `packages/game/src/divisions.ts` and `economy.ts`: the win pay by
  division.

## Acceptance criteria

- `createLiveMatch` wraps a pitch with a clock at 0, the first half, and
  the home side to kick off.
- `tickMatch(match, inputs, random)` steps the pitch once and adds
  `STEP_SECONDS` of play, unless the match is paused or over.
- At 60 s of play the second half starts, with both sides at kick-off
  places and the away side to kick off. At 120 s the match ends.
- `pause` and `resume` stop and restart the clock. A paused tick changes
  nothing.
- At full time a side ahead wins. A level match is marked for the
  existing penalty shoot-out.
- `liveMatchPay(division, won)` gives the existing win pay for that
  division, 4, 5, 6, 8 or 10, and 0 for a loss. `ECONOMY_VERSION` doesn't
  change.

## Edge cases

- A goal on the last step of a half still counts.
- A tick after full time changes nothing.
- An unknown division is refused with a reason.

## Tests

- unit: `match.test.ts`: half time resets kick-off to the away side, full
  time at 120 s, pause stops the clock, a level match goes to penalties,
  pay for each division and for a loss.
- property: `match.property.test.ts`: for any count of ticks and pauses,
  the clock never passes 120 s or goes back, and the same seed and inputs
  give equal states.

## Out of scope

- The computer team, drawing, controls, the shoot-out screen and saving
  coins.
