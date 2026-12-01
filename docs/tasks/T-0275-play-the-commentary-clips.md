---
id: T-0275
title: Play commentary clips through the sound module
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/**
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 2 (D5, D7) says when the commentators speak and that
the Sounds switch turns them off. This task teaches the sound module to
load the commentary clips and play them by those rules. It does not
choose lines (T-0274) or touch a screen (T-0276).

## Context

- Run after T-0277, which publishes `/api/v1/commentary.json` and the
  clips under `/api/v1/commentary/`, and after T-0269 for the
  `CommentaryList` type.
- `sound-files.ts` loads `sounds.json` after the first input and fetches
  only listed MP3 files directly under `sounds/`. Follow the same guard
  for clips: only `commentary/<name>.mp3`.
- `sound.svelte.ts` has the music dip (`duck`, with `DUCK_LEVEL`,
  `DUCK_DOWN_S` and `DUCK_UP_S` in `fades.ts`) and the Sounds and Music
  switches. `sound-fakes.ts` has the test fakes.
- ADR 0015 D6: all sound together stays under 2 MB, and commentary
  loads with the other sounds, after the first tap.
- Skills: `sveltekit-web`, `ts-style-guide`, `ts-testing`,
  `child-safety-privacy`.

## Acceptance criteria

- After the first input, the module loads `commentary.json` and its
  clips from the site's own address, once.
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
  skipped without an error, and the second line still plays.
- No request to any other host, and nothing is stored.

## Edge cases

- `say` before the list has loaded: silent, and nothing waits.
- `commentary.json` missing, not JSON or with an entry whose `uri` is
  not under `commentary/`: no clip from it, other sounds still play.
- An unknown line id: skipped.
- Two goal calls one after the other: the first stops, the second
  plays.

## Tests

- unit: `apps/web/src/lib/sound/sound.svelte.test.ts`: lead then
  second; cut in; one waiting call, replaced by a newer one; `hush`;
  the dip while speaking and back up after; silent with Sounds off;
  switching Sounds off stops a clip; page hidden stops a clip; nothing
  before the first input.
- unit: `apps/web/src/lib/sound/sound-files.test.ts`: only
  `commentary/<name>.mp3` is fetched; a bad list gives no clips.

## Out of scope

- Choosing lines (T-0274).
- The match and penalty screens and the text commentary (T-0276).
- Any change to the published data or to the size limit.
