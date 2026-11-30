"""The line list rules and the checksum check. No voice package is loaded."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

import make_lines
from make_lines import ChecksumError, LineError

SHIPPED = Path(make_lines.__file__).parent / "lines.toml"
LEAD = {"id": "a", "speaker": "lead", "event": "goal", "level": "calm", "text": "."}
SECOND = {
    **LEAD,
    "id": "b",
    "speaker": "second",
    "kind": "feeling",
    "tags": ["any"],
}
del SECOND["level"]


def test_shipped_lines_pass_every_rule() -> None:
    lines = make_lines.load_lines(SHIPPED)
    make_lines.check_coverage(lines)
    assert 95 <= len(lines) <= 140


@pytest.mark.parametrize(
    "bad",
    [
        {**LEAD},  # duplicate of the first line
        {**LEAD, "id": "c", "event": "corner"},
        {**LEAD, "id": "c", "level": "loud"},
        {**LEAD, "id": "c", "tags": ["any"]},
        {**SECOND, "id": "c", "level": "calm"},
        {**SECOND, "id": "c", "tags": ["sometime"]},
        {**SECOND, "id": "c", "kind": "rude"},
        {**LEAD, "id": "c", "text": "Goal number 2."},
        {**LEAD, "id": "c", "speaker": "third"},
    ],
)
def test_broken_line_is_refused_with_its_id(bad: dict[str, Any]) -> None:
    make_lines.check_lines([LEAD, SECOND])
    with pytest.raises(LineError, match=f"^{bad['id']}:"):
        make_lines.check_lines([LEAD, bad])


def test_a_missing_level_or_answer_kind_is_refused() -> None:
    with pytest.raises(LineError, match="no lead line"):
        make_lines.check_coverage([LEAD, SECOND])


def test_seed_is_stable_and_differs_by_take() -> None:
    assert make_lines.seed_for("a", 1) == make_lines.seed_for("a", 1)
    assert make_lines.seed_for("a", 1) != make_lines.seed_for("a", 2)


def test_checksum_refuses_a_file_that_differs(tmp_path: Path) -> None:
    model = tmp_path / "model.bin"
    model.write_bytes(b"abc")
    with pytest.raises(ChecksumError, match="model.bin"):
        make_lines.verify_sha256(model, "0" * 64)
    digest = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    make_lines.verify_sha256(model, digest)
