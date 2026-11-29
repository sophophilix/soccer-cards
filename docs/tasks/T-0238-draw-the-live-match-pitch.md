---
id: T-0238
title: Draw the live match pitch on a canvas
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/live/draw.ts
  - apps/web/src/lib/live/draw.test.ts
  - apps/web/src/lib/live/LivePitch.svelte
  - apps/web/src/lib/live/LivePitch.svelte.test.ts
max_changed_lines: 400
dependencies:
  - T-0237
status: ready
---

## Goal

ADR 0014 D1, D3, D4, D8 and D9 (build step 5): draw the live match on a
2D canvas, in the approved prototype's look.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`.
- `prototype/soccer-cards-prototype.html`: the `#livematch` section and
  its drawing code. It is the approved look.
- `packages/game/src/live/pitch.ts`: `PitchState`, `PITCH_LENGTH`,
  `PITCH_WIDTH`, `GOAL_WIDTH`.

## Acceptance criteria

- `draw.ts` turns a `PitchState` into canvas calls: the pitch, the walls,
  both goals, the ball, each player as a dot in their side's colour with
  the card's surname, and a ring on the child's player.
- It scales the 100 by 60 pitch to the canvas size, keeping its shape, so
  the pitch fits a phone screen.
- `LivePitch.svelte` holds a canvas with the prototype's label, and draws
  the state it is given on the next animation frame. When frames are late,
  it draws only the newest state.
- With reduced motion set, nothing shakes or zooms (D8).
- Colours come from the site's existing tokens, and both sides can be told
  apart without colour (for example, a filled and an outlined dot).

## Edge cases

- A surname longer than 10 letters is cut with an ellipsis.
- The canvas size changes (a phone turns): the next frame draws to the new
  size.
- No 2D context (an old browser): the component shows a short message and
  draws nothing.

## Tests

- unit: `draw.test.ts`, with a recording fake context: the scale for two
  sizes, the ring on the right player, the surname cut, the two sides'
  different marks.
- component: `LivePitch.svelte.test.ts`: the canvas label, a draw on a
  new state, the no-context message.

## Out of scope

- Controls, pause, speed, the commentary line, the route and sound.
