---
id: T-0333
title: Celebrate wins and coins in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
  - docs/design/brand-kit.md
dependencies:
  - T-0332
max_changed_lines: 300
status: ready
---

## Goal

When a child wins a match or a game, the screen should celebrate the way
Duolingo does at the end of a lesson. The tech lead picked winning as one
of the moments that matter most (2026-12-15).

## Context

- `prototype/soccer-cards-prototype.html`: the match result
  (`endBattle`), the four games' end screens, training's end screen, the
  coin counter and the toast.
- `docs/design/brand-kit.md`: "Motion" and the colour tokens.
- T-0331's coin roll.

## Motion rules (every task in this pass)

- The brand kit's motion rules hold: animate only `transform` and
  `opacity`; nothing flashes more than three times a second; every reveal
  has a skip; with `prefers-reduced-motion` every animation finishes at
  once and loops stop.
- No new third-party request. The prototype keeps its one existing font
  link and adds no script or stylesheet from another host.
- Honest mechanics (child-safety skill): celebration follows something the
  child did. No streaks, no "come back" nudges, no animation that pushes a
  purchase or plays against a clock.
- Short: a tap answers within 100ms, a celebration ends within 2s, and
  nothing blocks the next tap.

## Acceptance criteria

- A win shows a result card that pops in, a burst of confetti in the
  brand colours (drawn with DOM or canvas in the page, no library), and
  the coins won fly one by one into the coin counter, which rolls up.
- A draw or a loss gets a calm, kind end screen with no confetti and no
  sad animation. It never says "you lose", following ADR 0010 D8.
- A new personal best in a game gets a small extra badge pop.
- Confetti stops within 2s and never covers the "Play again" button.

## Edge cases

- Reduced motion: no confetti or flying coins; the counter shows the new
  total and the result card appears at once.
- Two wins in a row: the second celebration doesn't stack on the first.
- A win worth 0 coins (if any) shows no flying coins.

## Tests

The prototype has no test suite. The lead plays a match and each game to
a win and to a non-win at 360px, with and without reduced motion.

## Out of scope

- How many coins a win pays (the economy).
- The mascot (T-0334).
- Anything under `apps/`.
