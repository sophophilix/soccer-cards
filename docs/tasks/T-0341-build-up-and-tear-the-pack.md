---
id: T-0341
title: Build up and tear the pack on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/packs/PacksView.svelte
  - apps/web/src/routes/packs/PacksView.svelte.test.ts
  - apps/web/src/lib/ui/motion.ts
  - apps/web/src/lib/ui/motion.test.ts
  - apps/web/src/lib/ui/pack-motion.ts
  - apps/web/src/lib/ui/pack-motion.test.ts
  - apps/web/tests/packs.spec.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

Opening a pack builds up before it tears, as drawn in the prototype
(T-0332).

## Context

- Prototype: `chargePack`, `relaxPack` and the tear keyframes.
- Site: `tearPack` in `apps/web/src/lib/ui/motion.ts`, called from
  `open` in `apps/web/src/routes/packs/PacksView.svelte`. The pack is
  saved before the tear, so a reload mid-tear keeps the cards.

- `motion.ts` is at the 400-line lint limit since T-0335 (2026-12-16). Put this
  task's new motion in `apps/web/src/lib/ui/pack-motion.ts` with its own test file. `motion.ts` keeps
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

- Pressing the pack starts a build-up: it shakes harder and glows at the
  seam. Lifting the finger before it tears relaxes it.
- A tap (or the Open button) runs the whole build-up and tear in about
  1.2s or less, as in the prototype.
- The tear is bold: the strip flies off, the pack drops away.
- The buzz on tear stays as today (`BUZZ.tear`).

## Edge cases

- Reduced motion: no shake or glow; the cards show at once.
- Leaving the tab mid-tear: the cards are already owned (as today).
- A second tap during the tear does nothing.
- Keyboard: the Open button opens with no hold needed.

## Tests

- unit: `motion.test.ts`: the charge and the tear resolve at once with
  reduced motion.
- component: `PacksView.svelte.test.ts`: a second tap during the tear
  doesn't open twice.
- end-to-end: `tests/packs.spec.ts`: opening the free pack still reaches
  the first card.

## Out of scope

- The fanned stack and lucky announcement (T-0342), the summary deal-in
  (T-0343). Odds, prices and contents.
