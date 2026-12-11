---
id: T-0313
title: Test the goalkeeping screen's input guards and share its constants
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/goalkeeping.ts
  - apps/web/src/routes/games/training/goalkeeping.test.ts
  - apps/web/src/routes/games/training/GoalkeepingSession.svelte
  - apps/web/src/routes/games/training/GoalkeepingSession.svelte.test.ts
dependencies:
  - T-0310
  - T-0312
max_changed_lines: 150
status: ready
---

## Goal

The T-0310 review left four small points after its two rounds. This task
closes them, as T-0312 did for shooting.

## Context

- T-0310 review round 2 F1: a second finger and a held arrow key are
  guarded (`isPrimary`, `event.repeat`), but no test fails if the guards
  go. Without the repeat guard, a held arrow key dives at the next shot.
- F2: `GoalkeepingSession.svelte` copies `REST`, `ZONES` and
  `TOTAL_SHOTS`, which `goalkeeping.ts` keeps private.
- F3: `(event.currentTarget as Element)` is a cast. `ShootingSession`
  uses `bind:this`.
- T-0312 exported `prefersStill` from `lib/ui/motion.ts`.
  `GoalkeepingSession` still calls `matchMedia` itself.

## Acceptance criteria

- A component test shows a second pointer neither dives nor takes over
  the swipe, and fails if the `isPrimary` guard is removed.
- A component test shows a held arrow key (a repeated keydown) dives
  once, not again at the next shot, and fails if the repeat guard is
  removed.
- `goalkeeping.ts` exports the constants the screen needs, and the screen
  imports them.
- The screen uses `bind:this`, not a cast, and `prefersStill`.

## Tests

- component: the two input-guard tests above.

## Out of scope

- A shared helper for the sessions' frame loop (a refactor task, if
  wanted).
