"""The line list rules and the checksum check. No voice package is loaded."""

from __future__ import annotations

import re
import sys
import types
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
    assert 115 <= len(lines) <= 125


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
        {**LEAD, "id": "../c"},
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


def test_chatterbox_file_with_the_wrong_hash_is_refused(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fake_download(repo: str, name: str, revision: str) -> str:
        (tmp_path / name).write_bytes(b"swapped")
        return str(tmp_path / name)

    fake = types.SimpleNamespace(hf_hub_download=fake_download)
    monkeypatch.setitem(sys.modules, "huggingface_hub", fake)
    with pytest.raises(ChecksumError, match="ve.safetensors"):
        make_lines.fetch_chatterbox()


def test_no_two_lines_share_a_text_once_case_and_punctuation_are_ignored() -> None:
    seen: dict[str, str] = {}
    for line in make_lines.load_lines(SHIPPED):
        key = re.sub(r"[^a-z ]", "", line["text"].lower())
        key = " ".join(key.split())
        assert key not in seen, f"{seen[key]} and {line['id']} share a text"
        seen[key] = line["id"]


def test_only_with_an_unknown_id_stops_and_names_the_id(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(sys, "argv", ["make_lines.py", "--only", "no-such-line"])
    with pytest.raises(SystemExit) as stopped:
        make_lines.main()
    assert stopped.value.code != 0
    assert "no-such-line" in capsys.readouterr().err
