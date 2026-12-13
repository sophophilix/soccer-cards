---
id: T-0301
title: Write the goalkeeping session's rules
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/goalkeeping.ts
  - apps/web/src/routes/games/training/goalkeeping.test.ts
dependencies:
  - T-0300
max_changed_lines: 400
status: ready
---

## Goal

The goalkeeping session: the child swipes left or right, up or down, to
dive at a shot (ADR 0010 Amendment 1, D8).

## Context

- The prototype's `trKeepStart` and its functions are the rules: where
  shots go, how long the child has, eight shots a round and the points per
  save.
- Keep the shot and save rules in a plain TypeScript module with no DOM.
- Use the same session interface and pause rule as the other sessions.

This task is the rules only, in `goalkeeping.ts` with unit tests and no DOM.
The screen that draws them is T-0310.

## Acceptance criteria

- Swipe left, right, up or down to dive that way. Keyboard: the arrow keys
  dive.
- A dive the right way in time saves, as in the prototype. Eight shots end
  the round, which reports its points.
- With reduced motion the shots come more slowly.
- A hidden page pauses the round.

## Edge cases

- A tap with no swipe doesn't dive.
- A diagonal swipe dives the way of its larger part.
- A dive before the shot is struck counts as the prototype does.

## Tests

- unit: each dive direction against each shot; a late dive.

Amended 2026-12-10: split into rules (this task) and screen (T-0310), to
keep each under 400 lines (T-0299 and T-0300 each came to about 600).

## Out of scope

- The component, its tests and its entry in `training-sessions.ts`
  (T-0310).

- The other sessions.
