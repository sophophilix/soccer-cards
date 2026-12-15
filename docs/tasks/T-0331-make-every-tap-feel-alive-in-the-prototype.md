---
id: T-0331
title: Make every tap feel alive in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
  - docs/design/brand-kit.md
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

The tech lead wants the game to feel modern and engaging, "like Duolingo
or something more stylish" (2026-12-15). They chose two steps: first a
motion pass on today's look, then a visual restyle drawn with the new tabs.
This is the first motion task: how every tap feels. The prototype is drawn
first and the tech lead approves it before the site is built.

## Context

- `prototype/soccer-cards-prototype.html`: buttons (`.btn` and its
  press shadow), the tab bar (`.tab`), the coin counter, chips.
- `docs/design/brand-kit.md`: "Motion" and "Rules the look must keep".
- `apps/web/src/lib/ui/motion.ts`: the site's motion functions, so the
  prototype's names and timings can be built the same way later.
- The tech lead's phone is a Pixel 10 in Android Chrome.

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

- Buttons squash on press (scale and the press shadow closing) and spring
  back with a small overshoot on release.
- The tab bar has one selected pill that slides to the tapped tab, and the
  views slide in from the side of the tab that was tapped.
- The coin counter rolls its number and bumps when coins change.
- Cards and list items enter with a short stagger, not all at once.
- On a device that supports it, a short `navigator.vibrate` pulse
  answers the main actions (open pack, kick off, a win). A "Buzz" switch
  in the Guide's settings, on by default, turns it off.
- `brand-kit.md`'s Motion table gains a row for each new moment, with its
  timing and easing.

## Edge cases

- Reduced motion: no slide, no squash, no roll; the state changes at once.
- Fast repeated taps don't queue up animations.
- A browser without `navigator.vibrate` (iPhone Safari) shows no switch.

## Tests

The prototype has no test suite. The lead opens it at 360px in Chromium,
taps through every tab and button, repeats with reduced motion, and checks
each criterion by eye before sending it to the tech lead.

## Out of scope

- Pack opening (T-0332), win celebrations (T-0333), the mascot (T-0334).
- New colours, type or tab names (the restyle step).
- Anything under `apps/`.
