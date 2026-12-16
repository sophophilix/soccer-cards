---
id: T-0338
title: Roll and pop the coin counter on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/+layout.svelte
  - apps/web/src/lib/ui/controls.css
  - apps/web/src/lib/ui/motion.ts
  - apps/web/src/lib/ui/motion.test.ts
  - apps/web/src/lib/ui/coin-motion.ts
  - apps/web/src/lib/ui/coin-motion.test.ts
  - apps/web/src/lib/ui/CoinCounter.svelte
  - apps/web/src/lib/ui/CoinCounter.svelte.test.ts
  - apps/web/tests/tap-motion.spec.ts
dependencies: []
max_changed_lines: 360
status: ready
---

## Goal

When coins change, the counter rolls and pops with a ring of sparks, as
drawn in the prototype (T-0331). Starts after T-0336.

## Context

- Prototype: `setCoins` and `sparkRing`.
- Site: `<span class="coins" aria-live="polite">` in
  `apps/web/src/routes/+layout.svelte`; `.coins` and `.coin` in
  `controls.css`. Move the counter into `CoinCounter.svelte`.

- `motion.ts` is at the 400-line lint limit since T-0335 (2026-12-16). Put this
  task's new motion in `apps/web/src/lib/ui/coin-motion.ts` with its own test file. `motion.ts` keeps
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

- The digits roll to the new number.
- The pill pops to about 1.25x and back, with a short ring of small coin
  sparks around it that ends within 1s.
- Screen readers hear the final number once, not every rolled digit.
- Spending coins rolls the number down with no sparks and no pop (a
  purchase is never celebrated).

## Edge cases

- First load: the number shows at once, no roll.
- Two changes close together: the second starts from the shown number.
- Large numbers (5 digits) keep the pill's width steady.
- Reduced motion: the number changes at once.

## Tests

- component: `CoinCounter.svelte.test.ts`: shows the final number; the
  live region holds only the final number; no sparks on a decrease.
- end-to-end: `tests/tap-motion.spec.ts`: opening the free pack's coin
  reward (or seeded coins) ends with the right number.

## Out of scope

- Coins flying into the counter after a win (T-0333's site task, later).
