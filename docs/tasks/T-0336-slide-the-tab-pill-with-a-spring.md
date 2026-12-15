---
id: T-0336
title: Slide the selected tab pill with a spring on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/ui/TabBar.svelte
  - apps/web/src/lib/ui/TabBar.svelte.test.ts
  - apps/web/src/lib/ui/motion.ts
  - apps/web/src/lib/ui/motion.test.ts
  - apps/web/src/lib/ui/tab-pill.ts
  - apps/web/src/lib/ui/tab-pill.test.ts
  - apps/web/tests/tap-motion.spec.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

The selected tab's pill slides to the tapped tab and lands with a squash,
as drawn in the prototype (T-0331). Starts after T-0335, which shares
`motion.ts` and `tap-motion.spec.ts`.

## Context

- Prototype: `.tab`, the pill under the labels, `placePill` and the
  `.sliding` class.
- Site: `apps/web/src/lib/ui/TabBar.svelte` today colours the current
  link's own background.

- `motion.ts` is at the 400-line lint limit since T-0335 (2026-12-16). Put this
  task's new motion in `apps/web/src/lib/ui/tab-pill.ts` with its own test file. `motion.ts` keeps
  `prefersStill()`, the `MOTION` timings and its existing functions; add
  only a timing line there if one is needed.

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

- One pill sits under the labels and moves to the current tab. It keeps
  its round ends while moving: it animates a box that is the target's
  width and position, not a `scaleX` stretch.
- It moves with a springy overshoot and squashes slightly as it lands.
- The labels stay readable while it moves (the prototype's ring and
  `.sliding` text colour).
- `aria-current` stays on the link, as today.

## Edge cases

- First load and reload: the pill is placed at once, without sliding.
- Resizing the window or changing text size keeps the pill under its tab.
- A tap on a second tab mid-slide starts from where the pill is.
- Reduced motion: the pill jumps.
- 320px wide with "Cards (N)": the bar still fits.

## Tests

- component: `TabBar.svelte.test.ts`: the pill exists once and is
  hidden from screen readers; `aria-current` is unchanged.
- end-to-end: `tests/tap-motion.spec.ts`: after tapping Games, the
  pill's box ends under the Games tab.

## Out of scope

- The view slide (T-0337). New tab names (the restyle step).
