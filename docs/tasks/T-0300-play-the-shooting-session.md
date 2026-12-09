---
id: T-0300
title: Play the shooting session on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/**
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
- A swipe away from the goal is a miss, not an error.
- A second finger is ignored.

## Tests

- unit: aim and power from a swipe; a shot past the keeper scores; one at
  the keeper is saved.
- component: the keyboard shoots one shot.

## Out of scope

- The other sessions. Shared code with the penalty shoot-out: only if it
  fits without changing `Penalties.svelte`.
