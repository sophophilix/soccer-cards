---
id: T-0276
title: Speak and show commentary in the card match and penalties
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/match/**
dependencies: []
max_changed_lines: 350
status: ready
---

## Goal

This task brings the commentators into the card match and the
shoot-out. Each moment gets its spoken lines, and the text commentary
shows them too, marked with who said them, so a deaf child misses
nothing (ADR 0015 D5, D7).

## Context

- Run after T-0274 (`chooseLines` in `apps/web/src/lib/commentary/`)
  and T-0279 (`sound.say` and `sound.hush`).
- `MatchStage.svelte` reveals one moment every 2.2 seconds, plays the
  whistle at kick-off and full time, and has Skip. `Penalties.svelte`
  plays a kick sound for each kick. `commentary.ts` writes each
  moment's and kick's text line.
- The commentary list reaches the screen from the build's data, like
  the players; it is not fetched by the screen.
- Skills: `sveltekit-web`, `ts-style-guide`, `ts-testing`,
  `child-safety-privacy`.

## Acceptance criteria

- **Kick-off**: after the whistle, the kick-off lines.
- **Each moment**: when it is shown, the lines for its outcome (`goal`,
  `save` or `wide`), with the minute and the score. A goal cuts in.
- **Half time**: before the first moment after minute 45, the half time
  lines.
- **Full time**: after the whistle, the full time lines, chosen from
  the final score and who won.
- **Penalties**: each kick gets `pk-goal`, `pk-save` or `pk-miss`
  lines. A goal cuts in.
- **Skip** and leaving the screen hush the commentary. Skip then says
  the full time lines.
- **Text**: under each moment's or kick's text line, each spoken line,
  starting "Commentator:" for the lead or "Second commentator:" for the
  second. Kick-off, half time and full time lines show in the same
  list. The lines show whether Sounds is on or off, so the words are
  the same for every child.
- The same seed gives the same lines, so a replay or a test is steady.

## Edge cases

- No commentary list in the build: the match plays as today, with no
  spoken lines and no extra text.
- Reduced motion, where moments come every 150 ms: the text still shows
  every chosen line; the sound module drops what it cannot say.
- A match with no moments: kick-off and full time only.
- A shoot-out that follows a level match: full time lines first, then
  the kicks.

## Tests

- component: `apps/web/src/routes/match/MatchStage.svelte.test.ts`:
  kick-off, a moment and full time each call `say` with lines for their
  event; a goal cuts in; Skip calls `hush`; the text shows each line
  with its speaker; no list, no extra text.
- component: `apps/web/src/routes/match/Penalties.svelte.test.ts`: each
  kick says the lines for its outcome.
- unit: `apps/web/src/routes/match/commentary.test.ts`: the speaker
  labels.

## Out of scope

- The live match (ADR 0014) and the `ball-won` and `shot` lines.
- Choosing lines (T-0274) and playing clips (T-0275, T-0279).
- Spoken player names and a build-up before kick-off.
