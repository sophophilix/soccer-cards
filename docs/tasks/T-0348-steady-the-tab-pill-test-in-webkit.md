---
id: T-0348
title: Steady the tab pill slide test in WebKit
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/tests/tap-motion.spec.ts
  - apps/web/src/lib/ui/tab-pill.ts
  - apps/web/src/lib/ui/tab-pill.test.ts
  - apps/web/src/lib/ui/TabBar.svelte
  - apps/web/src/lib/ui/TabBar.svelte.test.ts
dependencies: []
max_changed_lines: 150
status: ready
---

## Goal

`tests/tap-motion.spec.ts` "the tab pill passes between the two tabs on its
way @engines" fails now and then in CI's `phone-webkit` project with
`expect(seen.slid).toBe(true)` (Expected: true, Received: false). It failed
on #586 and on #589, and passed on `main` between. Find out whether the
pill really jumps instead of sliding in WebKit, or whether the test misses
a slide, and fix the cause.

## Context

- The test clicks Games and records, with a `MutationObserver`, whether
  `data-sliding` was ever set on the nav. The callback reads the current
  attribute, so a set and a clear in the same batch read as "never slid".
  Mutation records with `attributeOldValue` would see both.
- `TabBar.svelte` and `tab-pill.ts` (T-0336): `slidePill` sets
  `data-sliding`; `jumpPill` clears it. The ResizeObserver jumps the pill
  when the bar resizes. If WebKit resizes the bar while a slide starts (a
  scrollbar or font change on the new view), the slide turns into a jump.
  That would be a real bug: the child sees the pill jump.
- Run the test in `phone-webkit` by hand, many times (`--repeat-each=20`),
  before and after the fix, and report both counts.

## Acceptance criteria

- The cause is named in the report, with the evidence that shows it.
- If the pill can jump in WebKit when it should slide, it slides: a resize
  during a slide retargets the slide rather than ending it.
- The test proves a slide began without depending on frame timing or on
  reading the attribute after the fact.
- `--repeat-each=20` in `phone-webkit` passes 20 of 20.

## Edge cases

- A real resize (rotating the phone) while the pill rests still jumps.
- Reduced motion: the pill still jumps, as now.

## Tests

- end-to-end: `tests/tap-motion.spec.ts`: the fixed test.
- unit: `tab-pill.test.ts` or component: `TabBar.svelte.test.ts`, if the
  cause is in the code: a resize during a slide doesn't end the slide.

## Out of scope

- The pill's look and timings.
