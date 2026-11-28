---
id: T-0216
title: Add the sound switches and the tones the browser makes
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/settings.svelte.ts
  - apps/web/src/lib/sound/settings.svelte.test.ts
  - apps/web/src/lib/sound/tones.ts
  - apps/web/src/lib/sound/tones.test.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 adds music, match sounds and commentary to matches and games. The
first build of the sound module came to 840 lines, over the 400 limit, so it
is split in three: this task (the two switches and the tones), T-0217 (the
player that plays them) and T-0218 (the mute button). Reuse the code already
written on the branch `feat/T-0216-add-a-sound-module-and-a-mute-button`.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D2, D3 and D7.
- `apps/web/src/lib/state/player-store.ts`: `clearPlayerStorage` ("Start
  again") removes every key that is `soccer-cards:player-state` or starts
  with `soccer-cards:player-state:`.
- `browserStorage` in `apps/web/src/lib/state/`.

## Acceptance criteria

- Two switches, Music and Sounds, both on by default, kept on the device
  under the key `soccer-cards:player-state:sound`, and read back on the next
  visit. The saved game state and its version don't change.
- "Start again" (`clearPlayerStorage`) removes the sound choices, because
  the key has the player state prefix.
- `tones.ts` describes the named sounds `whistle`, `goal`, `kick`, `right`
  and `wrong`, and one looping tune, as notes for Web Audio oscillators.
  Each sound lasts 1500 ms or less, and every note of the tune stays inside
  its bar. The tune's volume is lower than every sound's.

## Edge cases

- Stored choices missing, unreadable or not `true`/`false`: the defaults.
- Storage that throws (private browsing): the switches still work for the
  visit.

## Tests

- unit: `settings.svelte.test.ts`: defaults, saved and read back, bad
  stored values, storage that throws, and `clearPlayerStorage` removes the
  key.
- unit: `tones.test.ts`: each named sound's length, notes inside the bar,
  and the tune quieter than the sounds.

## Out of scope

- Playing anything (T-0217), the mute button (T-0218), any screen.
