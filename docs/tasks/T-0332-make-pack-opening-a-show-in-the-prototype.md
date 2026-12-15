---
id: T-0332
title: Make pack opening a show in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
  - docs/design/brand-kit.md
dependencies:
  - T-0331
max_changed_lines: 300
status: ready
---

## Goal

Opening a pack is the moment kids wait for. The tech lead asked for more
animation and a more engaging feel (2026-12-15). This task gives the pack
a build-up, fans the cards out and gives each lucky tier its own burst.

## Context

- `prototype/soccer-cards-prototype.html`: the pack (`.pack`), the
  `shake`, `rip`, `drop` and `arrive` keyframes, the reveal and
  summary screens, and the tier styles (Rare, Legend, Icon).
- `docs/design/brand-kit.md`: "Motion".
- T-0331's press and stagger timings, so this task reuses them.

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

- Holding or tapping the pack builds up: it shakes harder, glows at the
  seam, then tears.
- The cards come out as a fanned stack. Each tap (or swipe) flips the top
  card and sends it to the side.
- A lucky card is announced before it flips: the stack glows in its tier
  colour. Rare gets a short ring of light, Legend a gold burst, Icon a
  prism burst with light rays. The odds text is unchanged.
- The summary screen deals the cards into the grid with a stagger.
- A "Skip" button shows every card at once, at any point.
- `brand-kit.md`'s Motion table is updated.
- The two open `should_fix` findings from T-0331's review (#570) are
  fixed in `brand-kit.md`:
  - The Motion intro and rows match what exists. Rows name the
    prototype's real functions (`placePill`, `setCoins` and the others),
    not `motion.ts` names that don't exist yet. The intro allows the CSS
    press on `.btn`, and so no longer says that CSS runs only loops.
  - Every row, including stagger, button press and tab, names its
    easing.

## Edge cases

- Reduced motion: no shake, burst or fan; each tap shows the next card.
- The jumbo pack (50 cards): the fan shows the top few, and Skip matters.
- Leaving the tab mid-open keeps the cards (they're already owned).

## Tests

The prototype has no test suite. The lead opens free and jumbo packs at
360px with and without reduced motion and checks each criterion by eye.

## Out of scope

- Changing the odds, prices or what a pack holds.
- Win celebrations (T-0333) and the mascot (T-0334).
- Anything under `apps/`.
