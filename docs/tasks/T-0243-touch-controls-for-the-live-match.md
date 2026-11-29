---
id: T-0243
title: Add the live match's touch stick and buttons
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/live/TouchControls.svelte
  - apps/web/src/lib/live/TouchControls.svelte.test.ts
max_changed_lines: 400
dependencies:
  - T-0239
status: ready
---

## Goal

ADR 0014 D3 and D8: on a phone, the child moves with a stick and uses
buttons. T-0239 turns the stick's direction and the buttons' actions into
the child's input. This task draws them.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3 and D8.
- `prototype/soccer-cards-prototype.html`: the `.livectl` stick and
  buttons.
- `apps/web/src/lib/live/controls.ts` (T-0239).
- The branch `wip/T-0243-full` holds a first version, built before the
  split. Read it with `git show wip/T-0243-full:<path>`.

## Acceptance criteria

- `TouchControls.svelte` shows a stick on the left and Pass, Shoot, Switch
  and Pause buttons on the right, in the prototype's layout.
- Dragging the stick gives a direction no longer than 1. Lifting the
  finger, or a cancelled touch, stops the move.
- Each button gives its action once per tap.
- Each button has a visible label and a 44 by 44 pixel target at least.
  The stick has a group label.
- It uses only the site's existing tokens.

## Edge cases

- A drag past the stick's edge is capped at length 1.
- A touch near the middle gives no movement.

## Tests

- component: `TouchControls.svelte.test.ts`: each button's action, the
  labels and target size, the stick's direction to the right and up, past
  the edge, near the middle, and stop on lift and cancel.

## Out of scope

- Keys, the speed setting, the game loop and the route.
