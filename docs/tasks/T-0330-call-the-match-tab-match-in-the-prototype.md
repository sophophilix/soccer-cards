---
id: T-0330
title: Call the match Match, not Battle, in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
dependencies: []
max_changed_lines: 60
status: ready
---

## Goal

The prototype's tab bar says "Battle", while the site has said "Match"
since the screen was built (#115, #187). The tech lead decided on
2026-12-15: "please keep it as Match and not battle". The prototype is the
approved look, so it must use the site's word.

## Context

- `prototype/soccer-cards-prototype.html`: the tab button
  (`data-go="battle"`, around line 522), the locked state
  (`<h2>Battle is locked</h2>`, around line 618) and any other text a
  player sees: headings, buttons, `aria-label`s, `title`s, announcer and
  status strings built in the script.
- `apps/web/src/routes/match/MatchView.svelte` and the locked state there,
  for the wording the site uses.

## Acceptance criteria

- No player-visible text in the prototype says "Battle" or "battle". This
  covers rendered text, `aria-label`s, `title`s and strings the script
  writes to the page.
- The tab reads "Match". The locked heading reads as the site's does.
- Internal names (`data-go="battle"`, `view-battle`, `renderBattle`, CSS
  comments, the localStorage key) stay as they are, so nothing else breaks.

## Edge cases

- Strings put together in script, for example `'Battle ' + n`.
- A saved state from an older prototype still opens on the same tab.

## Tests

The prototype has no test suite. The lead greps the rendered text for
"battle", ignoring case, and opens the prototype at 360px to check the tab
and the locked state.

## Out of scope

- The new tab bar (ADR 0010 D7), which is a separate task.
- Anything under `apps/`.
