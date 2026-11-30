---
id: T-0255
title: Test the touch stick drag and guard a key-up with no key
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/lib/live/TouchControls.svelte.test.ts
  - apps/web/src/lib/live/controls.ts
  - apps/web/src/lib/live/controls.test.ts
dependencies: []
max_changed_lines: 120
status: ready
---

## Goal

Two review findings from T-0243 and T-0244. Close them before the live match
screen (T-0240) uses these controls.

## Context

- T-0243 review F1 (should_fix): the stick's tests fire only `pointerdown`, so the
  `pointermove` handler and its button-held guard are untested.
- T-0244 review F1 (suggestion): `onKeyUp` in `controls.ts` calls `key.toLowerCase()`
  with no guard, so a key-up with no `key` throws.

## Acceptance criteria

- A drag (`pointerdown`, then `pointermove` with a button held) changes the direction.
- A `pointermove` with no button held gives no move.
- A key-up with no `key` is ignored and doesn't throw.

## Edge cases

- A `pointermove` after `pointerup`: no move.

## Tests

- component: `TouchControls.svelte.test.ts`: drag, hover with no button, and move after release.
- unit: `controls.test.ts`: key-up with no `key`.

## Out of scope

- Any change to `TouchControls.svelte` beyond what a failing test proves is needed.
