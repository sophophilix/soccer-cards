---
id: T-0261
title: Serve the published sound files from the site
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/lib/data/api-files.ts
  - apps/web/src/lib/data/api-files.test.ts
  - apps/web/vite.config.ts
  - apps/web/tests/data.spec.ts
dependencies: []
max_changed_lines: 120
status: ready
---

## Goal

After the 2026-11-30 deploy, `/api/v1/sounds.json` is live, but every file in
`/api/v1/sounds/` returns 404. The site falls back to tones, so the tech lead
"cant hear the new sound". The build copies only folders, `.json` and `.webp`
files from `data/api/v1` (`SERVED_EXTENSIONS` in `api-files.ts`), so it skips the
MP3s with a warning.

## Context

- `apps/web/src/lib/data/api-files.ts`: `SERVED_EXTENSIONS` and `isServedApiEntry`.
- `apps/web/vite.config.ts`: `copyApiEntry` and its "Skipped" warning.
- ADR 0015 D6: the site serves the sound from its own domain.
- `data/api/v1/sounds/` (T-0233, T-0254): the five `.mp3` files.

## Acceptance criteria

- `.mp3` files are copied into the build under `api/v1/`, as `.json` and `.webp` are.
  Nothing else new is served. HTML, scripts and hidden files stay refused.
- The build of `main` copies all five files in `data/api/v1/sounds/`, and no
  "Skipped" warning names an `.mp3`.
- On the built site, each URI listed in `/api/v1/sounds.json` answers 200 with the
  listed number of bytes.

## Edge cases

- `sound.MP3` in capitals, and `x.mp3.html`: not served.
- A hidden `.mp3` (`.x.mp3`): not served.

## Tests

- unit: `api-files.test.ts`: `.mp3` served; `.MP3`, `x.mp3.html` and `.x.mp3` refused.
- end-to-end: `data.spec.ts`: every URI in `sounds.json` answers 200 with its
  listed `bytes`.

## Out of scope

- Response headers and caching. Any change to the sound module.
