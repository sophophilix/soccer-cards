---
id: T-0232
title: Check the licence of sound files from Wikimedia Commons
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/grades/sounds.toml
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/src/soccer_cards_data/grades.py
  - data/pipeline/tests/test_sounds.py
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/fixtures/**
dependencies:
  - T-0231
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 D4: every sound comes through a licence check, as photos do. This
task adds a hand-kept list of Commons sound files and checks each one. It
also finds the first shortlist of real crowd sounds and music, so the tech
lead can listen before anything is published. T-0233 publishes the files.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D4, D5 and D6.
- `data/pipeline/src/soccer_cards_data/commons.py`: the photo licence check
  (`check_photo`, `decide`, `license_code`, `plain_author`). Reuse it.
- `data/pipeline/grades/photos.toml`: the shape of a hand-kept list.
- `packages/schema/schemas/v1/sounds.schema.json` (T-0231): the roles and
  the licence codes allowed.

## Acceptance criteria

- `grades/sounds.toml` holds one entry per sound: the role, the Commons
  file name, a short reason, and the date it was checked.
- `grades.py` loads the list and refuses an unknown role, a file name that
  isn't an `.mp3`, a missing reason, a bad date and two entries with one
  file name, each with a message naming the entry.
- `sounds.py` asks Commons for each file's licence, author and size through
  the existing polite client. It keeps a file only when its licence is
  `CC0-1.0`, `CC-PDM-1.0` or `CC-BY-*`. Share-alike and anything else is
  refused with the reason.
- A file over 600 KB is refused. All kept files together over 2 MB is
  refused (D6).
- A file whose page says it is a recording of a child is refused (D4).
- The list starts with the `.mp3` files the agent found on Commons that
  pass the check. None is commercial or game-soundtrack music. The report
  lists each with its Commons link, so the tech lead can listen. Commons
  has few football sounds as `.mp3`, so the fuller set (more crowd, a goal
  roar, a whistle, a real kick) comes from Commons' own MP3 copies in
  T-0236 (tech lead, 2026-11-30: "Use Commons' MP3 copies").

## Edge cases

- Commons answers without a licence or an author: the file is refused,
  never published without a credit.
- A CC BY file with an author written in HTML: the credit uses the plain
  text, as photos do.
- Commons can't be reached: the check fails with a clear message, it does
  not skip the file.

## Tests

- unit: `test_grades.py`: loading the list and each refusal.
- unit: `test_sounds.py`, with recorded Commons replies in `fixtures/`: a
  CC0 file kept, a CC BY file kept with its credit, a share-alike file
  refused, a file without a licence refused, the size limits.

## Out of scope

- Downloading or publishing the files, `sounds.json`, the build and
  `ids.toml` (T-0233).
- Converting audio formats, which would need a new tool.
- Recorded commentary lines (a later brief, after a source is found).
- Playing anything on the site.
