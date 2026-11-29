---
id: T-0235
title: Move every live match player, with the computer's reaction delay
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/live/pitch.ts
  - packages/game/src/live/pitch.test.ts
  - packages/game/src/live/pitch.property.test.ts
  - packages/game/src/live/brain.ts
  - packages/game/src/live/brain.test.ts
  - packages/game/src/live/computer.ts
  - packages/game/src/live/computer.test.ts
  - packages/game/src/live/defend.test.ts
  - packages/game/src/index.ts
max_changed_lines: 400
dependencies:
  - T-0228
  - T-0234
status: ready
---

## Goal

ADR 0014 D3 and D5: the other players on each side move by themselves,
and the computer side reacts more slowly in the lower divisions. T-0228
built the brain (`chooseInput`, `teammateMoves` and the division tables),
but `step` moves only the controlled player, and nothing holds the
computer's choice for its reaction time.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3, D5 and D9.
- `packages/game/src/live/pitch.ts` (split by T-0234): `step`,
  `SideInput`.
- `packages/game/src/live/brain.ts` (T-0228): `chooseInput`,
  `teammateMoves`, `REACTION_STEPS_BY_DIVISION`.

## Acceptance criteria

- `step` moves every outfield player that isn't controlled, using the
  side's `teammateMoves` directions, at the same top speed rule as the
  controlled player. The goalkeeper still moves by its own rule.
- A `computer.ts` driver keeps a side's last choice and asks `chooseInput`
  again only after `REACTION_STEPS_BY_DIVISION[division]` steps, so a
  lower division reacts later. It is a pure value in and out, so the same
  seed and steps give the same match.
- A computer-against-computer match from kick-off, over a fixed seed,
  moves the ball and ends with every player on the pitch.
- The same seed and inputs give equal states.

## Edge cases

- A teammate direction longer than 1: capped, never faster than top speed.
- The controlled player changes mid-match: the old one starts following
  `teammateMoves` on the next step.
- The reaction hold crosses half time: the driver starts fresh at the
  kick-off.

## Tests

- unit: `pitch.test.ts`: an uncontrolled player moves by its direction,
  the controlled one by the input only.
- unit: `computer.test.ts`: the choice is held for the division's steps,
  and champions-league reacts sooner than division-4.
- property: `pitch.property.test.ts`: with teammates moving, every player
  stays on the pitch and under top speed.
- `defend.test.ts`: the same-step tackle tie is set up so the second
  rival can't run nearer, since teammates now move.

## Out of scope

- Drawing, controls, sound and the screen.
- Retuning the division numbers.
