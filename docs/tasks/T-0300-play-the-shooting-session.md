---
id: T-0300
title: Write the shooting session's rules
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/shooting.ts
  - apps/web/src/routes/games/training/shooting.test.ts
dependencies:
  - T-0299
max_changed_lines: 400
status: ready
---

## Goal

The shooting session: the child swipes from the ball towards the goal. The
swipe's direction aims and its speed is the power (ADR 0010 Amendment 1,
D8).

## Context

- The prototype's `trShootStart` and its pointer, key and tick functions
  are the rules: the goal, the moving keeper, five shots a round, and the
  points per goal.
- Keep the aim, power and goal rules in a plain TypeScript module with no
  DOM. The component draws and listens.
- Use the same session interface and pause rule as juggling (T-0299).

This task is the rules only, in `shooting.ts` with unit tests and no DOM.
The screen that draws them is T-0309.

## Acceptance criteria

- Swipe from the ball: the direction aims and a longer, quicker swipe
  shoots harder. Keyboard: left and right aim, hold Space for power, let go
  to shoot.
- A goal scores as the prototype does. Five shots end the round, which
  reports its points.
- With reduced motion the keeper and the ball move more slowly.
- A hidden page pauses the round.

## Edge cases

- A swipe that starts away from the ball doesn't shoot.
- A swipe away from the goal is a soft shot straight ahead, as in the
  prototype's `trShootStart`. (The first brief said a miss; the prototype
  wins.)
- A second finger is ignored.

## Tests

- unit: aim and power from a swipe; a shot past the keeper scores; one at
  the keeper is saved.

Amended 2026-12-10: split into rules (this task) and screen (T-0309), to
keep each under 400 lines (T-0299 and T-0300 each came to about 600).

## Out of scope

- The component, its tests and its entry in `training-sessions.ts`
  (T-0309).

- The other sessions. Shared code with the penalty shoot-out: only if it
  fits without changing `Penalties.svelte`.
