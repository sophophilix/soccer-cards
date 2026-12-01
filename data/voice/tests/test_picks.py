"""The lead's picks match the line list, and the chosen files match the picks."""

from __future__ import annotations

import json
import shutil
import subprocess  # noqa: S404
from pathlib import Path
from typing import Any

import pytest

import make_lines
from make_lines import LineError

HERE = Path(make_lines.__file__).parent
MAX_FILE = 60_000
MAX_TOTAL = 1_200_000


def _lines(*ids: str) -> list[dict[str, Any]]:
    return [{"id": i} for i in ids]


def _picks(*pairs: tuple[str, int]) -> list[dict[str, Any]]:
    return [{"id": i, "take": t, "seed": 7} for i, t in pairs]


def test_shipped_picks_match_lines_one_to_one() -> None:
    lines = make_lines.load_lines(HERE / "lines.toml")
    picks = make_lines.load_picks(HERE / "picks.toml")
    make_lines.check_picks(lines, picks)
    assert len(picks) == len(lines)
    assert all(1 <= p["take"] <= 3 for p in picks)


def test_matching_picks_pass() -> None:
    make_lines.check_picks(_lines("a", "b"), _picks(("b", 3), ("a", 1)))


@pytest.mark.parametrize(
    ("lines", "picks", "named"),
    [
        (_lines("a"), _picks(("a", 1), ("zz", 1)), "zz"),
        (_lines("a", "b"), _picks(("a", 1)), "b"),
        (_lines("a"), _picks(("a", 0)), "a"),
        (_lines("a"), _picks(("a", 4)), "a"),
        (_lines("a"), _picks(("a", 1), ("a", 2)), "a"),
    ],
)
def test_bad_picks_are_refused_naming_the_id(
    lines: list[dict[str, Any]], picks: list[dict[str, Any]], named: str
) -> None:
    with pytest.raises(LineError, match=named):
        make_lines.check_picks(lines, picks)


def _take(folder: Path, line_id: str, take: int, seed: int) -> None:
    (folder / f"{line_id}-t{take}.mp3").write_bytes(b"mp3")
    (folder / f"{line_id}-t{take}.json").write_text(json.dumps({"seed": seed}))


def test_keep_stops_on_a_missing_take(tmp_path: Path) -> None:
    with pytest.raises(LineError, match="a:.*missing"):
        make_lines.keep_takes(_picks(("a", 1)), tmp_path, tmp_path / "out")


def test_keep_stops_on_a_seed_that_differs(tmp_path: Path) -> None:
    _take(tmp_path, "a", 1, seed=8)
    with pytest.raises(LineError, match="a:.*seed"):
        make_lines.keep_takes(_picks(("a", 1)), tmp_path, tmp_path / "out")


@pytest.mark.skipif(
    shutil.which("ffmpeg") is None or shutil.which("ffprobe") is None,
    reason="ffmpeg not installed",
)
def test_keep_writes_mono_32k_mp3_without_tags(tmp_path: Path) -> None:
    src = tmp_path / "src"
    src.mkdir()
    subprocess.run(  # noqa: S603
        [  # noqa: S607
            *("ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i"),
            *("sine=frequency=440:duration=1", "-ac", "2", "-b:a", "48k"),
            *("-metadata", "title=secret", str(src / "a-t2.mp3")),
        ],
        check=True,
        timeout=60,
    )
    (src / "a-t2.json").write_text(json.dumps({"seed": 7}))
    out = tmp_path / "out"
    make_lines.keep_takes(_picks(("a", 2)), src, out)
    probe = subprocess.run(  # noqa: S603
        [  # noqa: S607
            *("ffprobe", "-loglevel", "error", "-of", "json"),
            *("-show_entries", "stream=channels,bit_rate:format_tags"),
            str(out / "a.mp3"),
        ],
        check=True,
        capture_output=True,
        text=True,
        timeout=60,
    )
    info = json.loads(probe.stdout)
    assert info["streams"][0]["channels"] == 1
    assert 28_000 <= int(info["streams"][0]["bit_rate"]) <= 36_000
    assert "title" not in info.get("format", {}).get("tags", {})


def test_chosen_folder_has_one_small_file_per_pick() -> None:
    picks = make_lines.load_picks(HERE / "picks.toml")
    files = {p.name: p.stat().st_size for p in (HERE / "chosen").glob("*.mp3")}
    assert set(files) == {f"{p['id']}.mp3" for p in picks}
    assert all(1 <= size <= MAX_FILE for size in files.values())
    assert sum(files.values()) <= MAX_TOTAL
