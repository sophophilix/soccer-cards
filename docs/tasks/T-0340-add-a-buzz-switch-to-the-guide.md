---
id: T-0340
title: Add a Buzz switch to the Guide on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/ui/haptics.ts
  - apps/web/src/lib/ui/haptics.test.ts
  - apps/web/src/lib/sound/**
  - apps/web/src/routes/match/MatchStage.buzz.svelte.test.ts
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/Penalties.svelte.test.ts
  - apps/web/src/routes/games/pairs/PairsPlay.svelte.test.ts
  - apps/web/src/routes/guide/GuideView.svelte
  - apps/web/src/routes/guide/GuideView.svelte.test.ts
  - apps/web/tests/guide.spec.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

A child or parent can turn off the phone's buzz on its own, as drawn in
the prototype (T-0331). Today the buzz follows the Sounds switch.

## Context

- Prototype: `#buzzrow`, `renderBuzz`, `buzz` and `canBuzz`.
- Site: `buzz` in `apps/web/src/lib/ui/haptics.ts` checks
  `sound.sounds`. The switches are kept under `SOUND_KEY` in
  `apps/web/src/lib/sound/settings.svelte.ts`.
- How to build it (the first implementer found the original paths too
  narrow, 2026-12-16): add `buzz` and `setBuzz` to `SoundSettings`
  and to `Sound` (`sound.svelte.ts`). `buzz()` in `haptics.ts`
  checks `sound.buzz` instead of `sound.sounds`, so its callers in
  `MatchStage.svelte` and `PacksView.svelte` don't change. The Guide
  reads and sets the switch through `getSoundPlayer()` in
  `player.ts`, loading it on mount as `SoundToggle.svelte` does.
- Every fake `Sound` built with `satisfies Sound` gains `buzz`:
  `sound-fakes.ts`, `MatchStage.svelte.test.ts`,
  `MatchStage.buzz.svelte.test.ts`, `Penalties.svelte.test.ts` and
  `PairsPlay.svelte.test.ts`. In `MatchStage.buzz.svelte.test.ts` the
  "Sounds off does not buzz" test becomes "Buzz off does not buzz".

## Motion rules (every site motion task)

- Match the approved prototype (`prototype/soccer-cards-prototype.html`,
  T-0331 and T-0332, approved by the tech lead on 2026-12-16 after the
  side-by-side videos). Timings and easings come from the Motion table in
  `docs/design/brand-kit.md`.
- Animate only `transform` and `opacity`. Nothing flashes more than three
  times a second. With `prefers-reduced-motion` every animation finishes at
  once and loops stop (`prefersStill()` in `motion.ts`).
- No new package and no third-party request. GSAP is already a dependency.
- A tap answers within 100ms, a celebration ends within 2s, and nothing
  blocks the next tap. Fast repeated taps never queue animations.
- Honest mechanics (child-safety skill): no streaks, no nudges, no
  animation that pushes a purchase.

## Acceptance criteria

- The Guide shows a "Buzz: on" switch (`role="switch"`,
  `aria-checked`) with "A short buzz when you open a pack, kick off or
  win.", on by default.
- Turning it off stops every buzz; Sounds no longer controls the buzz.
- The choice is kept on the device with the sound choices, and "Start
  again" clears it.
- Turning it on gives one short buzz.

## Edge cases

- A browser without `navigator.vibrate` (iPhone Safari) shows no switch.
- A saved file from before this task (no buzz field) reads as on.
- Unreadable storage: on.
- Changing Music or Sounds never erases the Buzz choice: saving merges the
  changed field into what is stored.

## Tests

- unit: `haptics.test.ts` and `settings.svelte.test.ts`: the new
  switch, the old saved file and unreadable storage.
- component: `GuideView.svelte.test.ts`: the switch shows only when
  vibrate exists and toggles its label.
- end-to-end: `tests/guide.spec.ts`: the choice survives a reload.

## Out of scope

- New buzz patterns.
