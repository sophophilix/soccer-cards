---
id: T-0347
title: Tell screen readers a lucky card is coming
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/packs/PackReveal.svelte
  - apps/web/src/routes/packs/PacksView.svelte.test.ts
  - apps/web/tests/packs.spec.ts
dependencies: []
max_changed_lines: 160
status: ready
---

## Goal

A screen reader user hears "A lucky card!" when the announcement starts,
as a sighted child sees it. T-0345's review (#587) suggested it, and it was
cut for size.

## Context

- `PackReveal.svelte`: the "A lucky card!" chip shows while `announcing` is
  set, and beside the card with reduced motion.
- A live region only speaks a change to its contents, so the region must
  stay in the page while the reveal is open, and its text changes. A region
  that appears with its text already in it is often not read.
- There is no global visually hidden class. `CoinCounter.svelte` defines a
  scoped `.sr-only`; define the same in `PackReveal.svelte`.
- `PackReveal.svelte` is 360 lines. If this change would take it over 400,
  stop and tell the lead.

## Acceptance criteria

- The reveal has one `role="status"` region that is always in the page and
  visually hidden.
- It reads "A lucky card!" when an announcement starts, and is emptied when
  the card flips.
- With reduced motion it reads "A lucky card!" when the lucky card shows.
- The visible chip doesn't change.

## Edge cases

- Two lucky cards in a row: each one is read.
- Skip during an announcement: the region is emptied.

## Tests

- component: `PacksView.svelte.test.ts`: the status region holds "A lucky
  card!" during an announcement and is empty after the flip.

- From #590's review (T-0346 should_fix): add a test that the stack has
  no transform once a Legend shake runs out, and one that Skip during the
  shake leaves no transform. Seeds 90, 98, 130 and 183 give a Legend at
  card 9.

- `tests/packs.spec.ts:102` finds the chip with `getByText('A lucky card!')`.
  The status region holds the same text, so that locator matches two
  elements. Scope it to the visible chip.

## Out of scope

- Other live regions in the app.
- The Legend shake (T-0346).
