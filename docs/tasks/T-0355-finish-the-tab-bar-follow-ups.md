---
id: T-0355
title: Say Go to Shop on the 404 page and check the bar clears the page
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/+error.svelte
  - apps/web/tests/home.spec.ts
  - apps/web/tests/a11y/tap-targets.spec.ts
  - apps/web/tests/privacy/requests.spec.ts
  - apps/web/tests/tab-bar-clearance.spec.ts
dependencies: []
max_changed_lines: 200
status: ready
---

## Goal

Two follow-ups from the T-0352 review (findings F2 and F3). The 404 page
still says "Go to Packs" now that the tab is called Shop. And nothing
checks that the fixed bottom tab bar leaves the page, the toast and the
live match's controls visible.

## Context

- Depends on T-0352 (#618), which puts the bar at the bottom on phones.
  Build this after it merges.
- `apps/web/src/routes/+error.svelte` line 15: `Go to Packs`, linking to
  `/packs`.
- Callers of the link name, all in this brief's paths: `home.spec.ts`
  line 33, `a11y/tap-targets.spec.ts` lines 31 and 57, and
  `privacy/requests.spec.ts` line 40.
- T-0352 pads `body` by the bar's height, and lifts the toast above it,
  in `apps/web/src/routes/+layout.svelte`.

## Acceptance criteria

- The 404 page's link reads "Go to Shop" and still links to `/packs`.
- At 360px wide, on `/packs`, `/cards`, `/guide` and `/match` during
  play, the last control on the page can be scrolled fully above the tab
  bar, and no part of the match's touch controls sits under the bar.
- A toast shown at 360px sits fully above the bar.

## Edge cases

- 320px wide, and 200% text zoom on `/guide`.
- The match controls in landscape at 740 × 360.

## Tests

- e2e: the four specs listed use "Go to Shop".
- e2e: a new `tab-bar-clearance.spec.ts` checks the criteria above by
  comparing bounding boxes with the bar's top edge.

## Out of scope

- The tab bar itself, and the Me tab (T-0354).
