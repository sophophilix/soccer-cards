---
id: T-0221
title: Play music and match sounds on the card match
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/match/MatchView.svelte
  - apps/web/src/routes/match/MatchView.svelte.test.ts
  - apps/web/src/routes/match/MatchStage.svelte
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/Penalties.svelte
  - apps/web/src/routes/match/Penalties.svelte.test.ts
  - apps/web/src/lib/sound/SoundToggle.svelte
  - apps/web/src/lib/sound/SoundToggle.svelte.test.ts
  - apps/web/tests/a11y/match-sound.spec.ts
dependencies:
  - T-0218
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 adds music and match sounds. The sound module is built (T-0216 to
T-0219) but no screen uses it. This task puts it on the card match, the
first screen with sound (ADR 0015 Consequences, build order item 3).

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D1 to D3 and D7.
- `apps/web/src/lib/sound/player.ts`: `getSoundPlayer()`. The caller must
  call `listen()` once, in the browser.
- `apps/web/src/lib/sound/SoundToggle.svelte`: the mute button. Its review
  (T-0218, F1) found `aria-controls` names a fixed id that doesn't exist
  while the switches are closed.
- `apps/web/src/routes/match/`: `MatchView` (pick, play, result),
  `MatchStage` (moments and full time), `Penalties`.

## Acceptance criteria

- The Match screen shows the mute button at the inline end of its heading
  row, on the pick, play and result views. The switches panel stays on
  screen at 360 px wide.
- The Match screen calls `listen()` once when it mounts, in the browser.
- Music starts at kick-off and stops at full time, and when the child
  leaves the Match screen.
- A whistle plays at kick-off and at full time. A `goal` sound plays when a
  goal moment is shown, for either side.
- In the penalties, the music stops, a `kick` sound plays on each kick, and
  `goal` plays on a scored penalty.
- "Skip to full time" plays the full-time whistle once, not one sound per
  skipped moment.
- Sound follows the Music and Sounds switches, as the module already does.
- `SoundToggle`: `aria-controls` is set only while the switches are open,
  and its id is unique per instance.

## Edge cases

- Leaving the Match screen during a match: music stops.
- Play again: music starts again at the next kick-off, one tune only.
- No Web Audio: the screen works as before.

## Tests

- component: `MatchView.svelte.test.ts` and `MatchStage.svelte.test.ts`,
  with a fake sound player: music at kick-off and stopped at full time and
  on unmount, the whistle and goal sounds, one whistle on skip.
- component: `Penalties.svelte.test.ts`: music stopped, kick and goal.
- component: `SoundToggle.svelte.test.ts`: `aria-controls` only while open,
  unique ids for two toggles.
- a11y: `match-sound.spec.ts`: axe on the Match screen with the switches
  open, at 360 px and at desktop width.

## Out of scope

- Commentary lines and licensed files (later tasks), the games' sounds,
  the live match.
