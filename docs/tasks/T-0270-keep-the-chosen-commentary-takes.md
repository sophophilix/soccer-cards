---
id: T-0270
title: Keep the chosen commentary takes at 32 kbps
component: data
kind: feature
agent: data-implementer
paths:
  - data/voice/picks.toml
  - data/voice/chosen/**
  - data/voice/make_lines.py
  - data/voice/tests/**
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

ADR 0015 Amendment 3: the lead picked one take of each of the 116 lines
for the tech lead. Record each pick with its seed, and keep the chosen
takes in the repository at 32 kbps, so the pipeline can publish them
without running the voice programs.

## Context

- ADR 0015, Amendment 3 (D4, D6).
- The takes are in `data/voice/takes/` (ignored by git) as
  `<id>-t<n>.mp3` with `<id>-t<n>.json`, which holds the text, voice,
  feeling settings and seed.
- The lead's picks are in `.sdlc/notes/commentary-picks.json` in the main
  checkout, which the lead pastes into the agent's prompt as
  `id take` pairs. Every pick is a take from 1 to 3; none is a redo.
- `make_lines.py` already uses `ffmpeg` to write mono MP3s.
- Skills: `python-standards`, `python-style-guide`, `python-testing`.

## Acceptance criteria

- `data/voice/picks.toml` lists every line in `lines.toml` once, as
  `{ id, take, seed }`, with the seed copied from that take's JSON.
- `uv run python make_lines.py --keep` reads `picks.toml`, and for each
  pick writes `data/voice/chosen/<id>.mp3` from the chosen take as mono
  MP3 at 32 kbps, with ID3 tags stripped.
- It stops, naming the id, when a pick's take file is missing or its
  JSON seed differs from `picks.toml`, and when `picks.toml` and
  `lines.toml` don't list the same ids.
- The 116 chosen files are committed and together come to at most
  1,200,000 bytes; no single file is over 60,000 bytes.
- `make_lines.py` still passes `ruff` and `mypy`.

## Edge cases

- A pick for an id that is not in `lines.toml`, or a line with no pick:
  the check fails with the id.
- A take of 0 or 4: the check fails with the id.

## Tests

- unit: `data/voice/tests/test_picks.py`: the shipped `picks.toml`
  matches `lines.toml` one to one with takes 1 to 3, and each edge case
  above is refused, without the voice packages.
- unit: the shipped `chosen/` folder has one file per pick, each 1 to
  60,000 bytes, and at most 1,200,000 bytes together.

## Out of scope

- Publishing to `data/api` and the contract (T-0269, T-0271).
- New takes or changes to the line list.
