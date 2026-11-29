---
id: T-0229
title: Test the kick spread and the pass target
component: game
kind: chore
agent: web-implementer
paths:
  - packages/game/src/live/kick.test.ts
  - packages/game/src/live/kick.property.test.ts
dependencies:
  - T-0225
max_changed_lines: 150
status: ready
---

## Goal

T-0225's review (should_fix F1, pull request #384) found no test proves
that a kick's spread narrows as `control` or `attack` rises. T-0225 also
dropped a test that a pass goes to the nearer of two teammates in front.
This task adds both tests. The code doesn't change.

## Context

- `packages/game/src/live/kick.ts`: the spread constants and the pass
  target.
- `packages/game/src/random.ts`: `createRandom(seed)`.

## Acceptance criteria

- Over a fixed set of seeds, the largest angle a pass strays from its true
  line at `control` 1 is wider than at `control` 99. The same holds for a
  shot and `attack`.
- For any seed, a pass or shot strays no further than the widest spread
  its rating allows.
- With two teammates in front, a pass goes to the one nearer the way the
  carrier faces.

## Edge cases

- A spread of zero (no `Random` passed) gives a stray of zero.

## Tests

- unit: `kick.test.ts`: nearer of two teammates, spread at 1 wider than at
  99 for a pass and a shot.
- property: `kick.property.test.ts`: the stray stays inside the widest
  spread for any rating and seed.

## Out of scope

- Any change to `kick.ts` or `pitch.ts`. A test that finds a bug goes back
  to the lead as a new fix task.
