---
id: T-0240
title: Play the live match screen with its commentary
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/live/LiveMatch.svelte
  - apps/web/src/lib/live/LiveMatch.svelte.test.ts
  - apps/web/src/lib/live/loop.ts
  - apps/web/src/lib/live/loop.test.ts
  - apps/web/src/lib/live/words.ts
  - apps/web/src/lib/live/words.test.ts
max_changed_lines: 400
dependencies:
  - T-0238
  - T-0239
  - T-0243
status: ready
---

## Goal

ADR 0014 D1, D6 and D8 (build step 7): put the pitch, the controls, the
clock and the score together into a screen a child can play, with a text
line that says what happens.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D1, D6 and D8.
- `prototype/soccer-cards-prototype.html`: `#livegame`, `#liveboard`,
  `#livepause`, `#livesay`.
- `packages/game/src/live/play.ts` (T-0242), `LivePitch.svelte`
  (T-0238), `controls.ts` and `speed.svelte.ts` (T-0239), and
  `TouchControls.svelte` (T-0243).

## Acceptance criteria

- `loop.ts` runs the game at a fixed step rate on animation frames, scaled
  by the speed setting, and catches up at most a few steps after a slow
  frame.
- `LiveMatch.svelte` shows the score, the clock, the pitch, the touch
  controls and a Pause button, in the prototype's layout.
- The game pauses on Escape or P, the Pause button, and when the page is
  hidden. A Resume button continues it.
- `words.ts` turns each event into a short sentence, such as "Kerr passes
  to Fowler" or "GOAL! Kerr scores". The newest one shows under the pitch
  in an `aria-live="polite"` region, with the score.
- With reduced motion set, a goal shows a still banner.
- At full time the screen reports the outcome to its parent: a win, a
  loss, or level for penalties.

## Edge cases

- The tab is hidden mid-step: the game pauses and the clock doesn't jump
  when it comes back.
- Several events in one step: the line shows the most important (a goal
  over a pass).
- The screen closes mid-match: the loop stops and nothing runs on.

## Tests

- unit: `loop.test.ts`, with a fake clock: the fixed rate, Slow at 60%,
  the catch-up limit, stop.
- unit: `words.test.ts`: a sentence per event, the order of importance.
- component: `LiveMatch.svelte.test.ts`: the score and clock, pause on the
  button and on a hidden page, the aria-live line, the full-time report.

## Out of scope

- The route, the line-up picker, penalties, pay and sound (T-0241).
