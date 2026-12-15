---
id: T-0342
title: Fan the pack's cards and send each one aside on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/packs/PackReveal.svelte
  - apps/web/src/routes/packs/PacksView.svelte.test.ts
  - apps/web/src/lib/ui/motion.test.ts
  - apps/web/src/lib/ui/pack-motion.ts
  - apps/web/src/lib/ui/pack-motion.test.ts
  - apps/web/src/app.css
  - apps/web/tests/packs.spec.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

The cards come out as a fanned stack, and each tap or swipe sends the top
card aside to show the next, as drawn in the prototype (T-0332). Starts
after T-0344, which moves the reveal into `PackReveal.svelte`. The lucky
announcement is T-0345.

## Context

- Prototype: `.deck`, `showReveal` and `nextCard`.
- Site: the reveal in `apps/web/src/routes/packs/PackReveal.svelte` (after
  T-0344).
- A first build (2026-12-16, branch
  `feat/T-0342-fan-the-cards-and-announce-lucky-ones`) did both this and
  the announcement and went over the size limit. Its `flyAside` and stack
  code may be reused.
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

- The cards wait as a fanned stack under the face-up card; the top few
  show (at most four).
- A tap on the card or the stack, or a swipe past about 48px, sends the
  card to the side; the next card is already in place underneath.
- "Next card" and "Skip to all cards" still work at any point.

## Edge cases

- Reduced motion: no fan or fly; each tap shows the next card.
- The jumbo pack (50 cards): the stack shows at most four.
- Fast taps: each tap moves on one card; no queued flights.
- Screen readers: the flying copy and the stack are `aria-hidden`, so each
  card is read once.

## Tests

- unit: `motion.test.ts` (it runs in the browser project): the fly-aside
  does nothing with reduced motion, and a second one replaces the first.
  `pack-motion.test.ts`: the no-window case.
- component: `PacksView.svelte.test.ts`: a tap moves on one card; the
  stack has at most four cards on the jumbo pack.
- end-to-end: `tests/packs.spec.ts`: tapping through a seeded pack
  reaches the summary; no sideways scroll at 360px.

## Out of scope

- The lucky announcement (T-0345) and the summary deal-in (T-0343).
