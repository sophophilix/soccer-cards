---
id: T-0335
title: Give buttons a 3D edge that springs back on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/ui/controls.css
  - apps/web/src/app.css
  - apps/web/src/lib/ui/motion.ts
  - apps/web/src/lib/ui/motion.test.ts
  - apps/web/src/routes/+layout.svelte
  - apps/web/tests/tap-motion.spec.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

Every button feels chunky and answers the finger, as drawn in the
prototype (T-0331). The tech lead asked for a Duolingo-like feel.

## Context

- Prototype: `.btn` and its edge, `releaseButton` and `play`.
- Site: `.btn`, `.btn.primary`, `.btn.small`, `.gamebtn` and
  `.btn:active` in `apps/web/src/lib/ui/controls.css`.
- `apps/web/src/lib/ui/motion.ts` holds every player-started animation.

## Motion rules (every site motion task)

- Match the approved prototype (`prototype/soccer-cards-prototype.html`,
  T-0331 and T-0332, approved by the tech lead on 2026-12-16 after the
  side-by-side videos). Timings and easings come from the Motion table in
  `docs/design/brand-kit.md`.
- Animate only `transform` and `opacity`. Nothing flashes more than three
  times a second. With `prefers-reduced-motion` every animation finishes at
  once and loops stop (`prefersStill()` in `motion.ts`).
- No new package and no third-party request. GSAP is already a dependency.
- A tap answers within 100ms, a celebration ends within 2s, and nothing
  blocks the next tap. Fast repeated taps never queue animations.
- Honest mechanics (child-safety skill): no streaks, no nudges, no
  animation that pushes a purchase.

## Acceptance criteria

- Primary, secondary and small buttons and the game tiles have a solid
  bottom edge 5px to 6px deep, in a darker shade of the button colour.
- On press the button moves down by the full edge depth and the edge
  disappears.
- On release it springs back with a visible overshoot (about 0.35s,
  `back.out` of at least 1.7), from one listener in the layout, not one
  per button.
- Disabled buttons don't press.
- The brand kit's Motion table already lists this; nothing to add there.

## Edge cases

- Reduced motion: the press still moves down (CSS `:active`), with no
  spring.
- A press that slides off the button and is cancelled still springs back.
- Keyboard: Space and Enter give the same press.

## Tests

- unit: `motion.test.ts`: the release function does nothing with
  reduced motion and cancels its own earlier spring on a second release.
- end-to-end: `tests/tap-motion.spec.ts` (new): a primary button's
  transform moves down while the pointer is held and returns after
  release.

## Out of scope

- Tabs, views, coins and cards (T-0336 to T-0339).
- New colours or type (the restyle step).
