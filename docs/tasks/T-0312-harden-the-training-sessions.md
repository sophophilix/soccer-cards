---
id: T-0312
title: Harden the training sessions' frame step and input guards
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/lib/ui/motion.ts
  - apps/web/src/lib/ui/motion.test.ts
  - apps/web/src/routes/games/training/juggling.ts
  - apps/web/src/routes/games/training/juggling.test.ts
  - apps/web/src/routes/games/training/dribbling.ts
  - apps/web/src/routes/games/training/dribbling.test.ts
  - apps/web/src/routes/games/training/JugglingSession.svelte
  - apps/web/src/routes/games/training/ShootingSession.svelte
  - apps/web/src/routes/games/training/ShootingSession.svelte.test.ts
dependencies:
  - T-0309
max_changed_lines: 250
status: ready
---

## Goal

Three small gaps that reviews of the training sessions found. Each is
safe today, but none is tested, so a later change could break it without
anyone noticing.

## Context

- T-0302 review F1: `stepDribble` caps a long frame at 0.05 s but not a
  negative one, so a clock that moves backwards would run the player
  backwards. `stepJuggle` in `juggling.ts` has the same gap.
- T-0309 review F1: `ShootingSession.svelte` ignores a second finger and
  a held key, but no test fails if those guards go.
- T-0299 review F2: `lib/ui/motion.ts` keeps its reduced-motion check
  private, so `JugglingSession` and `ShootingSession` each call
  `matchMedia` themselves.

## Acceptance criteria

- `stepJuggle` and `stepDribble` treat a negative or non-finite step as
  0.
- A test in `ShootingSession.svelte.test.ts` shows that a second pointer
  pressed while the first is down neither shoots nor moves the swipe, and
  fails if the guard is removed.
- A test shows that a held Space (a repeated keydown) charges once.
- `motion.ts` exports the reduced-motion check, and both session
  components use it in place of their own `matchMedia` call.

## Edge cases

- `NaN` or `Infinity` as a step: treated as 0, the round doesn't move.

## Tests

- unit: a negative step and a `NaN` step leave a juggle and a dribble
  unchanged.
- component: the second-pointer and held-key tests above.
- unit: the exported motion check reads the media query.

## Out of scope

- The goalkeeping and dribbling screens (T-0310, T-0311). They use the
  exported motion check from the start if this lands first.
