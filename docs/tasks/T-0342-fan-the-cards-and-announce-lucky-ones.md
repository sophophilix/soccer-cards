---
id: T-0342
title: Fan the pack's cards and announce lucky ones on the site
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
  - apps/web/src/app.css
  - apps/web/tests/packs.spec.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

The cards come out as a fanned stack, each tap flips the top card and
sends it aside, and a lucky card is announced before it flips, as drawn in
the prototype (T-0332). Starts after T-0341, which shares its paths.

## Context

- Prototype: `.deck`, `showReveal`, `nextCard`, the tier classes
  `rare`, `legend` and `icon`, the "A lucky card!" chip, `raysturn`
  and `glowout`, `.spot { isolation: isolate; }` and
  `.reveal > .row { position: relative; z-index: 3; }`.
- Site: the reveal in `apps/web/src/routes/packs/PacksView.svelte`
  (`show`, `.spot`, the tier chip, `buzzForBigCard`).
- T-0332's review left two suggestions for this build: the pack wobbling
  back when a mouse only passes over it, and a re-render dropping the glow
  during an announcement. Avoid both.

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

- The cards wait as a fanned stack (the top few show).
- A tap or a swipe flips the top card and sends it to the side; the next
  card is underneath.
- Before a lucky card flips, the stack glows in its tier colour and the
  "A lucky card!" chip shows: Rare a short ring of light, Legend a gold
  burst, Icon a prism burst with light rays.
- Every effect fades out by 1.8s, and the buttons and chips stay readable
  above it.
- "Next card" and "Skip to all cards" still work at any point.
- The odds text is unchanged.

## Edge cases

- Reduced motion: no fan, burst or rays; each tap shows the next card.
- The jumbo pack (50 cards): only the top few are in the fan.
- Fast taps: each tap moves on one card, no queued flips.
- Screen readers hear the card's name and tier once per card.

## Tests

- unit: `motion.test.ts`: the flip-aside and the burst do nothing with
  reduced motion.
- component: `PacksView.svelte.test.ts`: a lucky card shows the lucky
  chip before its face; Skip shows the summary.
- end-to-end: `tests/packs.spec.ts`: tapping through a seeded pack
  reaches the summary; no horizontal scroll at 360px.

## Out of scope

- The summary deal-in (T-0343).
