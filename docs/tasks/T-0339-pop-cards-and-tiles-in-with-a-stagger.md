---
id: T-0339
title: Pop cards and tiles in with a stagger on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/ui/motion.ts
  - apps/web/src/lib/ui/stagger.ts
  - apps/web/src/lib/ui/stagger.test.ts
  - apps/web/src/lib/collection/CollectionView.svelte
  - apps/web/src/routes/games/GamesMenu.svelte
  - apps/web/src/routes/match/PickTeam.svelte
  - apps/web/src/routes/guide/GuideView.svelte
  - apps/web/tests/tap-motion.spec.ts
  - apps/web/vite.config.ts
  - apps/web/tests/a11y/home.spec.ts
  - apps/web/tests/games.spec.ts
  - apps/web/tests/wait-for-pop-in.ts
  - apps/web/tests/cards.spec.ts
  - apps/web/tests/a11y/card-art.spec.ts
  - apps/web/tests/a11y/tap-targets.spec.ts
  - apps/web/tests/a11y/games.spec.ts
  - apps/web/tests/match-pick.spec.ts
  - apps/web/tests/match-team.spec.ts
  - apps/web/tests/views.spec.ts
dependencies: []
max_changed_lines: 350
status: ready
---

## Goal

Cards, game tiles and list items pop in one after another when a view
opens, as drawn in the prototype (T-0331). Starts after T-0338.

## Context

- Prototype: `staggerIn` (from 0.8x scale and 20px lower, with an
  overshoot, 0.06s apart, the first 12 only; from-only keyframes so dimmed
  slots don't flash).
- Site: the Cards grid (`CollectionView.svelte`), the Games menu, the team picker and the Guide's
  tier list. Add one `staggerIn` (a Svelte action or a function) to
  `motion.ts` and use it in each.

- `motion.ts` is at the 400-line lint limit since T-0335 (2026-12-16). Put this
  task's new motion in `apps/web/src/lib/ui/stagger.ts` with its own test file. `motion.ts` keeps
  `prefersStill()`, the `MOTION` timings and its existing functions; add
  only a timing line there if one is needed.
- `motion.test.ts` is at 399 of 400 lines since T-0345, so it takes no new
  test. Files ending `.test.ts` run in Node, where `prefersStill()` is always
  true. Add `src/lib/ui/stagger.test.ts` to `BROWSER_LOGIC_TESTS` in
  `apps/web/vite.config.ts` so it runs in the browser project, as
  `motion.test.ts` does. Change nothing else in `vite.config.ts`.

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

- Each listed grid's items pop in from about 0.8x and 20px lower with an
  overshoot, 0.06s apart, first 12 only; the rest appear with the 12th.
- Items that are dimmed (not owned, locked) keep their dimmed opacity at
  the end and never flash to full.
- The stagger runs when the view opens, not when an item updates.

## Edge cases

- An empty grid: nothing runs.
- Filtering or sorting the Cards grid doesn't replay the stagger.
- Reduced motion: everything shows at once.

## Tests

- unit (browser project): `stagger.test.ts`: the stagger touches at most 12 nodes and does
  nothing with reduced motion.
- end-to-end: `tests/tap-motion.spec.ts`: the Cards grid ends with every
  card visible and dimmed cards still dimmed.

- CI (#589): `tests/a11y/home.spec.ts` (axe on `/games` and `/guide`) and
  `tests/games.spec.ts` ("every game name and blurb starts at the same left
  edge") measured items mid-pop and failed. A real child sees the settled
  view, so these tests wait for the pop-in to finish before they measure.
  Mark the list while it pops (for example a `data-popping` attribute that
  `staggerIn` removes when the last tween ends) and wait for that mark to
  go. Don't switch on reduced motion in these tests and don't drop the fade.
- CI again (#589, second run): `tests/cards.spec.ts:63` ran axe on `/cards`
  mid-pop. Put the wait in one helper, `tests/wait-for-pop-in.ts`
  (`waitForPopIn(page)`), use it in `home.spec.ts` and `games.spec.ts`
  instead of their own copies, and call it before every axe scan or layout
  measurement on `/cards`, `/games`, `/match` or `/guide` in the other specs
  in `paths`. Leave a spec unchanged where it doesn't need the wait.

## Out of scope

- The pack summary deal-in (T-0343).
