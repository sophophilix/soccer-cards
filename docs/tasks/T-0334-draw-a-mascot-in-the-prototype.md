---
id: T-0334
title: Draw a mascot of our own in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
  - docs/design/brand-kit.md
dependencies:
  - T-0333
max_changed_lines: 350
status: ready
---

## Goal

The tech lead wants a friendly character, like Duolingo's owl, that cheers,
reacts and guides (2026-12-15). This task draws candidates and their
reactions in the prototype. The tech lead picks one before it goes further.

## Context

- `docs/design/brand-kit.md`: the idea, the colours, the press shadow and
  the app icon (a ball in motion).
- `prototype/soccer-cards-prototype.html`: the empty states, the pack
  screen, the result screens from T-0333 and the Guide.
- AGENTS.md rule 8: our own drawing. Not a real player, not a club mascot,
  not anything from another game or brand.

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

- A "Mascot" panel at the page foot (like the "App icon" panel) shows
  three different candidates, drawn as inline SVG: for example a living
  football with a face, a whistle-wearing referee bird, and a boot
  character. Each fits the ball-in-motion icon and the brand colours.
- Each candidate has five poses: idle (a slow breathing loop), cheer (on a
  win), wow (on a lucky card), think (empty states and the Guide) and
  wave (first visit).
- The first candidate is placed in the real screens: on an empty
  collection, beside a lucky card reveal, on the win screen and in the
  Guide. A switch in the panel swaps which candidate the screens use.
- The mascot never guilts or pressures: no sad face for not playing, no
  "come back" message, nothing shown for leaving or losing. It only reacts
  to what the child just did, and says short, kind lines.
- `brand-kit.md` has a short "Mascot" section saying the rules above.

## Edge cases

- Reduced motion: poses still change, but nothing loops or moves.
- At 320px wide the mascot never covers a button or a card's text.
- Screen readers: the mascot is decorative (`aria-hidden`), and its
  lines are in the page text, not only in a speech bubble image.

## Tests

The prototype has no test suite. The lead checks each candidate and pose
at 360px in both themes and sends the panel to the tech lead to pick one.

## Out of scope

- The mascot's name: the tech lead and the kids choose it later.
- Voice or sound for the mascot.
- Anything under `apps/`.
