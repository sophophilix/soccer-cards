---
id: T-0322
title: Check the one-origin rule with the service worker on
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/tests/privacy/worker.spec.ts
dependencies:
  - T-0321
max_changed_lines: 120
status: ready
---

## Goal

T-0315 blocked service workers in every end-to-end spec except the offline
one, because specs that fake responses with `page.route` can't see what a
worker answers. So the privacy specs no longer run with the worker the
real site has, and no test checks the worker's own requests (T-0315 review
round 2, F3).

## Context

- `apps/web/tests/privacy/journeys.spec.ts`: the one-origin, no-cookie and
  no-CSP-violation journey. It fakes the card set with `page.route`, so it
  can't run with the worker on.
- `apps/web/tests/offline.spec.ts`: how a spec turns the worker back on
  (`test.use({ serviceWorkers: 'allow' })`) and waits for it.
- `apps/web/src/service-worker/`: the worker from T-0315 and T-0321.
- AGENTS.md rule 7: no request to a third-party host from the running site.

## Acceptance criteria

- A new spec runs with the worker allowed and the real API files, with no
  `page.route` fakes.
- It records every request's origin on the page and on the context
  (`context.on('request')` also sees requests the worker makes), visits
  `/`, `/packs` (opens a pack), `/cards`, `/games` and `/match`, and
  checks every origin is the site's own.
- It checks the browser holds no cookie and the console shows no CSP
  violation.
- It checks the worker installed (a registration exists and is active),
  so the spec can't pass with the worker silently missing.

## Edge cases

- The worker installs after the first page load: the spec waits for it to
  be ready before the journey, and reloads once so the worker controls the
  page.

## Tests

- end-to-end: `tests/privacy/worker.spec.ts`, as above.

## Out of scope

- Any change to the worker or to the other privacy specs.
