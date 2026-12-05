---
id: T-0288
title: Draw the dribbling session in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
dependencies:
  - T-0287
max_changed_lines: 400
status: ready
---

## Goal

This task adds the dribbling session to the prototype's training ground:
the child holds a finger to run with the ball and slides it to steer round
cones (ADR 0010 Amendment 1, D8).

## Context

- `docs/decisions/0010-shop-training-and-card-levels.md`, Amendment 1.
- T-0286 and T-0287 built the training ground and three sessions. Reuse
  their round, result and bar code.
- The prototype is one HTML file with no build step and no package.

## Acceptance criteria

- Dribbling: a player with the ball runs up a pitch past a line of cones.
  While the child holds a finger down, the player runs; sliding the finger
  steers towards it. Lifting the finger stops the player.
- Keyboard: holding an arrow key runs that way. Two keys run diagonally
  at the same speed, not faster.
- Each cone passed without touching it scores 1 point. Touching a cone
  ends the round. A round also ends at the last cone.
- Dribbling trains Dribbling and Pace on an outfield card, and Handling on
  a goalkeeper card. It fills the bar, pays coins and adds bonus as the
  other sessions do, with the same result screen and no "you lose".
- With `prefers-reduced-motion: reduce`, the player runs more slowly and
  the pitch doesn't scroll quickly.

## Edge cases

- A second finger during a hold: ignored.
- The finger leaves the pitch: the player stops, as if lifted.
- The page hidden mid-round: the round pauses.

## Tests

- manual: play by touch in the browser's phone view and by keyboard.
  Report both in the hand-back.
- The prototype has no automated tests.

## Out of scope

- The product code, sound and the economy module.
