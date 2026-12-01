---
id: T-0275
title: Load the commentary clips for the sound module
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/sound-files.ts
  - apps/web/src/lib/sound/sound-files.test.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 2 (D5, D7): the commentators speak through the sound
module. This first part loads the commentary list and its clips. T-0279
plays them. The first build of the whole came to 602 lines, so it was
split.

## Context

- Run after T-0277, which publishes `/api/v1/commentary.json` and the
  clips under `/api/v1/commentary/`.
- `sound-files.ts` loads `sounds.json` and fetches only listed MP3 files
  directly under `sounds/`. Follow the same guard for clips: only
  `commentary/<name>.mp3`.
- Skills: `sveltekit-web`, `ts-style-guide`, `ts-testing`,
  `child-safety-privacy`.

## Acceptance criteria

- `loadCommentary(fetchFile, decode)` in `sound-files.ts` reads
  `/api/v1/commentary.json` and each listed clip from the site's own
  address, and returns the decoded clips by line id.
- Only `commentary/<name>.mp3` is fetched.
- No request to any other host, and nothing is stored.

## Edge cases

- `commentary.json` missing, not ok, not JSON or the wrong shape: no
  clips, no error.
- An entry whose `uri` is not under `commentary/`: skipped.
- A clip that fails to fetch or decode: skipped, the others load.

## Tests

- unit: `apps/web/src/lib/sound/sound-files.test.ts`: only
  `commentary/<name>.mp3` is fetched; a bad list gives no clips; a
  failed clip is skipped.

## Out of scope

- Calling the loader from the sound module, `say` and `hush` (T-0279).
- Moving the audio types (T-0278).
