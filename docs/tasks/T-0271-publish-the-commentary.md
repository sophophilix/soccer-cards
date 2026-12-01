---
id: T-0271
title: Publish the commentary list and clips
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/src/soccer_cards_data/build.py
  - data/pipeline/src/soccer_cards_data/commentary.py
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/src/soccer_cards_data/validate.py
  - data/pipeline/tests/**
  - data/api/v1/commentary.json
  - data/api/v1/commentary/**
  - data/api/v1/index.json
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendments 2 and 3: publish the spoken commentary so the site
can play it. The pipeline writes `commentary.json` and one clip per line
from the kept takes, and checks the sound budget over the sounds and the
commentary together.

## Context

- ADR 0015, Amendment 2 (D4, D5, D7) and Amendment 3 (D4, D5, D6).
- Run after T-0269 (the contract) and T-0270 (`data/voice/picks.toml`
  and `data/voice/chosen/<id>.mp3`) have merged.
- `data/voice/lines.toml` gives each line's speaker, event, level, tags,
  kind and text.
- `data/pipeline/src/soccer_cards_data/build.py`: `LISTS`, the index
  and `_sounds`. `sounds.py`: `MAX_TOTAL_BYTES = 2_000_000`.
- Credit: Kokoro v1.0 (Apache-2.0,
  `https://huggingface.co/hexgrad/Kokoro-82M`) and Chatterbox (MIT,
  `https://github.com/resemble-ai/chatterbox`). Voices text: "Computer
  voices made with Kokoro and Chatterbox".
- Skills: `game-data-api`, `python-standards`, `python-testing`.

## Acceptance criteria

- The build writes `data/api/v1/commentary.json`, valid against
  `commentary.schema.json`, with one line per entry in `lines.toml`, in
  its order, and `commentary/<id>.mp3` copied byte for byte from
  `data/voice/chosen/<id>.mp3`.
- `index.json` lists `commentary` after `sounds`, in the same form as
  the other lists. The data version moves as for any change.
- The budget check counts the kept sounds and the commentary clips
  together against 2,000,000 bytes and refuses the build when over,
  naming both totals.
- A line with no chosen file, or a chosen file with no line, stops the
  build with the id.
- The validate stage (`validate.py`) accepts `commentary.json` and the
  `commentary/` folder, checks the list against its schema, checks that
  ids and `uri`s are unique, that every listed clip exists at its listed
  size and that no clip is unlisted, and applies the 2,000,000 byte
  limit to sounds and commentary together.
- `make check COMPONENT=data` passes, and the published files match
  what the pipeline builds.

## Edge cases

- A chosen file over 60,000 bytes: refused with the id.
- A line text the schema refuses: the build stops with the id.
- No commentary at all: the build stops; commentary is not optional
  once published.

## Tests

- unit: `data/pipeline/tests/test_commentary.py`: entries follow
  `lines.toml`; a missing clip, an extra clip, an oversize clip and a
  bad text are each refused with the id.
- unit: the budget check refuses sounds plus commentary over 2,000,000
  bytes and accepts them at the limit.
- unit: the validate stage refuses an unlisted clip, a clip at the wrong
  size and a repeated id or `uri`.
- unit: `data/pipeline/tests/test_published_api.py`: the published
  commentary list is valid, every clip exists, and sounds plus
  commentary are under 2,000,000 bytes.

## Out of scope

- Any web code: choosing, playing or showing lines, and the credits
  page.
- Changing a line or a take.
