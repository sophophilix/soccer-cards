---
id: T-0353
title: Send the games back to the Play menu
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/pairs/PairsView.svelte
  - apps/web/src/routes/games/pairs/PairsView.svelte.test.ts
  - apps/web/src/routes/games/transfer-trail/TrailView.svelte
  - apps/web/src/routes/games/transfer-trail/TrailView.svelte.test.ts
  - apps/web/src/routes/games/connections/ConnectionsView.svelte
  - apps/web/src/routes/games/connections/ConnectionsView.svelte.test.ts
  - apps/web/src/routes/games/guess-the-club/GuessView.svelte
  - apps/web/src/routes/games/guess-the-club/GuessView.svelte.test.ts
  - apps/web/src/routes/games/training/TrainingView.svelte
  - apps/web/src/routes/games/training/TrainingView.svelte.test.ts
  - apps/web/src/routes/match/MatchView.svelte
  - apps/web/src/routes/match/MatchView.svelte.test.ts
  - apps/web/tests/guess-the-club.spec.ts
  - apps/web/tests/connections.spec.ts
  - apps/web/tests/transfer-trail.spec.ts
  - apps/web/tests/match.spec.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

With the T-0352 tabs, Match and the games all live under Play. Each game's
"Back to games" link, and a new one on the match, should say "Back to
Play" and return to the Play menu, as the approved drawing (T-0351) does.

## Context

- Depends on T-0352, which makes `/games` the Play menu. Build this after
  it merges.
- "Back to games" appears 13 times in the game views listed. Each links to
  `/games`.
- `MatchView.svelte` has no back link today. The drawing adds "Back to
  Play" on the match's pick-a-team screen only, not during play.
- Callers, all in this brief's paths: the views' unit tests and the specs
  listed, which find the link by its name.

## Acceptance criteria

- Every "Back to games" link in the game views reads "Back to Play" and
  still links to `/games`.
- The match's pick-a-team screen has a "Back to Play" link to `/games`,
  in the same style. It is not shown during a match or penalties.
- No other text changes.

## Edge cases

- The link at 320px and with 200% text zoom wraps but does not overflow.
- The link is reached by keyboard and has a visible focus ring.

## Tests

- unit: each view's test finds "Back to Play" with the `/games` href.
- unit: `MatchView.svelte.test.ts` shows the link on the pick screen and
  not during play.
- e2e: the three game specs and `match.spec.ts` use the new name.

## Out of scope

- The tab bar and the Play menu (T-0352).
