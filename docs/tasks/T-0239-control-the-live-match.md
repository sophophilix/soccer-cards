---
id: T-0239
title: Control the live match with keys and touch
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/live/controls.ts
  - apps/web/src/lib/live/controls.test.ts
  - apps/web/src/lib/live/TouchControls.svelte
  - apps/web/src/lib/live/TouchControls.svelte.test.ts
  - apps/web/src/lib/live/speed.svelte.ts
  - apps/web/src/lib/live/speed.svelte.test.ts
max_changed_lines: 400
dependencies:
  - T-0237
status: ready
---

## Goal

ADR 0014 D3 and D8 (build step 6): turn keys and touches into the child's
input, and keep the speed setting.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D3 and D8.
- `prototype/soccer-cards-prototype.html`: the `.livectl` stick and
  buttons.
- `apps/web/src/lib/sound/settings.svelte.ts`: how a setting is kept on
  the device.

## Acceptance criteria

- `controls.ts` keeps the keys held down and gives the child's input for a
  step:
  - Arrow keys or WASD give a direction, no faster on a diagonal.
  - Space passes, Enter or X shoots, and Shift or Q switches, once per
    press.
  - Escape or P asks to pause.
- `TouchControls.svelte` gives the same input from a stick on the left and
  Pass, Shoot, Switch and Pause buttons on the right. Each button has a
  visible label and a 44 by 44 pixel target at least.
- `speed.svelte.ts` keeps Slow (60%) or Normal on the device. Slow is the
  first setting a child sees. A bad stored value falls back to Slow.
- Losing focus releases every held key, so a player never runs on alone.

## Edge cases

- Opposite keys held together cancel to no movement on that axis.
- A key held through a pause doesn't pass or shoot again on resume.
- Storage that throws (private mode): the speed works for the session and
  stays Slow next time.

## Tests

- unit: `controls.test.ts`: each key, the diagonal length, once per press,
  opposite keys, release on blur.
- component: `TouchControls.svelte.test.ts`: the stick direction, each
  button, the labels.
- unit: `speed.svelte.test.ts`: the default, the kept value, a bad value,
  throwing storage.

## Out of scope

- The game loop, drawing, the commentary and the route.
