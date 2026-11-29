---
id: T-0237
title: Name the events of a live match step
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/events.ts
  - packages/game/src/live/events.test.ts
  - packages/game/src/index.ts
max_changed_lines: 400
dependencies:
  - T-0235
status: ready
---

## Goal

ADR 0014 D8: the commentary and the sounds need to know what happened in
each step of a live match. This task compares one match state with the
next and names the events. T-0242 drives the match and uses it. The split
keeps each change under 400 lines.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3 and D8.
- `packages/game/src/live/match.ts`: `LiveMatch`, `tickMatch`.
- `packages/game/src/live/pitch.ts`: `PitchState`, `BallState`.

## Acceptance criteria

- `describeStep(before, after, names, memory)` returns the events between
  two match states, each with the player's surname from a book keyed by
  card id, or null when the book has none:
  - kick-off
  - pass, from and to, when a teammate takes the ball
  - shot
  - tackle won
  - save
  - goal, with the scorer
  - half time and full time
- `index.ts` exports `describeStep`, its memory start value and its
  types.

## Edge cases

- A goal on the last step of a half gives the goal event before half time.
- A pass that no teammate receives names only the passer.
- An away-side event names the computer's player.

## Tests

- unit: `events.test.ts`: one test per event above, from a set-up step,
  and each edge case.

## Out of scope

- Driving the match, the computer side and player switching (T-0242).
- Drawing, controls, the screen, sound and pay.
