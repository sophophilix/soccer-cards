---
id: T-0226
title: Tackle and save in the live match
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/defend.ts
  - packages/game/src/live/defend.test.ts
  - packages/game/src/live/defend.property.test.ts
  - packages/game/src/live/pitch.ts
  - packages/game/src/live/pitch.test.ts
  - packages/game/src/live/kick.test.ts
  - packages/game/src/index.ts
dependencies:
  - T-0225
max_changed_lines: 400
status: ready
---

## Goal

ADR 0014 D3 and D4: moving into the ball carrier tries a tackle, and the
goalkeeper reaches for shots. The card's `defence` shapes a tackle and the
goalkeeper's `overall` sets how far they reach.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3, D4 and D9.
- `packages/game/src/live/pitch.ts` and `kick.ts` (T-0225).
- `packages/game/src/random.ts`: `Random`, seeded.

## Acceptance criteria

- `PlayerState` keeps the card's `defence`, set by `createPitch`.
- An outfield player who touches the other side's carrier tries a tackle.
  The chance it wins the ball rises with the tackler's `defence` between
  named bounds, drawn from the seeded `Random`. A won tackle gives the
  tackler the ball. A lost one leaves the carrier with it.
- After a tackle try, the same tackler can't try again for a named number
  of steps.
- Each goalkeeper stays in a named box in front of their goal and moves
  towards the ball's line by themselves.
- A loose ball that comes within the goalkeeper's reach is saved: it
  bounces back out. Reach grows with the goalkeeper's `overall` between
  named bounds.
- The same seed and inputs give equal states.

## Edge cases

- Two players tackle the same carrier on the same step: one fixed rule
  picks who tries.
- A goalkeeper controlled by the child still stays in their box.
- A ball the goalkeeper's own side shot or passed is never saved.

## Tests

- unit: `defend.test.ts`: a tackle at `defence` 99 wins far more often
  than at 1 over a fixed seed, the cooldown, a save at full reach, a shot
  just past reach scores, the keeper stays in the box.
- property: `defend.property.test.ts`: for any `defence` and `overall`
  from 1 to 99, the tackle chance and the reach stay inside the bounds,
  and the same seed and inputs give equal states.

- `kick.test.ts`: T-0225's scoring shot is placed so the goalkeeper can't
  reach it, since keepers now save.

## Out of scope

- The clock, the computer team, fouls (D1 has none), drawing and controls.
