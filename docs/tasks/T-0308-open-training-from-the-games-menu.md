---
id: T-0308
title: Open the training ground from the Games menu
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/GamesMenu.svelte
  - apps/web/src/routes/games/GamesMenu.svelte.test.ts
  - apps/web/src/routes/games/training/TrainingView.svelte
  - apps/web/src/routes/games/training/TrainingResult.svelte
  - apps/web/tests/training.spec.ts
  - apps/web/tests/games.spec.ts
  - apps/web/tests/a11y/games.spec.ts
dependencies:
  - T-0299
max_changed_lines: 300
status: ready
---

## Goal

This task opens the training ground to children: Training joins the Games
menu, and the whole journey is checked end to end and for accessibility.

## Context

- `GamesMenu.svelte` lists the games in `GAMES`.
- `tests/games.spec.ts` checks every game button's layout and expects four
  games. There are five after this task.
- `tests/a11y/games.spec.ts` runs axe on each game, in light and dark.
- The card art on the training card screen needs `data-art` on its
  wrapper, as other games do, or axe reads its colours as text contrast.

## Acceptance criteria

- The Games menu shows Training with a one-line description, and opens
  `/games/training`.
- `tests/games.spec.ts` expects five games.
- `TrainingView.svelte`: the card screen's card art has `data-art`.
- `TrainingResult.svelte`: the result's training bar is visible. In the
  centred result box it collapses to a sliver today, because nothing gives
  it a width. Give it the prototype's `width: 100%; max-width: 320px`.

## Edge cases

- With no favourites, the training list says how to make one and links to
  Cards.

## Tests

- component: the Games menu offers Training with its line.
- e2e: from the Games menu, train a favourite with juggling and see the
  result. A card 9 points into its bar goes up a level, and Cards then
  shows its bonus on the back (T-0304 review F1).
- e2e: the result's bar is at least 200 px wide on a phone screen.
- a11y: the training list, the card screen and the juggling round pass
  the axe checks, in light and dark.

Amended 2026-12-10: the lead saw the collapsed result bar in a browser
(WebKit and Chromium, light and dark) before opening the page.

## Out of scope

- The other sessions.
