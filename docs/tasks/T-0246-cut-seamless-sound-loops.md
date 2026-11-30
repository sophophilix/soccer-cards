---
id: T-0246
title: Cut a seamless loop from a checked sound with ffmpeg
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/grades/sounds.toml
  - data/pipeline/src/soccer_cards_data/grades.py
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/src/soccer_cards_data/loops.py
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/test_sounds.py
  - data/pipeline/tests/test_loops.py
  - data/pipeline/tests/fixtures/sounds/**
dependencies:
  - ffmpeg (system tool, build time only; not a Python package)
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 1, D4 and D6: the tech lead's chosen music and crowd are
3.6 MB and 1.5 MB, over the 600 KB per file limit. The pipeline cuts a short
loop whose ends fade into each other, so it repeats without a seam and fits.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1.
- `data/pipeline/grades/sounds.toml` and `load_sound_choices` in `grades.py`.
- `data/pipeline/src/soccer_cards_data/sounds.py`: `check_sound`,
  `MAX_SOUND_BYTES`, `MAX_TOTAL_BYTES`.

## Acceptance criteria

- `sounds.toml` lists exactly these five, chosen by the tech lead on 2026-11-30:
  - music-match: `Jason Shaw - Boom.ogg`, with `loop_start = 8.0` and `loop_seconds = 25.0`
  - crowd: `360703 eguobyte large-crowd-medium-distance-stereo.wav`, with `loop_start = 5.0` and `loop_seconds = 18.0`
  - whistle: `218318 splicesound referee-whistle-blow-gymnasium.wav`
  - goal-roar: `Hurray.ogg`
  - kick: `Hit (Gravity Sound).mp3`

  The clapping crowd, both banjo tunes and `Dull thud.ogg` are removed. Starting
  points are a first guess for the tech lead to tune by ear.
- `loop_start` and `loop_seconds` are optional and come as a pair. `loop_seconds`
  is 5 to 40. `loop_start` is 0 or more.
- `loops.py` builds the `ffmpeg` argument list for a loop. It cuts
  `loop_seconds + 1.5` seconds from `loop_start`, crossfades the last 1.5 seconds
  into the first, and writes a 128 kbit/s MP3 at 44.1 kHz. Then it runs `ffmpeg`
  with a timeout, through `subprocess.run` with an argument list and never a shell.
- The source size limit for a looped file is 8 MB. The 600 KB limit applies to the
  cut loop, checked after cutting. A file without a loop keeps the 600 KB check.
- Each looped sound reports `changes`, for example "Cut to a 25-second loop with
  faded ends".
- With the five files, the published total is under the 2 MB limit.
- A missing `ffmpeg`, a non-zero exit or a timeout refuses that sound with a reason.
  It doesn't crash the build.

## Edge cases

- Only one of `loop_start` and `loop_seconds` is given: refused with the file name.
- `loop_start + loop_seconds + 1.5` is longer than the file's duration from Commons: refused.
- A file name with spaces or brackets reaches `ffmpeg` as one argument.
- A loop over 600 KB after cutting: refused, naming its size.

## Tests

- unit: `test_grades.py`: the loop fields are parsed and paired, and their ranges are refused.
- unit: `test_loops.py`: the exact argument list; the runner faked for success, a
  non-zero exit, a missing binary and a timeout.
- unit: `test_sounds.py`: the 8 MB source limit for a loop, the 600 KB limit after
  the cut, a loop too long for the file, and `changes` on a kept loop.
- Tests never run the real `ffmpeg` and never touch the network. CI has no `ffmpeg`.

## Out of scope

- Writing files to `data/api/v1` (T-0233). Any change to the web app.
