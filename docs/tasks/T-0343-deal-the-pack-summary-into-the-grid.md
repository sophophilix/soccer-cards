---
id: T-0343
title: Deal the pack summary into the grid on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/packs/PackReveal.svelte
  - apps/web/src/routes/packs/PackSummary.svelte
  - apps/web/src/routes/packs/PacksView.svelte.test.ts
  - apps/web/src/lib/ui/motion.ts
  - apps/web/src/lib/ui/stagger.ts
  - apps/web/src/lib/ui/stagger.test.ts
  - apps/web/tests/packs.spec.ts
  - apps/web/tests/packs-progress.spec.ts
  - apps/web/tests/masthead.spec.ts
  - apps/web/tests/privacy/journeys.spec.ts
  - apps/web/tests/wait-for-pop-in.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

The pack summary deals its cards into the grid one after another, as
drawn in the prototype (T-0332). Starts after T-0350.

## Context

- Prototype: `dealIn`.
- Site: `.grid.summary` in `apps/web/src/routes/packs/PackSummary.svelte` (split out of
  `PackReveal.svelte` by T-0350, which must merge first);
  `staggerIn` from T-0339 in `stagger.ts`.

- `motion.ts` is at the 400-line lint limit since T-0335 (2026-12-16). Put `dealIn`
  in `apps/web/src/lib/ui/stagger.ts` beside `staggerIn`, and test it in
  `stagger.test.ts`, which runs in the browser project since T-0339. `motion.ts` keeps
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

- The summary's cards fly in from the stack's place into the grid with a
  stagger and an overshoot, the first 20 one by one, 0.04s apart (the
  prototype's `MOTION.dealMax` and the brand kit), the rest together.
- The deal ends within 2s; "Add to collection" works at once.
- Like the pop-in (T-0339), the summary grid carries `data-popping` while it
  deals, so tests can wait with `waitForPopIn`. A spec that reads or taps
  the summary cards waits for it rather than for a fixed time.

## Edge cases

- Reduced motion: the grid shows at once.
- A reload on the summary: the grid shows at once, no deal.
- The jumbo pack: 50 cards, still within 2s.

## Tests

- unit (browser project): `stagger.test.ts`: `dealIn` touches at most 20 nodes one by one.
- end-to-end: `tests/packs.spec.ts`: the summary ends with every card
  visible.

## Out of scope

- Win celebrations (T-0333).
