---
id: T-0216
title: Add a sound module and a mute button, with sounds the browser makes
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/sound.svelte.ts
  - apps/web/src/lib/sound/sound.svelte.test.ts
  - apps/web/src/lib/sound/tones.ts
  - apps/web/src/lib/sound/tones.test.ts
  - apps/web/src/lib/sound/SoundToggle.svelte
  - apps/web/src/lib/sound/SoundToggle.svelte.test.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 adds music, match sounds and commentary to matches and games.
This first task builds the one sound module every screen will use, so the
mute rules live in one place, and the mute button. It plays sounds the
browser makes itself with the Web Audio API, so it works before any
licensed file is chosen. No screen uses it yet.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D2, D3, D6 and D7.
- AGENTS.md rule 7: no request to another host. Web Audio needs none.
- `apps/web/src/lib/state/`: how the site keeps choices on the device.
  The sound choices are kept the same way, outside the saved game state,
  so the state version doesn't change.
- `apps/web/src/lib/ui/motion.ts`: an example of a small browser-feature
  module with a test.

## Acceptance criteria

- The module has two switches, Music and Sounds, both on by default, kept
  on the device and read back on the next visit.
- Nothing plays until the first `pointerdown` or `keydown` on the page.
  The module creates its audio context only then.
- `play(name)` plays a named sound when Sounds is on: `whistle`, `goal`,
  `kick`, `right` and `wrong`, each made with Web Audio oscillators.
- `startMusic(name)` and `stopMusic()` play and stop a simple looping tune
  made with oscillators when Music is on. Music is quieter than sounds.
- Turning Music off stops the music at once. Turning Sounds off stops
  sounds at once.
- Sound stops when the page is hidden and the music resumes when it is
  shown again, if Music is on.
- `SoundToggle.svelte` shows a button with a visible label ("Sound on" or
  "Sound off") that opens two labelled switches, Music and Sounds. It works
  with the keyboard and passes the axe checks.
- Where the browser has no Web Audio, every call does nothing and nothing
  throws.

## Edge cases

- Stored choices missing, unreadable or not `true`/`false`: use the
  defaults.
- Storage that throws (private browsing): the switches still work for the
  visit.
- `startMusic` called twice: one tune plays, not two.

## Tests

- unit: `sound.svelte.test.ts` with a fake audio context: nothing before
  the first input, muted switches play nothing, choices saved and read
  back, hidden page stops sound, no Web Audio is safe.
- unit: `tones.test.ts`: each named sound has a defined, short length.
- component: `SoundToggle.svelte.test.ts`: label text, keyboard toggling,
  axe.

## Out of scope

- Using sound on any screen, licensed files, the pipeline's sound source,
  credits and commentary lines.
