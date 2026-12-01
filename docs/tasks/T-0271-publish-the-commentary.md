---
id: T-0271
title: Load the commentary list and check its sound budget
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/src/soccer_cards_data/commentary.py
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/tests/test_commentary.py
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendments 2 and 3: publish the spoken commentary so the site
can play it. This first half builds the commentary list and its credit
from the kept takes, and checks the sound budget over the sounds and the
commentary together. T-0277 writes the list into the published API.
The work was split because together it came to 609 lines.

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

- `commentary.py` loads `data/voice/lines.toml` and the chosen clips and
  returns the list for `commentary.json`: one entry per line, in its
  order, valid against `commentary.schema.json`, with each clip's
  `uri` (`commentary/<id>.mp3`) and size, and the credit.
- A line with no chosen file, or a chosen file with no line, is refused
  with the id.
- `check_budget` in `sounds.py` counts the kept sounds and the
  commentary clips together against 2,000,000 bytes and refuses when
  over, naming both totals.
- `make check COMPONENT=data` passes.

## Edge cases

- A chosen file over 60,000 bytes: refused with the id.
- A line text the schema refuses: refused with the id.
- No lines at all: refused.

## Tests

- unit: `data/pipeline/tests/test_commentary.py`: entries follow
  `lines.toml`; a missing clip, an extra clip, an oversize clip, a bad
  text and no lines are each refused; the budget refuses sounds plus
  commentary over 2,000,000 bytes and accepts them at the limit.

## Out of scope

- Writing the files, the index and the validate stage (T-0277).
- Any web code.
- Changing a line or a take.
