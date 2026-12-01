---
id: T-0274
title: Choose which commentary lines to say
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/commentary/**
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 2 (D5) sets how the two commentators choose what to
say. This task writes that choice as one pure module, with no sound and
no screen, so the match can ask it for the lines of each moment. A later
task plays them (T-0275) and wires them in (T-0276).

## Context

- Run after T-0269, which exports `CommentaryList` and `CommentaryLine`
  from `@soccer-cards/schema`. A lead line has a `level` (`calm`,
  `building`, `huge`); a second line has `tags` and a `kind`.
- Events: `kickoff`, `ball-won`, `shot`, `goal`, `save`, `wide`,
  `halftime`, `fulltime`, `pk-goal`, `pk-save`, `pk-miss`. The card
  match uses all but `ball-won` and `shot`, which wait for the live
  match.
- Tags on second lines: `any`, `first-goal`, `equaliser`, `late-goal`,
  `big-lead`, `second-miss`.
- Not every event has every level. `kickoff`, `halftime` and
  `ball-won` have no `huge` line.
- A moment in the card match: `Moment` in `packages/game/src/match.ts`
  (minute, side, outcome). Penalties: `Kick` (kicker, outcome).
- Randomness comes in as a function, like `createRandom` in
  `@soccer-cards/game`, so a test can fix it.
- Skills: `ts-style-guide`, `ts-testing`, `child-safety-privacy`.

## Acceptance criteria

- `chooseLines(list, call, memory, random)` returns the lead's line,
  and the second's line or nothing, for one call. `call` names the
  event, the minute, the score before and after, and which side it was
  for. `memory` is what has been said so far; the function returns the
  new memory and never changes the one it got.
- **Level**, for the lead:
  - `huge`: a goal, save or miss from minute 80 with the sides at most
    one goal apart; a goal that levels the match or puts a side ahead
    from minute 70; the deciding kick of a shoot-out; full time when
    the child has won.
  - `building`: anything from minute 45 with the sides at most one goal
    apart; any shoot-out kick that is not deciding; full time when the
    match is level.
  - `calm`: everything else, including kick-off.
  - When the event has no line at that level, the next level down, then
    the next level up.
- **The second commentator** answers every goal and every full time,
  and about one other call in three. Its line is for the same event.
  It uses the most fitting tag that has a line: `equaliser`,
  `late-goal` (minute 80 or later), `first-goal`, `second-miss` (the
  same side's second save or miss in a row), `big-lead`, then `any`.
- `big-lead` fits only when the child leads by 3 goals or more. It never
  fits when the AI leads.
- **No early repeats**: a clip is not chosen again until 6 others have
  been said, unless every line that fits was said in that time; then
  the one said longest ago is chosen.
- Never fails: an empty list or an event with no lines returns no line.

## Edge cases

- An event with lines at only one level.
- A tag with one line, asked for twice in a row: the second time falls
  back to `any`.
- The AI scores a goal that levels the match: `equaliser` still fits.
- Minute values past 90, and a score of 0–0 at full time.

## Tests

- unit: `apps/web/src/lib/commentary/choose.test.ts`: each level rule;
  the fallback level; each tag rule; `big-lead` never for the AI; the
  second answers every goal; about one in three other calls over many
  runs with a fixed seed; no repeat within 6 lines.
- property: `apps/web/src/lib/commentary/choose.property.test.ts`: for
  any list and any calls, a chosen line always matches the event and
  the speaker, and the memory given in is unchanged.

## Out of scope

- Playing a clip, the music dip and the Sounds switch (T-0275).
- The match and penalty screens and the text commentary (T-0276).
- `ball-won` and `shot` in the live match.
