---
id: T-0299
title: Play the juggling session on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/**
  - apps/web/src/routes/games/GamesMenu.svelte
  - apps/web/src/routes/games/GamesMenu.svelte.test.ts
  - apps/web/tests/training.spec.ts
  - apps/web/tests/a11y/games.spec.ts
dependencies:
  - T-0307
max_changed_lines: 400
status: ready
---

## Goal

The first session on the site: juggling. The child taps as the ball falls
(ADR 0010 Amendment 1, D8). It also adds Training to the Games menu, so the
training ground opens for children with this task.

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
- The Games menu shows Training, with a one-line description, and opens
  `/games/training`.

## Edge cases

- Two taps in one frame count once.
- A key held down doesn't repeat taps.
- Leaving mid-round saves nothing.

## Tests

- unit: a keep in the window, too early, too late, and the tenth keep.
- component: Space keeps the ball when it's in the window.
- e2e: from the Games menu, train a favourite with juggling and see the
  result screen. Then open the card in Cards and see its bonus on the back
  once it has gone up a level (T-0304 review F1).
- a11y: the training list, the card screen and the juggling round pass the
  axe checks in `tests/a11y/games.spec.ts`, like the other games.

Amended 2026-12-10: added the accessibility spec, because this task opens
the training ground to children.

## Out of scope

- The other sessions.
