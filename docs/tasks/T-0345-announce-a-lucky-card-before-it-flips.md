---
id: T-0345
title: Announce a lucky card before it flips on the site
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

A lucky card is announced before its face shows: the stack glows in its
tier colour with a burst, as drawn in the prototype (T-0332). Starts after
T-0342, which shares its paths.

## Context

- Prototype: the tier classes `rare`, `legend` and `icon` on `.deck`, the
  "A lucky card!" chip, `raysturn` and `glowout`,
  `.spot { isolation: isolate; }` and
  `.reveal > .row { position: relative; z-index: 3; }`.
- Site: `PackReveal.svelte` after T-0342, `buzzForBigCard`.
- The first T-0342 build has an `announceDeck` that may be reused.
- T-0332's review: a re-render must not drop the glow during an
  announcement (keep the glow outside the keyed card block).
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

- Before a lucky card's face shows, the stack glows in its tier colour and
  the "A lucky card!" chip shows: Rare a short ring of light, Legend a gold
  burst, Icon a prism burst with light rays.
- The card flips on the next tap, or by itself when the burst ends.
- Every effect fades out by 1.8s; the chips and buttons stay readable
  above it.
- The odds text is unchanged; the big-card buzz stays as today.

## Edge cases

- Reduced motion: no burst; the chip shows and the card shows at once.
- Skip during an announcement shows the summary.
- Fast taps: a tap during the burst flips the card; no queued bursts.

## Tests

- unit: `motion.test.ts`: each tier's effects are gone by 1.8s; nothing
  runs with reduced motion.
- component: `PacksView.svelte.test.ts`: a lucky card shows the chip
  before its face; Skip during an announcement shows the summary.
- end-to-end: `tests/packs.spec.ts`: a seeded pack with a lucky card shows
  the chip, then the card.

## Out of scope

- The summary deal-in (T-0343).
