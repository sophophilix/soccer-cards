---
id: T-0349
title: Draw the coin sparks behind the coin label
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/lib/ui/controls.css
  - apps/web/src/lib/ui/coin-motion.ts
  - apps/web/src/lib/ui/CoinCounter.svelte
  - apps/web/src/lib/ui/CoinCounter.svelte.test.ts
dependencies: []
max_changed_lines: 80
status: ready
---

## Goal

When a game awards coins, the coin counter's ring of sparks (T-0338) flies
over the word "coins". An accessibility scan that runs during those 0.65s
can't tell the label's background ("Element's background color could not be
determined because it is overlapped by another element", `bgOverlap`).
`tests/a11y/games.spec.ts:277` "the finish screen has no accessibility
violation" fails this way now and then, on `main` and on T-0347. The sparks
should be drawn behind the label, not over it.

## Context

- `controls.css`: `.spark` is `position: absolute` with no `z-index`, so
  each spark paints over the label and digits.
- `coin-motion.ts`: `sparkRing(box)` appends the sparks to the `.coins`
  box in `CoinCounter.svelte`.
- One way: give `.coins` its own stacking context (`isolation: isolate`)
  and `.spark` a `z-index` of -1, so the sparks sit above the badge's
  background and below its text and coin. The sparks must stay visible
  around the counter.

## Acceptance criteria

- During a celebration, the topmost element at the centre of the "coins"
  label and at the centre of each digit is the label or digit, not a
  spark.
- The sparks are still visible around the badge, as in the T-0338 video.
- Nothing else about the roll, the pop or the timings changes.

## Edge cases

- A spend (no celebration): no sparks, unchanged.
- Reduced motion: no sparks, unchanged.

## Tests

- component: `CoinCounter.svelte.test.ts`: while the sparks are out after
  a rise, `document.elementFromPoint` at the label's centre returns the
  label, not a spark.

## Out of scope

- The finish screens and their specs.
