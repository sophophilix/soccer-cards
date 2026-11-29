import json
from pathlib import Path
from typing import Any

import httpx
import pytest

from soccer_cards_data.grades import SoundChoice
from soccer_cards_data.http import FetchError, PoliteClient
from soccer_cards_data.sounds import (
    MAX_SOUND_BYTES,
    MAX_TOTAL_BYTES,
    Kept,
    Refused,
    SoundBudgetError,
    check_sound,
    check_sounds,
)

FIXTURES = Path(__file__).parent / "fixtures" / "sounds"
PAGE = "https://commons.wikimedia.org/wiki/File:"
UPLOAD = "https://upload.wikimedia.org/wikipedia/commons/a/ab/"


def _reply(name: str) -> Any:
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


def _choice(file: str, role: str = "crowd") -> SoundChoice:
    return SoundChoice(role, file, "A short test sound", "2026-11-30")


def _client(tmp_path: Path, replies: dict[str, Any]) -> PoliteClient:
    """Answer each `titles` with the saved reply of that name."""

    def handler(request: httpx.Request) -> httpx.Response:
        title = request.url.params["titles"]
        return httpx.Response(200, json=replies[title])

    return PoliteClient(
        tmp_path, transport=httpx.MockTransport(handler), sleep=lambda _: None
    )


def _check(tmp_path: Path, fixture: str, file: str) -> Kept | Refused:
    with _client(tmp_path, {f"File:{file}": _reply(fixture)}) as client:
        return check_sound(client, _choice(file))


def _sized(size: int) -> Any:
    reply = _reply("cc0")
    reply["query"]["pages"][0]["imageinfo"][0]["size"] = size
    return reply


def test_cc0_file_is_kept(tmp_path: Path) -> None:
    kept = _check(tmp_path, "cc0", "Crowd clapping.mp3")
    assert kept == Kept(
        role="crowd",
        file="Crowd clapping.mp3",
        source_uri=PAGE + "Crowd_clapping.mp3",
        author="Example Recorder",
        license_code="CC0-1.0",
        audio_url=UPLOAD + "Crowd_clapping.mp3",
        size=345511,
    )


def test_cc_by_file_is_kept_with_its_plain_text_credit(tmp_path: Path) -> None:
    kept = _check(tmp_path, "cc-by", "Bright march.mp3")
    assert isinstance(kept, Kept)
    assert kept.author == "Example Composer"
    assert kept.license_code == "CC-BY-3.0"


def test_share_alike_file_is_refused_with_the_reason(tmp_path: Path) -> None:
    refused = _check(tmp_path, "cc-by-sa", "Kick effect.mp3")
    assert refused == Refused("Kick effect.mp3", "share-alike licence CC-BY-SA-3.0")


def test_file_without_a_licence_is_refused(tmp_path: Path) -> None:
    refused = _check(tmp_path, "no-licence", "Unlicensed whistle.mp3")
    assert refused == Refused("Unlicensed whistle.mp3", "licence is missing")


def test_file_without_an_author_is_refused(tmp_path: Path) -> None:
    refused = _check(tmp_path, "no-author", "Nameless cheer.mp3")
    assert refused == Refused(
        "Nameless cheer.mp3", "author is missing or not plain text"
    )


def test_recording_of_a_child_is_refused(tmp_path: Path) -> None:
    refused = _check(tmp_path, "child", "Hooray.mp3")
    assert refused == Refused("Hooray.mp3", "page describes a child")


def test_child_is_found_in_the_categories_too(tmp_path: Path) -> None:
    reply = _reply("cc0")
    meta = reply["query"]["pages"][0]["imageinfo"][0]["extmetadata"]
    meta["Categories"] = {"value": "Sounds|Children playing|CC0"}
    with _client(tmp_path, {"File:A.mp3": reply}) as client:
        assert check_sound(client, _choice("A.mp3")) == Refused(
            "A.mp3", "page describes a child"
        )


def test_a_word_that_only_contains_a_child_word_is_not_refused(
    tmp_path: Path,
) -> None:
    reply = _reply("cc0")
    info = reply["query"]["pages"][0]["imageinfo"][0]
    info["extmetadata"]["ImageDescription"]["value"] = "Chilly boyish brass band"
    with _client(tmp_path, {"File:A.mp3": reply}) as client:
        assert isinstance(check_sound(client, _choice("A.mp3")), Kept)


