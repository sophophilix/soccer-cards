---
id: T-0310
title: Draw the goalkeeping session and add it to training
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/GoalkeepingSession.svelte
  - apps/web/src/routes/games/training/GoalkeepingSession.svelte.test.ts
  - apps/web/src/routes/games/training/training-sessions.ts
dependencies:
  - T-0301
max_changed_lines: 400
status: ready
---

## Goal

This task draws the goalkeeping session with the rules from T-0301 and adds it to
the training ground, so a child can play it from a card's training screen.

## Context

- T-0301 has the rules in `goalkeeping.ts`. The acceptance criteria and edge
  cases in its brief say how the session plays. This task draws it and
  listens for touch and keys.
- `JugglingSession.svelte` (T-0299) is the pattern: the session interface,
  reduced motion, the pause on a hidden page, and one report of points.

## Acceptance criteria

- The session plays by touch and by keyboard as T-0301's brief says, and
  reports its points once at the end of the round.
- With reduced motion it moves more slowly.
- A hidden page pauses the round. Leaving mid-round reports nothing.
- `training-sessions.ts` lists it, so it shows on a card's training screen.

## Edge cases

- Those in T-0301's brief that depend on input: a second finger, a key
  held down.

## Tests

- component: one round by keyboard reports its points once.
- component: a hidden page pauses the round.
- component: reduced motion reaches the rules.

## Out of scope

- The rules (T-0301).
