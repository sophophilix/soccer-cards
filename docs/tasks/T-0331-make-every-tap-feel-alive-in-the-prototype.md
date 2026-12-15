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
max_changed_lines: 400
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

The first build (#570) met the first version of these criteria, but the
tech lead watched it and saw no difference from the live app. They chose
"go bold" (2026-12-15). The numbers below are minimums: the motion must be
plain to see on a phone at normal speed.

- Buttons are chunky and 3D, like Duolingo's: a solid bottom edge 5px to
  6px deep in a darker shade of the button colour. On press, the button
  moves down by the full edge depth and the edge disappears. On release,
  it springs back up with a visible overshoot (about 0.35s, a spring or
  `back.out` with an overshoot of at least 1.7). Primary, secondary and
  small buttons, and the game tiles, all get this.
- Tabs: the selected pill slides to the tapped tab with a springy
  overshoot, and squashes slightly as it lands. The pill keeps its round
  ends while it moves (animate a box that is the target's width, not a
  `scaleX` stretch).
- Views: the new view slides the full width of the screen (100%) in from
  the side of the tapped tab over about 0.35s, with a slight settle, while
  the old view slides out the other way. Nothing scrolls sideways
  (overflow is clipped).
- Coins: the counter rolls each digit, and the pill pops to about 1.25x
  and back with a short ring of small coin sparks around it.
- Cards, tiles and list items pop in from about 0.8x scale and 20px lower
  with an overshoot, 0.06s apart (first 12 only), so the stagger is plain
  to see.
- On a device that supports it, a short `navigator.vibrate` pulse
  answers the main actions (open pack, kick off, a win). A "Buzz" switch
  in the Guide's settings, on by default, turns it off.
- `brand-kit.md`'s Motion table gains a row for each new moment, with its
  timing and easing, and a short "Buttons" note on the 3D edge.

## Edge cases

- Reduced motion: no slide, no squash, no roll; the state changes at once.
- Fast repeated taps don't queue up animations.
- A browser without `navigator.vibrate` (iPhone Safari) shows no switch.

## Tests

The prototype has no test suite. The lead records a side-by-side video
(main's prototype next to this branch, at normal speed and at half speed),
and opens it at 360px in Chromium,
taps through every tab and button, repeats with reduced motion, and checks
each criterion by eye before sending it to the tech lead.

## Out of scope

- Pack opening (T-0332), win celebrations (T-0333), the mascot (T-0334).
- New colours, type or tab names (the restyle step).
- Anything under `apps/`.
