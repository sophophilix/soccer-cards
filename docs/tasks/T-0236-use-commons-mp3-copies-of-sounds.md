---
id: T-0236
title: Use Commons' MP3 copies of .ogg and .wav sounds
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/grades/sounds.toml
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/src/soccer_cards_data/grades.py
  - data/pipeline/src/soccer_cards_data/http.py
  - data/pipeline/tests/test_sounds.py
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/test_http.py
  - data/pipeline/tests/fixtures/**
dependencies:
  - T-0232
max_changed_lines: 400
status: ready
---

## Goal

Commons has few football sounds as `.mp3`, but it keeps its own MP3 copy
of each `.ogg`, `.oga` and `.wav` file. The tech lead chose to use those
copies (2026-11-30: "Use Commons' MP3 copies"), so the site can have a
real crowd, a whistle, a goal roar and a kick with no new tool.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D4 and D6.
- `data/pipeline/src/soccer_cards_data/sounds.py` and
  `grades/sounds.toml` (T-0232).
- The Commons API: `prop=videoinfo&viprop=derivatives|size|mime` lists a
  file's copies. An MP3 copy has `type` `audio/mpeg` and a `src` under
  `https://upload.wikimedia.org/wikipedia/commons/transcoded/`.

## Acceptance criteria

- `sounds.toml` accepts a `.ogg`, `.oga` or `.wav` file name as well as
  `.mp3`.
- For a file that isn't `.mp3`, `sounds.py` takes the MP3 copy's URL from
  the derivatives list. It refuses the file when there is no MP3 copy, or
  when the copy's URL isn't on `upload.wikimedia.org`.
- The licence, author and child checks read the original file's page, as
  for an `.mp3`.
- The 600 KB and 2 MB limits apply to the MP3 copy's size, read with a
  `HEAD` request through the polite client. A copy with no size is
  refused.
- `PoliteClient` gains a public `head()` that returns `Content-Length` or
  none. It keeps the same host allow-list, User-Agent, gap between calls
  and back-off as a `GET`, and is never cached.
- The list gains, each one checked: one or two more crowd recordings, a
  goal roar, a whistle and a real kick, where Commons has one within the
  limits. The report lists each with its Commons link, so the tech lead
  can listen, and names any role still without a file.

## Edge cases

- Commons lists the MP3 copy but it isn't ready yet: refused with that
  reason, never published without a size.
- A share-alike original: still refused, whatever the copy says.
- An original over 600 KB whose MP3 copy is under it: kept, because the
  site serves the copy.

## Tests

- unit: `test_sounds.py`, with recorded replies in `fixtures/`: a `.wav`
  kept through its MP3 copy, no MP3 copy refused, a copy on another host
  refused, the size read from the copy.
- unit: `test_grades.py`: a `.ogg` or `.wav` name accepted, any other
  ending refused.
- unit: `test_http.py`: `head()` returns the size, refuses another host,
  and keeps the gap and back-off.

## Out of scope

- Trimming or converting audio ourselves, which would need a new tool.
- Downloading or publishing the files (T-0233).
