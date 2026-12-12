---
id: T-0315
title: Keep the game playable offline after the first visit
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/service-worker/**
  - apps/web/tsconfig.json
  - apps/web/playwright.config.ts
  - apps/web/tests/offline.spec.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

An installed app that shows the dinosaur page with no signal doesn't feel
like an app. After one visit, the game opens, opens packs, shows the
collection, trains and plays a match with no connection.

The run-time cache of photos, per-player JSON and sounds is T-0321. This
task caches the app shell and the top-level JSON, which is enough for every
screen to work, with the drawn avatar in place of a photo.

## Context

- `.claude/skills/sveltekit-web/SKILL.md`, "Offline and installable": what
  to cache, when a new version takes over, and that the service worker has
  its own `tsconfig.json`. Read SvelteKit 3's service worker docs through the
  Svelte MCP server: `$app/manifest`, `$app/env` (`version`) and
  `$app/service-worker`. The worker lives in `src/service-worker/`, which
  `apps/web/tsconfig.json` must exclude, as SvelteKit 3 requires.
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
- A page navigation that misses the network gets the cached prerendered
  page, and `404.html` when there is none.
- Only same-origin `GET` requests. Everything else passes through untouched.

### Updates

- A new version never takes over a page that is open. No `skipWaiting`,
  no `clients.claim`. It activates on the next launch, so a pack opening
  or a match is never cut off.
- On activate, delete every cache this worker didn't create, by name.

## Acceptance criteria

- The rest of the end-to-end suite still passes in CI. Specs that fake
  responses with `page.route` can't see requests a service worker answers,
  so `playwright.config.ts` sets `serviceWorkers: 'block'` for every
  project, and `tests/offline.spec.ts` turns it back on with
  `test.use({ serviceWorkers: 'allow' })`. If a failure turns out to be the
  worker's fault and not the test's, fix the worker.

- After one visit, with the browser offline, `/`, `/packs`, `/cards`,
  `/games` and `/match` load and show their content.
- Offline, a pack opens and its cards show, with the drawn avatar where a
  photo was never fetched.
- A second deploy's worker waits while a page is open, and its activation
  deletes the first worker's caches.
- Cross-origin and non-`GET` requests are not cached.
- No request goes to another host, and the CSP is unchanged (the privacy
  tests still pass).

## Edge cases

- The precache fetch of one file fails: the install fails as a whole, and
  the old worker keeps serving.
- A `Range` request for sound: pass it to the network or answer it
  correctly, never with a whole cached body and a 200.
- The browser has no service worker support: the site works as today.

## Tests

- unit: the cache-routing logic as pure functions in
  `src/service-worker/` (which request is precached, passed through or
  answered from the cache, and which cache names are stale).
- end-to-end: `tests/offline.spec.ts`: visit, wait for the worker to be
  ready, go offline with `context.setOffline(true)`, and check each page
  and a pack opening.

## Out of scope

- Any "you're offline" or "update ready" message to the player.
- Caching photos, per-player JSON and sounds at run time (T-0321).
- Downloading every photo ahead of time.
- The manifest and icons (T-0314).
- Response headers. If `service-worker.js` needs a cache header, say so in
  the report and the lead writes a brief.
