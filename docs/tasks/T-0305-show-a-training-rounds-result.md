---
id: T-0305
title: Show a training round's result and save it
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/**
dependencies:
  - T-0298
max_changed_lines: 400
status: ready
---

## Goal

When a session reports its points, the card trains and the child sees how
it went (ADR 0010 Amendment 1, D3 and D8). This task adds the result
screen and the save to the training ground from T-0298.

## Context

- The prototype's `trFinish` draws the result. Copy its words.
- `trainCard` (T-0295) does the rules. The player store saves the state.
- Put the result in its own component, `TrainingResult.svelte`, so the
  view stays small.

## Acceptance criteria

- When a session reports its points, `trainCard` is called once, the
  state is saved, and the result shows the points, the bar, the new bonus
  if the card went up a level, and the coins earned. It never says "you
  lose".
- "Another go" plays the same session again. "Back to <name>" returns to
  the card's screen.
- Focus moves to the result's heading. The result is announced in a live
  region, with "1 point", not "1 points".

## Edge cases

- A session reports a number outside 0 to 10: nothing is saved, and the
  screen returns to the card.
- Leaving mid-round: nothing is saved and nothing is lost.

## Tests

- component: a fake session reports 7 points; the result shows the bar
  and the coins, and the saved state holds them.
- component: a level-up result names the new bonus.
- component: "1 point", and "Back to <name>" returns to the card.
- component: 11 points saves nothing.

## Out of scope

- The sessions and the Games menu entry (T-0299 to T-0302).
