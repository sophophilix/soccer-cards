---
id: T-0323
title: Tidy the screenshot label and the service worker comment
component: web
kind: chore
agent: web-implementer
paths:
  - apps/web/static/manifest.webmanifest
  - apps/web/playwright.config.ts
dependencies: []
max_changed_lines: 20
status: ready
---

## Goal

Two one-line leftovers from the installable-app work, which the tech lead
asked to fix.

## Context

- T-0319 review F1: `static/screenshots/games.png` cuts off partway
  through the Training card, but its manifest `label` names Training as
  shown.
- T-0322 review F1: the comment above `serviceWorkers: 'block'` in
  `playwright.config.ts` says only `offline.spec.ts` lets the worker run.
  `tests/privacy/worker.spec.ts` does too.

## Acceptance criteria

- The games screenshot's `label` names only the games fully in view:
  Pairs, Transfer Trail, Connections and Guess the Club. It still says
  in plain words what the screen is.
- The comment names both specs that allow the worker, or says "the specs
  that set `serviceWorkers: 'allow'`", so it doesn't go stale again.
- `tests/install.spec.ts` still passes (it checks each screenshot has a
  label).

## Tests

- None new. No behaviour changes. `tests/install.spec.ts` covers the label
  being present.

## Out of scope

- Re-rendering the screenshots.
- Any other manifest field or Playwright setting.
