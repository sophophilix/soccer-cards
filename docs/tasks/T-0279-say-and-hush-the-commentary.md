---
id: T-0279
title: Say and hush commentary lines through the sound module
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/**
  - apps/web/src/routes/games/pairs/PairsPlay.svelte.test.ts
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/Penalties.svelte.test.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 2 (D5, D7) says when the commentators speak and that
the Sounds switch turns them off. This task gives the sound module
`say` and `hush`, using the clips T-0275 loads.

## Context

- Run after T-0275 (`loadCommentary`) and T-0278 (the audio types moved
  out of `sound.svelte.ts`).
- `sound.svelte.ts` has the music dip (`duck`, with `DUCK_LEVEL`,
  `DUCK_DOWN_S` and `DUCK_UP_S` in `fades.ts`) and the Sounds and Music
  switches. `sound-fakes.ts` has the test fakes.
- Three screen tests build a `Sound` by hand. They gain `say` and
  `hush` stubs and nothing else.
- ADR 0015 D6: commentary loads with the other sounds, after the first
  tap.
- Skills: `sveltekit-web`, `ts-style-guide`, `ts-testing`,
  `child-safety-privacy`.

## Acceptance criteria

- After the first input, the module loads the commentary once with
  `loadCommentary`.
- `sound.say(lead, second?, { cutIn })` plays a lead clip by its id,
  then the second clip, if any, after the lead finishes.
- **Cut in**: with `cutIn` (a goal call), anything being said stops and
  anything waiting is dropped, and the lead clip starts at once.
- **Waiting**: without `cutIn`, if a clip is playing, the new lines
  wait. Only one call waits; a newer call replaces it. A second line
  that has not started is dropped when a new call comes.
- `sound.hush()` stops what is being said and drops what is waiting.
- The music dips while either commentator speaks and comes back up after
  the last clip ends, with the existing dip timings.
- With Sounds off, `say` plays nothing. Switching Sounds off, or the
  page being hidden, stops a clip at once.
- Nothing plays before the first input. A clip that did not load is
  skipped, and the second line still plays.

## Edge cases

- `say` before the clips have loaded: silent, and nothing waits.
- An unknown line id: skipped.
- Two goal calls one after the other: the first stops, the second
  plays.

## Tests

- unit: `apps/web/src/lib/sound/sound-commentary.test.ts`: lead then
  second; cut in; one waiting call, replaced by a newer one; `hush`;
  the dip while speaking and back up after; silent with Sounds off;
  switching Sounds off stops a clip; page hidden stops a clip; nothing
  before the first input.

## Out of scope

- Choosing lines (T-0274).
- The match and penalty screens and the text commentary (T-0276).
