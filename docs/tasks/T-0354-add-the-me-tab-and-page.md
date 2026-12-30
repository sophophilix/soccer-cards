---
id: T-0354
title: Add the Me tab and its placeholder page
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/ui/TabBar.svelte
  - apps/web/src/lib/ui/TabBar.svelte.test.ts
  - apps/web/src/lib/ui/view-transition.ts
  - apps/web/src/lib/ui/view-transition.test.ts
  - apps/web/src/routes/me/**
  - apps/web/tests/views.spec.ts
  - apps/web/tests/a11y/home.spec.ts
  - apps/web/tests/a11y/tap-targets.spec.ts
  - apps/web/tests/games.spec.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

ADR 0010 D7's fifth tab, **Me**, will hold the child's character and
trophy cabinet. Neither exists yet. This task adds the tab and a
placeholder page, as drawn in T-0351 (approved by the tech lead on
2026-12-30).

## Context

- Depends on T-0352, which builds the tab bar with Shop, Cards, Play and
  Guide. Build this after it merges.
- The approved drawing: `prototype/soccer-cards-prototype.html`, `#view-me`
  (the silhouette SVG and the three-shelf cabinet) and its tab icon.
- `TabBar.svelte` `VIEWS` and `view-transition.ts` `TAB_PATHS`: Me goes
  between Play and Guide in both.
- `child-safety-privacy`: no name field, no input, nothing stored.

## Acceptance criteria

- The tab bar reads Shop, Cards, Play, Me and Guide. Me links to `/me`.
- `/me` has the `<h1>` and `<title>` "Me". It shows the drawn player
  silhouette in the kit colour tokens, the line "Your player is coming
  soon" and an empty trophy cabinet of three shelves.
- The page has no input of any kind and stores nothing.
- `/me` is prerendered like the other views and works offline.

## Edge cases

- Five tabs at 320px and at 200% text zoom: the labels don't overlap.
- Both themes and reduced motion.

## Tests

- unit: `TabBar.svelte.test.ts` checks five tabs and the Me link.
- unit: `view-transition.test.ts` checks `/me` in the order.
- e2e: `views.spec.ts` checks the Me content, no input, and an offline
  reload.
- e2e: `a11y/home.spec.ts` runs the axe scan on `/me`.
  `a11y/tap-targets.spec.ts` checks five 48px tabs at 360px.
- e2e: `games.spec.ts` line 53 (`four tabs fit`, @engines) expects five
  tabs, Shop, Cards, Play, Me and Guide, with no sideways scroll.

## Out of scope

- The character, the clothes and the trophies themselves.
- The animal mascot and nickname (feature list P10, not decided).
