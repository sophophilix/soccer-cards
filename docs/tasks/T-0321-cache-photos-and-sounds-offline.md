---
id: T-0321
title: Keep the photos and sounds a player has seen for offline play
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/service-worker/**
  - apps/web/tests/offline.spec.ts
dependencies:
  - T-0315
max_changed_lines: 250
status: ready
---

## Goal

After T-0315 the game works offline, but every card shows the drawn
avatar. A photo, a career and a sound the player has already seen online
should still be there offline.

## Context

- `docs/tasks/T-0315-play-offline.md` and the worker it added in
  `apps/web/src/service-worker/`.
- The API: about 1.3 MB of per-player JSON, 9 MB of photos and 2 MB of
  sound and commentary. Too much to fetch ahead of time on a child's
  mobile data, so only what the game asks for is kept.

## Acceptance criteria

- Cache first, into a second cache named after the version:
  `/api/v1/players/*`, `/api/v1/photos/*`, `/api/v1/sounds/*` and
  `/api/v1/commentary/*`, as the game asks for them.
- The cache holds at most `RUNTIME_CACHE_MAX_ENTRIES` entries and drops the
  oldest first, after every write.
- A photo fetched online is served from the cache offline. A photo never
  fetched is not in the cache.
- The second cache is deleted on the next version's activation, like the
  first.

## Edge cases

- Storage is full: the cache write fails quietly, and the response still
  reaches the page.
- A `Range` request for sound passes to the network, never answered with a
  whole cached body and a 200.
- A response that isn't a 200 (a 404, a redirect, an opaque response) is
  not cached.

## Tests

- unit: in `src/service-worker/`: which path goes to the run-time cache,
  the eviction order at the cap, and that a non-200 isn't kept.
- end-to-end: `tests/offline.spec.ts`: a photo fetched online shows
  offline, and one never fetched isn't served from the cache.

## Out of scope

- Fetching photos ahead of time.
- Any change to the precache or the update rules from T-0315.
