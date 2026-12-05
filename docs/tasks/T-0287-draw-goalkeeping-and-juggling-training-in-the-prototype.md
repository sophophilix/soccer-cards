---
id: T-0287
title: Draw the goalkeeping and juggling sessions in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
dependencies:
  - T-0286
max_changed_lines: 400
status: ready
---

## Goal

This task adds two training sessions to the prototype's training ground
from T-0286: goalkeeping, where the child swipes to dive, and juggling,
where the child taps as the ball falls (ADR 0010 Amendment 1, D8).

## Context

- `docs/decisions/0010-shop-training-and-card-levels.md`, Amendment 1.
- T-0286 built the training ground, the bar, the bonus display and the
  shooting session. Reuse its round, result and bar code.
- The prototype is one HTML file with no build step and no package.

## Acceptance criteria

- Goalkeeping: shots come at the goal one at a time from different
  angles. The child swipes left, right, up or down to dive. A save scores
  1 point. Eight shots make a round. Keyboard: arrow keys dive.
- Goalkeeping trains Defending on an outfield card, and Diving and
  Reflexes on a goalkeeper card.
- Juggling: the ball falls. A tap (or Space) at the right moment keeps it
  up and scores 1 point. Too early or too late and it drops, which ends
  the round. Juggling trains Passing, or Positioning on a goalkeeper.
- Both sessions fill the bar, pay coins and add bonus exactly as
  shooting does in T-0286, with the same result screen and no "you lose".
- With `prefers-reduced-motion: reduce`, the ball moves more slowly and
  nothing flashes.

## Edge cases

- A swipe that starts before a shot is struck: the keeper dives early and
  the shot may go the other way. No error.
- Two taps in one fall in juggling: the second does nothing.
- The page hidden mid-round: the round pauses.

## Tests

- manual: play each session by touch in the browser's phone view and by
  keyboard. Report both in the hand-back.
- The prototype has no automated tests.

## Out of scope

- Dribbling (T-0288). The product code, sound and the economy module.
