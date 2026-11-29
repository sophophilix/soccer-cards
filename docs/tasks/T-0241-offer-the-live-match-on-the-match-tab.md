---
id: T-0241
title: Offer the live match on the Match tab, with penalties and pay
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/match/+page.svelte
  - apps/web/src/routes/match/MatchView.svelte
  - apps/web/src/routes/match/MatchView.svelte.test.ts
  - apps/web/src/routes/match/LiveFlow.svelte
  - apps/web/src/routes/match/LiveFlow.svelte.test.ts
  - apps/web/src/routes/match/live-team.ts
  - apps/web/src/routes/match/live-team.test.ts
  - apps/web/tests/live-match.spec.ts
max_changed_lines: 400
dependencies:
  - T-0240
status: ready
---

## Goal

ADR 0014 D2, D6, D7 and D10 (build step 8): the child chooses "Card
match" or "Live match", picks 5 cards, plays, and is paid like a card
match win. This is the step that puts the live match on the site.

## Context

- `docs/decisions/0014-live-five-a-side-match.md`, D2, D6, D7 and D10.
- `prototype/soccer-cards-prototype.html`: `#modebar`, `#liveintro` and
  the result screen.
- `apps/web/src/routes/match/`: `MatchView.svelte`, `PickTeam.svelte`,
  `Penalties.svelte`, `team-picks.ts`.
- `packages/game/src/live/match.ts`: `liveMatchPay`.

## Acceptance criteria

- The Match tab shows two buttons, "Card match" and "Live match", with
  `aria-pressed`. Card match is first and stays as it is.
- Live match uses the existing line-up picker for 5 cards, one a
  goalkeeper. With no goalkeeper owned, the outfield card with the best
  `defence` goes in goal (D2).
- The computer's side comes from the chosen division by the current
  match's rule, cut to the best goalkeeper and four best outfield players.
- The intro shows the prototype's text and controls list, without the
  "rough try-out" line, and a Kick off button.
- A level full time goes to the existing penalty shoot-out (D6).
- A win pays `liveMatchPay` for the division, once. A loss pays nothing
  and takes nothing. Stopping mid-match pays nothing and costs nothing
  (D7).
- An end-to-end test plays a short seeded match with the keyboard and
  sees a result.

## Edge cases

- The child owns fewer than 5 cards: Live match explains why it can't
  start, as Card match does.
- A reload mid-match: the match is gone, no coins change.
- A double tap on the result: coins are paid once.

## Tests

- unit: `live-team.test.ts`: the goalkeeper rule, the computer's cut.
- component: `MatchView.svelte.test.ts` and `LiveFlow.svelte.test.ts`:
  the two modes, the intro, penalties on a draw, pay once, a loss pays
  nothing.
- end-to-end: `live-match.spec.ts`: a seeded keyboard match to a result.

## Out of scope

- Sound and music on the live match (ADR 0015 build step 5, a later
  brief).
- Retuning the division numbers.
