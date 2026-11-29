---
id: T-0244
title: Match the live pitch to the prototype and leave shortcuts alone
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/lib/live/draw.ts
  - apps/web/src/lib/live/draw.test.ts
  - apps/web/src/lib/live/controls.ts
  - apps/web/src/lib/live/controls.test.ts
max_changed_lines: 200
dependencies:
  - T-0238
  - T-0239
status: ready
---

## Goal

The reviews of T-0238 (pull request #409) and T-0239 (pull request #410)
left gaps that a child would notice, to close before the live match goes
on the site:

- The pitch leaves out the prototype's two penalty boxes (ADR 0014 D10).
- A surname cut can split an accented letter.
- The keys swallow browser shortcuts such as Ctrl+P.

## Context

- `prototype/soccer-cards-prototype.html`: the `#livematch` drawing code,
  which strokes both penalty boxes.
- `apps/web/src/lib/live/draw.ts` (T-0238): `drawField`, `shortSurname`.
- `apps/web/src/lib/live/controls.ts` (T-0239): the keydown handler.

## Acceptance criteria

- `drawField` strokes both penalty boxes, sized and placed as in the
  prototype.
- `shortSurname` cuts on whole letters, so an accented letter or an emoji
  is never split.
- With no child's player (`controlled: null`), no ring is drawn.
- A keydown with Ctrl, Meta or Alt held is ignored, and its default
  isn't prevented.
- A keydown with no `key` is ignored.

## Edge cases

- A surname of exactly 10 letters with an accent stays whole.

## Tests

- unit: `draw.test.ts`: the two boxes, an accented and an emoji surname
  cut, no ring for `controlled: null`.
- unit: `controls.test.ts`: Ctrl+P and Meta+S pass through, a keydown
  with no key is ignored.

## Out of scope

- Any other change to the look, the controls or the speed setting.