def test_file_over_the_size_limit_is_refused(tmp_path: Path) -> None:
    refused = _check(tmp_path, "too-big", "Long crowd.mp3")
    assert refused == Refused(
        "Long crowd.mp3", f"is larger than {MAX_SOUND_BYTES} bytes"
    )


def test_file_at_the_size_limit_is_kept(tmp_path: Path) -> None:
    with _client(tmp_path, {"File:A.mp3": _sized(MAX_SOUND_BYTES)}) as client:
        assert isinstance(check_sound(client, _choice("A.mp3")), Kept)


def test_file_that_is_not_mp3_is_refused(tmp_path: Path) -> None:
    refused = _check(tmp_path, "not-mp3", "Crowd.mp3")
    assert refused == Refused("Crowd.mp3", "is not an MP3 file")


def test_missing_file_is_refused(tmp_path: Path) -> None:
    missing = {"query": {"pages": [{"title": "File:A.mp3", "missing": True}]}}
    with _client(tmp_path, {"File:A.mp3": missing}) as client:
        assert check_sound(client, _choice("A.mp3")) == Refused(
            "A.mp3", "file is not on Commons"
        )


def test_commons_that_cannot_be_reached_fails_the_check(tmp_path: Path) -> None:
    def down(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route", request=request)

    transport = httpx.MockTransport(down)
    with (
        PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client,
        pytest.raises(FetchError, match=r"commons\.wikimedia\.org"),
    ):
        check_sound(client, _choice("A.mp3"))


def test_check_sounds_gives_kept_and_refused_in_list_order(tmp_path: Path) -> None:
    replies = {
        "File:Bright march.mp3": _reply("cc-by"),
        "File:Kick effect.mp3": _reply("cc-by-sa"),
        "File:Crowd clapping.mp3": _reply("cc0"),
    }
    choices = [
        _choice("Bright march.mp3", "music-match"),
        _choice("Kick effect.mp3", "kick"),
        _choice("Crowd clapping.mp3"),
    ]
    with _client(tmp_path, replies) as client:
        report = check_sounds(client, choices)
    assert [k.file for k in report.kept] == ["Bright march.mp3", "Crowd clapping.mp3"]
    assert [k.role for k in report.kept] == ["music-match", "crowd"]
    assert [r.file for r in report.refused] == ["Kick effect.mp3"]


def _many(count: int) -> tuple[dict[str, Any], list[SoundChoice]]:
    """Return `count` files that are each a quarter of the total budget."""
    replies = {f"File:S{n}.mp3": _sized(MAX_TOTAL_BYTES // 4) for n in range(count)}
    return replies, [_choice(f"S{n}.mp3") for n in range(count)]


def test_kept_files_together_over_the_budget_fail_the_check(tmp_path: Path) -> None:
    replies, choices = _many(5)
    with (
        _client(tmp_path, replies) as client,
        pytest.raises(SoundBudgetError, match=r"S0\.mp3.*S4\.mp3.*2000000"),
    ):
        check_sounds(client, choices)


def test_kept_files_exactly_at_the_budget_pass(tmp_path: Path) -> None:
    replies, choices = _many(4)
    with _client(tmp_path, replies) as client:
        assert len(check_sounds(client, choices).kept) == 4


def test_refused_files_do_not_count_toward_the_budget(tmp_path: Path) -> None:
    with _client(tmp_path, {"File:Big.mp3": _sized(MAX_TOTAL_BYTES * 2)}) as client:
        report = check_sounds(client, [_choice("Big.mp3")])
    assert report.kept == ()
    assert len(report.refused) == 1


def test_the_licence_is_asked_fresh_every_time(tmp_path: Path) -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=_reply("cc0"))

    transport = httpx.MockTransport(handler)
    with PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client:
        check_sound(client, _choice("Crowd clapping.mp3"))
        check_sound(client, _choice("Crowd clapping.mp3"))
    assert len(seen) == 2
    assert seen[0].url.params["iiprop"] == "extmetadata|url|size|mime"
