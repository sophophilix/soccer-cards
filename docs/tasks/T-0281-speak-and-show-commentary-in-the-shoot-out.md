---
id: T-0281
title: Speak and show commentary in the shoot-out
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/match/MatchStage.svelte
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/Penalties.svelte
  - apps/web/src/routes/match/Penalties.svelte.test.ts
  - apps/web/src/routes/match/commentary.ts
  - apps/web/src/routes/match/commentary.test.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

This task brings the commentators into the penalty shoot-out, as T-0276
did for the card match. Each kick gets its spoken lines, and the text
shows them with who said them (ADR 0015 D5, D7).

## Context

- Run after T-0276. It passes `commentary` and `commentarySeed` to
  `MatchStage.svelte` only; `Penalties.svelte` takes `shootOut`, `sound`
  and `onPick` and never sees the list.
- `MatchStage.svelte` builds the text log: it maps `shootOut.kicks`
  through `kickLine(kick)` with `said: []`, and its `said` snippet
  already renders the speaker labels. Fill `said` there; don't add a
  second kick list in `Penalties`.
- Choose the kick lines in `commentary.ts`, for example a
  `kickSpeech(list, kicks, random)` beside `commentaryScript`, seeded
  the same way. Say them where the kick sound plays, after
  `sound.play('kick')`.
- A kick is **deciding** when the shoot-out is over after it.
- `MatchStage.svelte` is at 343 lines and the lint limit is 400: keep
  the logic in `commentary.ts` and the screen wiring short.
- `MatchStage` already hushes on leaving the screen; `Penalties` needs
  no hush of its own.
- `chooseLines` (`apps/web/src/lib/commentary/`) picks the lines;
  `sound.say` and `sound.hush` say them. The second commentator answers
  a shoot-out goal about one time in three (tech lead, 2026-12-02:
  "keep it one in three for penalties").
- Skills: `sveltekit-web`, `ts-style-guide`, `ts-testing`,
  `child-safety-privacy`.

## Acceptance criteria

- Each kick gets `pk-goal`, `pk-save` or `pk-miss` lines, said after
  the kick sound. A goal cuts in.
- The deciding kick is marked as deciding when lines are chosen.
- Under each kick's text line, each spoken line, starting
  "Commentator:" or "Second commentator:", shown whether Sounds is on
  or off.
- The same seed gives the same lines.

## Edge cases

- No commentary list in the build: the shoot-out plays as today, with
  no spoken lines and no extra text.
- Reduced motion: the text still shows every chosen line.
- Sudden death kicks after the first five each get their lines.

## Tests

- unit: `apps/web/src/routes/match/commentary.test.ts`: kick lines per
  outcome, the deciding flag, same seed same lines.
- component: `Penalties.svelte.test.ts` or `MatchStage.svelte.test.ts`:
  each kick says the lines for its outcome; a goal cuts in; the text
  shows each line with its speaker; no list, no extra text.

## Out of scope

- The card match's lines (T-0276).
- Choosing lines and playing clips.
