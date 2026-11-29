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


def _reply(name: str, **info: Any) -> Any:
    """Return a saved reply, with fields of its `imageinfo` item replaced."""
    text = (FIXTURES / f"{name}.json").read_text(encoding="utf-8")
    reply = json.loads(text)
    reply["query"]["pages"][0]["imageinfo"][0].update(info)
    return reply


def _choice(file: str, role: str = "crowd") -> SoundChoice:
    return SoundChoice(role, file, "A short test sound", "2026-11-30")


def _client(tmp_path: Path, replies: dict[str, Any]) -> PoliteClient:
    """Answer each `titles` with the reply saved under that name."""

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=replies[request.url.params["titles"]])

    transport = httpx.MockTransport(handler)
    return PoliteClient(tmp_path, transport=transport, sleep=lambda _: None)


def _check(tmp_path: Path, reply: Any, file: str = "A.mp3") -> Kept | Refused:
    with _client(tmp_path, {f"File:{file}": reply}) as client:
        return check_sound(client, _choice(file))


def _meta(**fields: str) -> Any:
    """Return the CC0 reply with some extended metadata fields replaced."""
    reply = _reply("cc0")
    meta = reply["query"]["pages"][0]["imageinfo"][0]["extmetadata"]
    meta.update({key: {"value": value} for key, value in fields.items()})
    return reply


def test_cc0_file_is_kept(tmp_path: Path) -> None:
    kept = _check(tmp_path, _reply("cc0"), "Crowd clapping.mp3")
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
    kept = _check(tmp_path, _reply("cc-by"))
    assert isinstance(kept, Kept)
    assert (kept.author, kept.license_code) == ("Example Composer", "CC-BY-3.0")


@pytest.mark.parametrize(
    ("reply", "reason"),
    [
        (_reply("cc-by-sa"), "share-alike licence CC-BY-SA-3.0"),
        (_reply("no-licence"), "licence is missing"),
        (_reply("cc0", mime="application/ogg"), "is not an MP3 file"),
        (_reply("cc0", size=MAX_SOUND_BYTES + 1), "size is not 1 to 600000 bytes"),
        (_meta(ImageDescription="A child shouting"), "page describes a child"),
        (_meta(Categories="Kids|Sounds"), "page describes a child"),
        (_reply("cc0", size=0), "size is not 1 to 600000 bytes"),
        (_meta(Artist=""), "author is missing or not plain text"),
    ],
)
def test_file_that_is_not_allowed_is_refused(
    tmp_path: Path, reply: Any, reason: str
) -> None:
    assert _check(tmp_path, reply) == Refused("A.mp3", reason)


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
    assert [(k.file, k.role) for k in report.kept] == [
        ("Bright march.mp3", "music-match"),
        ("Crowd clapping.mp3", "crowd"),
    ]
    assert [r.file for r in report.refused] == ["Kick effect.mp3"]


def test_kept_files_over_the_budget_fail_but_exactly_at_it_pass(
    tmp_path: Path,
) -> None:
    replies = {f"File:S{n}.mp3": _reply("cc0", size=500_000) for n in range(5)}
    choices = [_choice(f"S{n}.mp3") for n in range(5)]
    assert MAX_TOTAL_BYTES == 4 * 500_000
    with _client(tmp_path, replies) as client:
        assert len(check_sounds(client, choices[:4]).kept) == 4
        with pytest.raises(SoundBudgetError, match=r"S0\.mp3.*S4\.mp3.*2000000"):
            check_sounds(client, choices)
