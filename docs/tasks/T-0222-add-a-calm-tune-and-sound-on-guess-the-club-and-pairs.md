---
id: T-0222
title: Add a calm tune, and sound on Guess the Club and Pairs
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/tones.ts
  - apps/web/src/lib/sound/tones.test.ts
  - apps/web/src/lib/sound/sound.svelte.ts
  - apps/web/src/lib/sound/sound.svelte.test.ts
  - apps/web/src/routes/games/guess-the-club/GuessView.svelte
  - apps/web/src/routes/games/guess-the-club/GuessView.svelte.test.ts
  - apps/web/src/routes/games/pairs/PairsView.svelte
  - apps/web/src/routes/games/pairs/PairsView.svelte.test.ts
  - apps/web/src/routes/games/pairs/PairsPlay.svelte
  - apps/web/src/routes/games/pairs/PairsPlay.svelte.test.ts
  - apps/web/tests/pairs.spec.ts
dependencies:
  - T-0221
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 D3 gives the games one calm music loop and a soft chime for a
right answer and a low one for a wrong one. The card match has sound
(T-0221). This task adds the calm tune and puts sound on two games. T-0223
does the other two.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D1 to D3.
- `apps/web/src/lib/sound/tones.ts`: one `TUNE`, and the `right` and
  `wrong` sounds already exist.
- `apps/web/src/routes/match/MatchView.svelte` and `MatchStage.svelte`:
  how the card match calls `getSoundPlayer()`, `listen()` once on mount,
  places `SoundToggle` in the heading row, and wraps sound calls in effects
  with `untrack()` so the switches aren't tracked (T-0221 review F1).

## Acceptance criteria

- `tones.ts` has two named tunes, `match` (today's tune) and `calm`, both
  quieter than every sound and with every note inside the bar.
  `startMusic(name)` plays the named tune. The card match keeps the
  `match` tune.
- Guess the Club and Pairs each show the mute button in their heading row,
  call `listen()` once on mount, and play the `calm` tune while a round is
  on. The music stops when the round ends and when the child leaves.
- Guess the Club plays `right` for a right pick and `wrong` for a wrong
  one.
- Pairs plays `right` when a pair is found and `wrong` when two turned
  cards don't match. A finished board plays `goal`.
- Flipping Music or Sounds never replays a sound or restarts the music
  after the round ends.

- No inline `style` attribute: the site's Content Security Policy blocks
  it. Position the mute button with a class in the component's stylesheet,
  as the card match does.
- `tests/pairs.spec.ts`: the keyboard walk tabs past the mute button, which
  sits after "Change board", before reaching the first card.

## Edge cases

- A new round straight after one ends: one tune, not two.
- No Web Audio: the games work as before.

## Tests

- unit: `tones.test.ts` and `sound.svelte.test.ts`: both tunes, the named
  `startMusic`.
- component: `GuessView.svelte.test.ts`, `PairsView.svelte.test.ts` and
  `PairsPlay.svelte.test.ts`, with a fake sound player: music on during a
  round and off at its end and on leaving, the right, wrong and goal
  sounds. One test with the real `createSound` that flips both switches
  after a round ends and asserts nothing restarts.

## Out of scope

- Transfer Trail and Connections (T-0223), commentary lines, licensed files.
