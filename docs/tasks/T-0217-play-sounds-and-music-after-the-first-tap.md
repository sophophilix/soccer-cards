---
id: T-0217
title: Play the sounds and the music after the first tap
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/sound.svelte.ts
  - apps/web/src/lib/sound/sound.svelte.test.ts
dependencies:
  - T-0216
max_changed_lines: 400
status: ready
---

## Goal

The second part of the sound module (ADR 0015): one player every screen
uses, so the rules on when sound may play live in one place. Reuse the code
already written on the branch `feat/T-0216-add-a-sound-module-and-a-mute-button`.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D2 and D6.
- `apps/web/src/lib/sound/settings.svelte.ts` and `tones.ts` (T-0216).
- AGENTS.md rule 7: no request to another host. Web Audio needs none.

## Acceptance criteria

- Nothing plays until the first `pointerdown` or `keydown` on the page.
  The audio context is created only then. Music asked for before that
  starts at the first input.
- `play(name)` plays a named sound from `tones.ts` when Sounds is on.
- `startMusic()` and `stopMusic()` start and stop the looping tune when
  Music is on. Calling `startMusic()` twice plays one tune.
- Turning Music off stops the music at once. Turning Sounds off stops a
  playing sound at once and leaves the music.
- A hidden page stops all sound. When it is shown again, the music returns
  if Music is on.
- Where the browser has no Web Audio, every call does nothing and nothing
  throws.

## Edge cases

- The first input arrives while the page is hidden.
- A sound asked for while Sounds is off and then switched on: it doesn't
  play late.

## Tests

- unit: `sound.svelte.test.ts` with a fake audio context, one test per
  criterion and edge case above.

## Out of scope

- The mute button (T-0218), any screen, licensed files.
