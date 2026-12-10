---
id: T-0299
title: Play the juggling session on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/**
dependencies:
  - T-0307
max_changed_lines: 400
status: ready
---

## Goal

The first session on the site: juggling. The child taps as the ball falls
(ADR 0010 Amendment 1, D8). The Games menu entry, and the end-to-end and
accessibility tests, are T-0308, so this task is not yet reachable.

## Context

- The prototype's `trJuggleStart` and its tick and tap functions are the
  rules: the ball's fall, the timing window, ten keeps a round, and one
  point per keep.
- Put the timing and scoring in a plain TypeScript module with no DOM, so
  it can be tested on its own. The component draws and listens.
- `apps/web/src/lib/ui/motion.ts` says whether reduced motion is on.

## Acceptance criteria

- Tap or click the ball, or press Space, as it falls. A keep in time scores
  1 and the ball goes up again. Too early or too late and it drops, which
  ends the round. Ten keeps end the round too.
- The round reports its points to the training ground (T-0298).
- With reduced motion the ball falls more slowly and nothing flashes.
- A hidden page pauses the round, and showing it carries on.

## Edge cases

- Two taps in one frame count once.
- A key held down doesn't repeat taps.
- Leaving mid-round saves nothing.

## Tests

- unit: a keep in the window, too early, too late, and the tenth keep.
- component: Space keeps the ball when it's in the window.

Amended 2026-12-10: split at about 590 lines. The menu entry and the e2e
and a11y tests moved to T-0308.

## Out of scope

- The Games menu entry and the e2e and a11y tests (T-0308).
- The other sessions.
