---
id: T-0302
title: Write the dribbling session's rules
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/dribbling.ts
  - apps/web/src/routes/games/training/dribbling.test.ts
dependencies:
  - T-0301
max_changed_lines: 400
status: ready
---

## Goal

The dribbling session: the child holds a finger to run with the ball and
slides it to steer round cones (ADR 0010 Amendment 1, D8).

## Context

- The prototype's `trDribbleStart`, `drHeading`, `drTick`, `drCheck` and
  `drRelease` are the rules: run speed, ten cones, a point per cone passed,
  and a touched cone ends the round.
- Keep movement and cone rules in a plain TypeScript module with no DOM.
  Cone places come from the game's injected random source, not
  `Math.random`.
- Use the same session interface and pause rule as the other sessions.

This task is the rules only, in `dribbling.ts` with unit tests and no DOM.
The screen that draws them is T-0311.

## Acceptance criteria

- Hold a finger to run towards it, slide to steer, lift to stop. Keyboard:
  hold an arrow key to run that way. Two keys run diagonally at the same
  speed, not faster.
- Each cone passed untouched scores 1. Touching one ends the round, and so
  does the last cone. The round reports its points.
- With reduced motion the player runs more slowly.
- A hidden page or a window that loses focus lets go of every held key and
  finger.

## Edge cases

- A second finger is ignored.
- A finger that leaves the pitch counts as lifted.

## Tests

- unit: diagonal speed equals straight speed; a cone touched ends the
  round; a cone passed scores.
- unit: the same random seed places the same cones.

Amended 2026-12-10: split into rules (this task) and screen (T-0311), to
keep each under 400 lines (T-0299 and T-0300 each came to about 600).

## Out of scope

- The component, its tests and its entry in `training-sessions.ts`
  (T-0311).

- Headers and basic skills (ADR 0010 D8, later).
