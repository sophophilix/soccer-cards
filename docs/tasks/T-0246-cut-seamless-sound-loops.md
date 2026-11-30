---
id: T-0246
title: Cut a seamless loop from a sound file with ffmpeg
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/grades/sounds.toml
  - data/pipeline/src/soccer_cards_data/grades.py
  - data/pipeline/src/soccer_cards_data/loops.py
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/test_loops.py
dependencies:
  - ffmpeg (system tool, build time only; not a Python package)
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 1, D4 and D6: the tech lead's chosen music and crowd are
3.6 MB and 1.5 MB, over the 600 KB per file limit. The pipeline cuts a short
loop whose ends fade into each other, so it repeats without a seam and fits.

This task adds the loop fields to the shortlist and the cutter. T-0252 makes
the licence check use them. The first build came to 460 lines and was split;
its work is on branch `wip/T-0246-full`. Start a new branch from `main` and
take the parts of `wip/T-0246-full` this brief covers.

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
- A missing `ffmpeg`, a non-zero exit, a timeout or an empty output raises one
  named error with the reason, for T-0252 to turn into a refusal.
- The implementer runs the cutter once with the real `ffmpeg` on Boom and on the
  crowd, outside the tests, and reports each output's size and length. Nothing
  from that run is committed.

## Edge cases

- Only one of `loop_start` and `loop_seconds` is given: refused with the file name.
- A file name with spaces or brackets reaches `ffmpeg` as one argument.

## Tests

- unit: `test_grades.py`: the loop fields are parsed and paired, and their ranges are refused.
- unit: `test_loops.py`: the exact argument list; the runner faked for success, a
  non-zero exit, a missing binary and a timeout.
- Tests never run the real `ffmpeg` and never touch the network. CI has no `ffmpeg`.

## Out of scope

- The licence check and size limits in `sounds.py` (T-0252). Writing files to
  `data/api/v1` (T-0233). Any change to the web app.
