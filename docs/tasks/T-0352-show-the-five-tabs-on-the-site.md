---
id: T-0352
title: Show the Shop, Cards, Play, Me and Guide tabs on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/ui/TabBar.svelte
  - apps/web/src/lib/ui/TabBar.svelte.test.ts
  - apps/web/src/lib/ui/view-transition.ts
  - apps/web/src/lib/ui/view-transition.test.ts
  - apps/web/src/routes/+layout.svelte
  - apps/web/src/routes/page.svelte.test.ts
  - apps/web/src/routes/packs/+page.svelte
  - apps/web/src/routes/packs/PacksView.svelte
  - apps/web/src/routes/packs/PacksView.svelte.test.ts
  - apps/web/src/routes/games/+page.svelte
  - apps/web/src/routes/games/GamesMenu.svelte
  - apps/web/src/routes/games/GamesMenu.svelte.test.ts
  - apps/web/src/routes/me/**
  - apps/web/tests/views.spec.ts
  - apps/web/tests/games.spec.ts
  - apps/web/tests/tap-motion.spec.ts
  - apps/web/tests/home.spec.ts
  - apps/web/tests/install-hint.spec.ts
  - apps/web/tests/screen-transitions.spec.ts
  - apps/web/tests/privacy/headers.spec.ts
  - apps/web/tests/a11y/tap-targets.spec.ts
  - apps/web/tests/a11y/home.spec.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0010 D7 gives the site five tabs: **Shop**, **Cards**, **Play**,
**Me** and **Guide**. The tech lead approved the drawing in T-0351
(#616, 2026-12-30). This task builds the tab bar, the Play menu and the Me
placeholder from that drawing.

The web addresses stay as they are, so installed copies and the offline
cache keep working: Shop is `/packs`, Play is `/games` and holds `/match`,
and Me is a new `/me`.

## Context

- The approved drawing: `prototype/soccer-cards-prototype.html` (the
  `nav.tabs`, `TAB_OF`, `#view-me`, the Play menu) and the tab rows in
  `docs/design/brand-kit.md`.
- `apps/web/src/lib/ui/TabBar.svelte`: `VIEWS` lists Packs, Match, Games,
  Cards and Guide. `isCurrent` marks a tab on its own path and below it.
- `apps/web/src/lib/ui/view-transition.ts`: `TAB_PATHS` must stay in the
  same order as the tabs, for the slide direction.
- `apps/web/src/routes/games/GamesMenu.svelte`: the menu of game links. It
  becomes the Play menu.
- Each view's `<h1 class="sr-only">` and `<title>` name the view. Specs
  read them.
- Callers of the tab names, every one in this brief's paths: the specs
  listed, `TabBar.svelte.test.ts`, `GamesMenu.svelte.test.ts`,
  `PacksView.svelte.test.ts` and `page.svelte.test.ts`.
- `child-safety-privacy`: the Me page has no name field and no input.

## Acceptance criteria

- The tab bar reads Shop, Cards, Play, Me and Guide, in that order, linking
  to `/packs`, `/cards`, `/games`, `/me` and `/guide`. `TAB_PATHS` follows
  that order.
- Play is the current tab on `/games`, anything under it, and on `/match`.
  Shop is the current tab on `/` and on `/packs`.
- The Shop view's `<h1>` and `<title>` say "Shop". The Play view's say
  "Play". The Play menu lists Match first, then Training, Pairs, Transfer
  Trail, Connections and Guess the Club, in the `gamebtn` style.
- `/me` shows the drawn player silhouette from the prototype, the line
  "Your player is coming soon" and an empty trophy cabinet of three
  shelves. It is prerendered like the other views and works offline.
- Up to 767px wide the bar is fixed to the bottom of the screen inside the
  safe area (`env(safe-area-inset-bottom)`), each tab at least 48px tall,
  with an icon above its label. The page content and the toast clear the
  bar. From 768px wide the bar stays at the top, as today. The pill and
  the view slide work in both layouts.
- The active tab is marked by more than colour, and has
  `aria-current="page"`.
- Every colour, size and easing comes from the brand kit tokens.

## Edge cases

- 320px wide and 200% text zoom: the labels don't overlap. They may drop
  to the icon, with the label kept as the accessible name.
- Both themes, and reduced motion (no pill slide, no view slide).
- The live match's touch controls are not covered by the bottom bar.
- The on-screen keyboard is never shown, because there is no input.

## Tests

- unit: `TabBar.svelte.test.ts` checks the five names, the links, the
  current tab on `/`, `/match` and `/games/pairs`, and `aria-current`.
- unit: `view-transition.test.ts` checks the new order and `/me`.
- unit: `GamesMenu.svelte.test.ts` checks that Match comes first.
- e2e: `views.spec.ts` visits each tab by name, including Me. The other
  specs listed take the new names and headings.
- e2e: `a11y/home.spec.ts` runs the axe scan on `/me`.
  `a11y/tap-targets.spec.ts` checks the bottom bar's 48px tabs at 360px.

## Out of scope

- The game views' "Back to games" links (T-0353).
- The character, the trophies, the shop's odds and team packs.
- The animal mascot and nickname (feature list P10, not decided).
- Changing any web address.
