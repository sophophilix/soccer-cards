---
id: T-0337
title: Push views the full width of the screen on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/app.css
  - apps/web/src/routes/+layout.svelte
  - apps/web/src/lib/ui/view-transition.ts
  - apps/web/src/lib/ui/view-transition.test.ts
  - apps/web/tests/screen-transitions.spec.ts
dependencies: []
max_changed_lines: 250
status: ready
---

## Goal

Changing tab pushes the old view out and the new one in across the whole
screen, as drawn in the prototype (T-0331).

## Context

- Prototype: `slideView` (full 100% width, about 0.35s, both views on
  the same `settle` easing, each lone keyframe with `offset: 0`).
- Site: `onNavigate` in `apps/web/src/routes/+layout.svelte` starts a
  view transition with `data-slide`; the slide itself is CSS in
  `apps/web/src/app.css`. `slideDirection` in `view-transition.ts`.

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

- The new view slides in 100% of the width from the side of the tapped tab
  over about 0.35s with a slight settle, while the old view slides out the
  other way.
- The header, coin counter and tab bar stay still.
- Nothing scrolls sideways during or after the slide.

## Edge cases

- Browsers without view transitions and reduced motion: the view swaps at
  once (as today).
- Two fast taps: the second slide starts cleanly.
- A long view scrolled down: the slide doesn't jump the page.

## Tests

- end-to-end: `tests/screen-transitions.spec.ts`: the slide CSS moves the
  full width, and the page has no horizontal scroll after a tab change.
- unit: `view-transition.test.ts` if `slideDirection` changes.

## Out of scope

- The tab pill (T-0336).
