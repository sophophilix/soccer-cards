---
id: T-0214
title: Draw the live five-a-side match in the prototype for the kids to try
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0014 adds a live five-a-side match where the child moves a player,
passes and shoots. D10 says the pitch, the controls and the result screen
are drawn in the prototype and approved before they are built. This task
adds a rough, playable version to the prototype so the tech lead and the
kids can try it and give their verdict.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D1 to D3, D8 and D10.
- `prototype/soccer-cards-prototype.html` is the approved look. Reuse its
  tokens, fonts, pitch greens, buttons and match header (score board).
- The prototype is one HTML file with no build step and no package.

## Acceptance criteria

- The Match view shows two choices: "Card match" (today's view, unchanged)
  and "Live match".
- "Live match" shows a pitch seen from above, drawn on a `<canvas>`, with
  walls, two goals, a ball and five players a side. Each player shows a
  surname from the prototype's cards.
- The controlled player has a ring. Arrow keys or WASD move it, Space
  passes, Enter or X shoots, Shift or Q switches player, Escape or P pauses.
- On a narrow screen a joystick on the left and Pass, Shoot, Switch and
  Pause buttons on the right do the same, by touch.
- The computer side chases the ball, passes and shoots by simple rules.
- The score board shows the score and a 2-minute clock in two halves of
  1 minute. The clock stops while paused.
- A Slow and Normal speed switch, with Slow first.
- A text line under the pitch says the score and each event, such as
  "Kerr passes to Fowler", in an `aria-live="polite"` region.
- Full time shows the result with the existing result look (You win, Draw
  or You lose). No coins change in the prototype.
- With `prefers-reduced-motion: reduce`, nothing shakes or zooms.

## Edge cases

- Window resized during play: the pitch scales and stays inside the view.
- The page hidden during play: the game pauses.
- Two keys at once, such as up and right: the player moves diagonally at
  the same speed, not faster.

## Tests

- manual: play a match with the keyboard, and with touch in the browser's
  phone view. Report both in the hand-back.
- The prototype has no automated tests.

## Out of scope

- The product code (`packages/`, `apps/`), the penalty shoot-out for a
  draw, the card ratings' effect, sound (ADR 0015) and pay.
