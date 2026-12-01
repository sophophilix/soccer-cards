"""The commentary list and clips are built from `lines.toml` and the kept takes."""

from pathlib import Path

import pytest

from soccer_cards_data.commentary import (
    CREDIT,
    MAX_CLIP_BYTES,
    CommentaryError,
    load_commentary,
)
from soccer_cards_data.sounds import MAX_TOTAL_BYTES, SoundBudgetError, check_budget

MP3 = b"ID3" + b"c" * 97  # A fake MP3 of 100 bytes.
LEAD = (
    '{ id = "lead-goal-calm-1", speaker = "lead", event = "goal", '
    'level = "calm", text = "That one is in." }'
)
SECOND = (
    '{ id = "second-goal-view-1", speaker = "second", event = "goal", '
    'kind = "view", tags = ["any", "late-goal"], text = "Late, and lovely." }'
)


def _voice(tmp: Path, rows: list[str], clips: dict[str, bytes]) -> tuple[Path, Path]:
    lines = tmp / "lines.toml"
    body = "".join(f"{row},\n" for row in rows)
    lines.write_text(f"lines = [\n{body}]\n", encoding="utf-8")
    chosen = tmp / "chosen"
    chosen.mkdir(exist_ok=True)
    for name, data in clips.items():
        (chosen / f"{name}.mp3").write_bytes(data)
    return lines, chosen


def test_entries_follow_lines_toml_in_its_order(tmp_path: Path) -> None:
    lines, chosen = _voice(
        tmp_path,
        [SECOND, LEAD],
        {"lead-goal-calm-1": MP3, "second-goal-view-1": MP3 + b"x"},
    )

    result = load_commentary(lines, chosen)

    assert [e["id"] for e in result.lines] == ["second-goal-view-1", "lead-goal-calm-1"]
    assert result.lines[0] == {
        "id": "second-goal-view-1",
        "speaker": "second",
        "event": "goal",
        "kind": "view",
        "tags": ["any", "late-goal"],
        "text": "Late, and lovely.",
        "uri": "commentary/second-goal-view-1.mp3",
        "bytes": 101,
    }
    assert result.lines[1]["level"] == "calm"
    assert "tags" not in result.lines[1]
    assert result.clips["commentary/lead-goal-calm-1.mp3"] == MP3
    assert result.credit == CREDIT
    assert CREDIT["voices"] == "Computer voices made with Kokoro and Chatterbox"
    assert {p["licenseCode"] for p in CREDIT["programs"]} == {"Apache-2.0", "MIT"}


def test_a_line_with_no_chosen_file_is_refused_with_its_id(tmp_path: Path) -> None:
    lines, chosen = _voice(tmp_path, [LEAD, SECOND], {"lead-goal-calm-1": MP3})

    with pytest.raises(CommentaryError, match="second-goal-view-1"):
        load_commentary(lines, chosen)


def test_a_chosen_file_with_no_line_is_refused_with_its_id(tmp_path: Path) -> None:
    lines, chosen = _voice(
        tmp_path, [LEAD], {"lead-goal-calm-1": MP3, "lead-extra-1": MP3}
    )

    with pytest.raises(CommentaryError, match="lead-extra-1"):
        load_commentary(lines, chosen)


def test_a_chosen_file_over_60000_bytes_is_refused_with_its_id(tmp_path: Path) -> None:
    big = b"ID3" + b"c" * (MAX_CLIP_BYTES - 2)
    lines, chosen = _voice(tmp_path, [LEAD], {"lead-goal-calm-1": big})

    with pytest.raises(CommentaryError, match="lead-goal-calm-1"):
        load_commentary(lines, chosen)


def test_a_chosen_file_at_60000_bytes_is_kept(tmp_path: Path) -> None:
    exact = b"ID3" + b"c" * (MAX_CLIP_BYTES - 3)
    lines, chosen = _voice(tmp_path, [LEAD], {"lead-goal-calm-1": exact})

    assert load_commentary(lines, chosen).lines[0]["bytes"] == MAX_CLIP_BYTES


def test_a_chosen_file_that_is_not_an_mp3_is_refused_with_its_id(
    tmp_path: Path,
) -> None:
    lines, chosen = _voice(tmp_path, [LEAD], {"lead-goal-calm-1": b"not audio"})

    with pytest.raises(CommentaryError, match="lead-goal-calm-1"):
        load_commentary(lines, chosen)


def test_a_text_the_schema_refuses_is_refused_with_its_id(tmp_path: Path) -> None:
    bad = LEAD.replace("That one is in.", "<b>In</b>")
    lines, chosen = _voice(tmp_path, [bad], {"lead-goal-calm-1": MP3})

    with pytest.raises(CommentaryError, match="lead-goal-calm-1"):
        load_commentary(lines, chosen)


def test_a_repeated_line_id_is_refused_with_the_id(tmp_path: Path) -> None:
    lines, chosen = _voice(tmp_path, [LEAD, LEAD], {"lead-goal-calm-1": MP3})

    with pytest.raises(CommentaryError, match="lead-goal-calm-1"):
        load_commentary(lines, chosen)


def test_no_commentary_at_all_is_refused(tmp_path: Path) -> None:
    lines, chosen = _voice(tmp_path, [], {})

    with pytest.raises(CommentaryError, match="no lines"):
        load_commentary(lines, chosen)


def test_the_budget_refuses_sounds_plus_commentary_over_the_limit() -> None:
    with pytest.raises(SoundBudgetError) as raised:
        check_budget(1_500_000, 500_001)

    assert "sounds 1500000 bytes" in str(raised.value)
    assert "commentary 500001 bytes" in str(raised.value)


def test_the_budget_accepts_sounds_plus_commentary_at_the_limit() -> None:
    check_budget(1_500_000, MAX_TOTAL_BYTES - 1_500_000)
