---
id: T-0249
title: Play music on every screen from the first tap
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/+layout.svelte
  - apps/web/src/routes/layout.svelte.test.ts
  - apps/web/src/routes/match/MatchView.svelte
  - apps/web/src/routes/match/MatchView.svelte.test.ts
  - apps/web/src/routes/games/**
  - apps/web/src/lib/sound/SoundToggle.svelte
  - apps/web/src/lib/sound/SoundToggle.svelte.test.ts
  - apps/web/tests/sound.spec.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 1, D1 and D2: music starts on the child's first tap on any
screen, carries on across screens, and the mute button is in the same place on
every screen.

Start after T-0248 is merged.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1, D1 to D3.
- `apps/web/src/routes/+layout.svelte`. Each screen's `sound.listen()` call
  (`MatchView`, `PairsView`, `GuessView`, `TrailView`, `ConnectionsView`).
- `apps/web/src/lib/sound/SoundToggle.svelte`.

## Acceptance criteria

- The root layout calls `listen()` once, shows `SoundToggle` once, and plays
  `calm` music on screens that ask for nothing else.
- Match screens play `match`, and game screens play `calm`. Going back to a menu
  returns to `calm` with a level fade, not a restart.
- No screen calls `listen()` itself, and no screen shows its own toggle.
- Prerendered pages still render with no `window` access on the server.

## Edge cases

- The first tap is on the toggle itself: the switch changes and nothing plays twice.
- Music was switched off on an earlier visit: nothing plays on any screen.
- Moving from a match to the cards tab: `calm`, faded.

## Tests

- component: `layout.svelte.test.ts`: one toggle, one `listen` call.
- component: `MatchView.svelte.test.ts` and the games' view tests: no toggle and
  no `listen` of their own.
- end-to-end: `sound.spec.ts`: no request for `sounds.json` before the first tap;
  one after a tap on the home screen; none again after moving to Match.

## Out of scope

- Crowd and effects on the matches (T-0250). Fades themselves (T-0248).
