---
id: T-0315
title: Keep the game playable offline after the first visit
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/service-worker.ts
  - apps/web/src/service-worker/**
  - apps/web/tests/offline.spec.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

An installed app that shows the dinosaur page with no signal doesn't feel
like an app. After one visit, the game opens, opens packs, shows the
collection, trains and plays a match with no connection.

## Context

- `.claude/skills/sveltekit-web/SKILL.md`, "Offline and installable": what
  to cache, when a new version takes over, and that the service worker has
  its own `tsconfig.json`. Read SvelteKit's service worker docs through the
  Svelte MCP server (`$service-worker`: `build`, `files`, `prerendered`,
  `version`).
- ADR 0008: the player API files can be kept for offline play.
- `apps/web/vite.config.ts`: the API files (`data/api/v1`) are copied into
  the build after SvelteKit's adapter runs, so `$service-worker`'s `files`
  does not list them.
- The API is about 13 MB: about 500 KB of top-level JSON, 1.3 MB of
  per-player JSON, 9 MB of photos, 2 MB of sound and commentary.
- `apps/web/src/lib/cards/CardFront.svelte`: a card with no photo draws an
  avatar.

### What to cache

- On install, into a cache named after `version`: `build`, `files`,
  `prerendered`, and the top-level API JSON the game loads on start
  (`index.json`, `players.json`, `clubs.json`, `credits.json`,
  `sounds.json`, `commentary.json`). Not the photos, the per-player JSON or
  the sounds: 13 MB on a child's mobile data is too much.
- At run time, cache first, into a second cache: `/api/v1/players/*`,
  `/api/v1/photos/*`, `/api/v1/sounds/*`, `/api/v1/commentary/*`, as the
  game asks for them. Cap it at a fixed number of entries and drop the
  oldest first. Name the cap as a constant.
- A page navigation that misses the network gets the cached prerendered
  page, and `404.html` when there is none.
- Only same-origin `GET` requests. Everything else passes through untouched.

### Updates

- A new version never takes over a page that is open. No `skipWaiting`,
  no `clients.claim`. It activates on the next launch, so a pack opening
  or a match is never cut off.
- On activate, delete every cache this worker didn't create, by name.

## Acceptance criteria

- After one visit, with the browser offline, `/`, `/packs`, `/cards`,
  `/games` and `/match` load and show their content.
- Offline, a pack opens and its cards show, with the drawn avatar where a
  photo was never fetched.
- A photo fetched online is served from the cache offline.
- The run-time cache never holds more than the cap.
- A second deploy's worker waits while a page is open, and its activation
  deletes the first worker's caches.
- Cross-origin and non-`GET` requests are not cached.
- No request goes to another host, and the CSP is unchanged (the privacy
  tests still pass).

## Edge cases

- The precache fetch of one file fails: the install fails as a whole, and
  the old worker keeps serving.
- Storage is full: a run-time cache write fails quietly, and the response
  still reaches the page.
- A `Range` request for sound: pass it to the network or answer it
  correctly, never with a whole cached body and a 200.
- The browser has no service worker support: the site works as today.

## Tests

- unit: the cache-routing and eviction logic as pure functions in
  `src/service-worker/` (which request goes to which cache, the cap).
- end-to-end: `tests/offline.spec.ts`: visit, wait for the worker to be
  ready, go offline with `context.setOffline(true)`, and check each page
  and a pack opening.

## Out of scope

- Any "you're offline" or "update ready" message to the player.
- Downloading every photo ahead of time.
- The manifest and icons (T-0314).
- Response headers. If `service-worker.js` needs a cache header, say so in
  the report and the lead writes a brief.
