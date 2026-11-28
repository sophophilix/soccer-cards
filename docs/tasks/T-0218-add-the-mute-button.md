---
id: T-0218
title: Add the mute button with its Music and Sounds switches
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/SoundToggle.svelte
  - apps/web/src/lib/sound/SoundToggle.svelte.test.ts
dependencies:
  - T-0217
max_changed_lines: 300
status: ready
---

## Goal

The last part of the sound module (ADR 0015 D2 and D7): the button a child
uses to turn sound off. Reuse the code already written on the branch
`feat/T-0216-add-a-sound-module-and-a-mute-button`.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D2 and D7.
- `apps/web/src/lib/sound/settings.svelte.ts` (T-0216) and
  `sound.svelte.ts` (T-0217).

## Acceptance criteria

- A button with a visible label, "Sound on" or "Sound off", opens two
  labelled switches, Music and Sounds. "Sound off" shows when both are off.
- Tab, Enter and Space work, and Escape closes the switches and returns
  focus to the button.
- The button and switches have accessible names, `aria-expanded` and
  `aria-checked`.

## Edge cases

- Both switches turned off, then one back on: the label follows.

## Tests

- component: `SoundToggle.svelte.test.ts`: labels, opening and closing,
  keyboard use, the aria states. The Playwright axe scan covers the button
  once a screen shows it, in the task that adds it to a screen.

## Out of scope

- Adding the button to any screen.
