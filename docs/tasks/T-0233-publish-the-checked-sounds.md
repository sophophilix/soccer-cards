---
id: T-0233
title: Publish the checked sounds and their credits
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/src/soccer_cards_data/build.py
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/src/soccer_cards_data/loops.py
  - data/pipeline/tests/test_build.py
  - data/pipeline/tests/test_loops.py
  - data/pipeline/tests/test_sounds.py
  - data/pipeline/tests/test_published_api.py
  - data/api/v1/sounds.json
  - data/api/v1/sounds/**
  - data/api/v1/index.json
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 D4 and D6, and Amendment 1: the build downloads each sound T-0232,
T-0236 and T-0246 checked, cuts the listed loops, and publishes each file with
its credit, so the site can serve it from its own domain.

Start after T-0253 is merged. T-0245, T-0246 and T-0252 are merged.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D4 and D6.
- `data/pipeline/src/soccer_cards_data/build.py`: how photos and
  `credits.json` are written.
- `data/pipeline/src/soccer_cards_data/sounds.py` (T-0232).
- `packages/schema/schemas/v1/sounds.schema.json` (T-0231, T-0245).
- `data/pipeline/src/soccer_cards_data/loops.py` (T-0246): `cut_loop` returns
  only a size today.
- `data/pipeline/src/soccer_cards_data/validate.py` (T-0253), which checks what
  this task writes.

## Acceptance criteria

- The build downloads each kept sound from `upload.wikimedia.org` only,
  writes it to `data/api/v1/sounds/<slug>.mp3`, and lists it in
  `sounds.json` with its role, size and credit. A looped sound is cut with
  `loops.py` and written as the cut loop, with `changes` in its credit.
- `loops.py` gains a function that returns the cut loop's bytes. `cut_loop` keeps
  its signature and uses it. The build takes the byte cutter as a parameter, so
  `test_build.py` fakes it.
- `sounds.py` has a small table of credited names, keyed by the Commons file page.
  It holds only the two Jason Shaw tracks' pages, mapped to "Jason Shaw,
  audionautix.com". Every other author is the plain text from Commons. The
  published author never contains a link.
- `index.json` lists `sounds` after `players`, with its count.
- `sounds.json` passes `sounds.schema.json`, and `index.json` lists it.
- A downloaded file whose size differs from what Commons reported, or
  that doesn't start like an MP3, is refused.
- The published files total 2 MB or less.
- The task commits the five files the tech lead chose, built on the
  implementer's machine with `ffmpeg`.
- Running the build twice gives the same files.

## Edge cases

- A file removed from `sounds.toml`: its old file and entry are gone after
  the build.
- Only the data pipeline's own Wikidata drift changes player files: this
  task commits only the sound files, `sounds.json` and `index.json`.

## Tests

- unit: `test_build.py`: a sound written with its entry, a loop written with
  `changes`, a size mismatch refused, a removed sound dropped. The cutter is faked.
- unit: `test_published_api.py`: the published `sounds.json` passes its
  schema, each listed file exists with the listed size, and the total is
  under 2 MB.

## Out of scope

- The credits page and playing the sounds on the site (later web briefs).
