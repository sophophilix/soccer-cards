---
id: T-0254
title: Start Boom at 60 s and clean the crowd loop's noise
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/grades/sounds.toml
  - data/pipeline/src/soccer_cards_data/grades.py
  - data/pipeline/src/soccer_cards_data/loops.py
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/src/soccer_cards_data/build.py
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/test_loops.py
  - data/pipeline/tests/test_sounds.py
  - data/pipeline/tests/test_build.py
  - data/pipeline/tests/test_published_api.py
  - data/api/v1/sounds.json
  - data/api/v1/sounds/**
  - data/api/v1/index.json
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

ADR 0015 Amendment 1, D3a and D4: the tech lead listened to the published loops
on 2026-11-30. Boom from 8 s was "a bit too much for a kids game ... a bit
metalic", and the crowd had "too much disturbance as in noise". They chose Boom
from 60 s, as it is, and the crowd with its noise cleaned (sample c1).

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1.
- `data/pipeline/grades/sounds.toml`, `loops.py` (`loop_command`, `cut_loop_bytes`),
  and the `changes` text in `sounds.py` (T-0233).
- The approved sample was made with this filter after the cut:
  `afftdn=nr=12,highpass=f=120,lowpass=f=3500,volume=0.8`.

## Acceptance criteria

- Boom's `loop_start` is `60.0`, with `loop_seconds` unchanged at `25.0`.
- A sound may set `clean = true`. Only a looped sound may set it. The crowd sets it.
- A cleaned loop has the filter above applied after the crossfade, in the same
  `ffmpeg` run, as part of the argument list.
- `changes` gives each loop's real length: "Cut to a 25-second loop with faded ends"
  for Boom, and "Cut to an 18-second loop with faded ends, with noise reduced" for the crowd.
- The build is run once and the rebuilt `music-match.mp3`, `crowd.mp3`,
  `sounds.json` and `index.json` are committed. No player file changes.
- The five files still total 2 MB or less.

## Edge cases

- `clean` on a sound with no loop: refused with the file name.
- `clean` that isn't `true` or `false`: refused.
- An 8-second or 11-second loop: "an 8-second", "an 11-second", "an 18-second".

## Tests

- unit: `test_grades.py`: `clean` read, refused without a loop, refused when not a bool.
- unit: `test_loops.py`: the exact argument list with and without the clean filter.
- unit: `test_sounds.py`: the `changes` text for each length, and with cleaning.
- unit: `test_published_api.py`: the crowd's credit says "noise reduced".

## Out of scope

- Choosing other files. Any change to the web app.
