import json
from pathlib import Path
from typing import Any

import httpx
import pytest

from soccer_cards_data.grades import SoundChoice
from soccer_cards_data.http import FetchError, PoliteClient
from soccer_cards_data.loops import LoopError
from soccer_cards_data.sounds import (
    CREDITED_NAMES,
    MAX_LOOP_SOURCE_BYTES,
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


def test_a_credited_name_replaces_the_commons_author_by_file_page(
    tmp_path: Path,
) -> None:
    page = PAGE + "Jason_Shaw_-_Boom.ogg"
    assert {page: "Jason Shaw, audionautix.com"} == CREDITED_NAMES
    reply = _reply("cc-by", descriptionurl=page)
    kept = _check(tmp_path, reply)
    assert isinstance(kept, Kept)
    assert kept.author == "Jason Shaw, audionautix.com"
    other = _check(tmp_path, _reply("cc-by"))
    assert isinstance(other, Kept)
    assert other.author == "Example Composer"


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


COPY = (
    "https://upload.wikimedia.org/wikipedia/commons/transcoded/a/ab/"
    "Crowd_clapping.wav/Crowd_clapping.wav.mp3"
)


def _saved(name: str) -> Any:
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


def _wav(tmp_path: Path, copy: str, size: str | None) -> Kept | Refused:
    """Check a `.wav` whose copy list is a saved reply.

    The copy answers a `HEAD` with `size` as its Content-Length, if any.
    """
    original = _reply("cc0", mime="audio/wav", size=5_381_232)

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "HEAD":
            headers = {} if size is None else {"Content-Length": size}
            return httpx.Response(200, headers=headers)
        if request.url.params["prop"] == "videoinfo":
            return httpx.Response(200, json=_saved(copy))
        return httpx.Response(200, json=original)

    transport = httpx.MockTransport(handler)
    with PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client:
        return check_sound(client, _choice("Crowd clapping.wav"))


def test_wav_is_kept_through_its_mp3_copy_with_the_copys_size(tmp_path: Path) -> None:
    kept = _wav(tmp_path, "copy-mp3", "59139")
    assert kept == Kept(
        role="crowd",
        file="Crowd clapping.wav",
        source_uri=PAGE + "Crowd_clapping.mp3",
        author="Example Recorder",
        license_code="CC0-1.0",
        audio_url=COPY,
        size=59139,
    )


def test_original_over_the_limit_is_kept_when_its_copy_is_under_it(
    tmp_path: Path,
) -> None:
    kept = _wav(tmp_path, "copy-mp3", str(MAX_SOUND_BYTES))
    assert isinstance(kept, Kept)
    assert kept.size == MAX_SOUND_BYTES


@pytest.mark.parametrize(
    ("copy", "size", "reason"),
    [
        ("copy-none", "100", "has no MP3 copy"),
        ("copy-other-host", "100", "MP3 copy is not on upload.wikimedia.org"),
        ("copy-mp3", None, "MP3 copy is not ready: it has no size"),
        ("copy-mp3", "0", "size is not 1 to 600000 bytes"),
        ("copy-mp3", str(MAX_SOUND_BYTES + 1), "size is not 1 to 600000 bytes"),
    ],
)
def test_wav_without_a_usable_copy_is_refused(
    tmp_path: Path, copy: str, size: str | None, reason: str
) -> None:
    assert _wav(tmp_path, copy, size) == Refused("Crowd clapping.wav", reason)


def test_share_alike_wav_is_refused_whatever_its_copy_says(tmp_path: Path) -> None:
    reply = _reply("cc-by-sa", mime="audio/wav")

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "GET"  # No copy is looked up or measured.
        assert request.url.params["prop"] == "imageinfo"
        return httpx.Response(200, json=reply)

    transport = httpx.MockTransport(handler)
    with PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client:
        result = check_sound(client, _choice("Crowd clapping.wav"))
    assert result == Refused("Crowd clapping.wav", "share-alike licence CC-BY-SA-3.0")


def _loop_choice(
    start: float | None = 8.0, seconds: float | None = 25.0, clean: bool = False
) -> SoundChoice:
    return SoundChoice(
        "music-match", "Boom.ogg", "Upbeat", "2026-11-30", start, seconds, clean
    )


class Cutter:
    """A fake cutter that records its calls and returns `size` or raises."""

    def __init__(self, size: int = 400_000, error: str | None = None) -> None:
        self.size, self.error = size, error
        self.calls: list[tuple[str, float, float]] = []
        self.cleans: list[bool] = []

    def __call__(self, url: str, start: float, seconds: float, clean: bool) -> int:
        self.calls.append((url, start, seconds))
        self.cleans.append(clean)
        if self.error:
            raise LoopError(self.error)
        return self.size


def _loop(
    tmp_path: Path,
    cut: Cutter,
    *,
    source: int = 3_600_000,
    duration: float = 120.0,
    choice: SoundChoice | None = None,
) -> Kept | Refused:
    """Check a looped .ogg whose MP3 copy is `source` bytes and `duration` long."""
    reply = _reply("cc0", mime="application/ogg", size=99_000_000)
    info = _saved("copy-mp3")
    info["query"]["pages"][0]["videoinfo"][0]["duration"] = duration

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "HEAD":
            return httpx.Response(200, headers={"Content-Length": str(source)})
        prop = request.url.params["prop"]
        return httpx.Response(200, json=info if prop == "videoinfo" else reply)

    transport = httpx.MockTransport(handler)
    with PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client:
        return check_sound(client, choice or _loop_choice(), cut)


def test_a_loop_is_kept_with_the_cut_size_and_what_changed(tmp_path: Path) -> None:
    cut = Cutter(size=412_000)
    kept = _loop(tmp_path, cut)
    assert isinstance(kept, Kept)
    assert kept.size == 412_000
    assert kept.changes == "Cut to a 25-second loop with faded ends"
    assert kept.audio_url == COPY  # Cut from Commons' MP3 copy, not the .ogg.
    assert cut.calls == [(COPY, 8.0, 25.0)]


@pytest.mark.parametrize(
    ("seconds", "clean", "text"),
    [
        (25.0, False, "Cut to a 25-second loop with faded ends"),
        (8.0, False, "Cut to an 8-second loop with faded ends"),
        (11.0, False, "Cut to an 11-second loop with faded ends"),
        (18.0, True, "Cut to an 18-second loop with faded ends, with noise reduced"),
    ],
)
def test_the_changes_text_gives_the_real_length_and_any_cleaning(
    tmp_path: Path, seconds: float, clean: bool, text: str
) -> None:
    cut = Cutter()
    kept = _loop(tmp_path, cut, choice=_loop_choice(5.0, seconds, clean))
    assert isinstance(kept, Kept)
    assert kept.changes == text
    assert cut.cleans == [clean]


def test_a_loop_source_may_be_8_mb_but_not_more(tmp_path: Path) -> None:
    assert MAX_LOOP_SOURCE_BYTES == 8_000_000
    assert isinstance(_loop(tmp_path, Cutter(), source=MAX_LOOP_SOURCE_BYTES), Kept)
    cut = Cutter()
    refused = _loop(tmp_path, cut, source=MAX_LOOP_SOURCE_BYTES + 1)
    assert refused == Refused("Boom.ogg", "source size is not 1 to 8000000 bytes")
    assert cut.calls == []


def test_a_loop_over_600_kb_after_cutting_is_refused_with_its_size(
    tmp_path: Path,
) -> None:
    refused = _loop(tmp_path, Cutter(size=MAX_SOUND_BYTES + 1))
    assert refused == Refused("Boom.ogg", "loop is 600001 bytes, over 600000 bytes")


def test_a_loop_longer_than_the_file_is_refused(tmp_path: Path) -> None:
    cut = Cutter()
    assert isinstance(_loop(tmp_path, cut, duration=34.5), Kept)  # 8 + 25 + 1.5
    refused = _loop(tmp_path, cut, duration=34.4)
    assert refused == Refused(
        "Boom.ogg", "loop needs 34.5 seconds but the file has 34.4"
    )


def test_ffmpeg_that_fails_refuses_the_sound_with_its_reason(tmp_path: Path) -> None:
    refused = _loop(tmp_path, Cutter(error="ffmpeg is not installed"))
    assert refused == Refused("Boom.ogg", "ffmpeg is not installed")


def test_the_total_counts_cut_sizes_not_source_sizes(tmp_path: Path) -> None:
    reply = _reply("cc0", mime="application/ogg", size=99_000_000)
    info = _saved("copy-mp3")
    info["query"]["pages"][0]["videoinfo"][0]["duration"] = 120.0

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "HEAD":
            return httpx.Response(200, headers={"Content-Length": "7000000"})
        return httpx.Response(
            200, json=info if request.url.params["prop"] == "videoinfo" else reply
        )

    choices = [_loop_choice() for _ in range(4)]
    transport = httpx.MockTransport(handler)
    with PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client:
        assert len(check_sounds(client, choices, Cutter(500_000)).kept) == 4
        with pytest.raises(SoundBudgetError, match="2000004"):
            check_sounds(client, choices, Cutter(500_001))


def test_a_loop_whose_original_is_not_an_mp3_needs_an_mp3_copy(tmp_path: Path) -> None:
    reply = _reply("cc0", mime="application/ogg")
    info = _saved("copy-none")

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "GET"
        prop = request.url.params["prop"]
        return httpx.Response(200, json=info if prop == "videoinfo" else reply)

    transport = httpx.MockTransport(handler)
    with PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client:
        refused = check_sound(client, _loop_choice(), Cutter())
    assert refused == Refused("Boom.ogg", "has no MP3 copy")


def test_a_looped_mp3_that_commons_does_not_call_audio_mpeg_is_refused(
    tmp_path: Path,
) -> None:
    reply = _reply("cc0", mime="text/html", size=400_000)
    info = _saved("copy-mp3")
    cut = Cutter()

    def handler(request: httpx.Request) -> httpx.Response:
        prop = request.url.params["prop"]
        return httpx.Response(200, json=info if prop == "videoinfo" else reply)

    transport = httpx.MockTransport(handler)
    with PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client:
        choice = SoundChoice(
            "music-match", "Boom.mp3", "Upbeat", "2026-11-30", 8.0, 25.0, False
        )
        refused = check_sound(client, choice, cut)
    assert refused == Refused("Boom.mp3", "is not an MP3 file")
    assert cut.calls == []


def test_a_loop_whose_file_has_no_known_length_is_refused(tmp_path: Path) -> None:
    reply = _reply("cc0", mime="application/ogg", size=99_000_000)
    info = _saved("copy-mp3")
    del info["query"]["pages"][0]["videoinfo"][0]["duration"]
    cut = Cutter()

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "HEAD":
            return httpx.Response(200, headers={"Content-Length": "3600000"})
        prop = request.url.params["prop"]
        return httpx.Response(200, json=info if prop == "videoinfo" else reply)

    transport = httpx.MockTransport(handler)
    with PoliteClient(tmp_path, transport=transport, sleep=lambda _: None) as client:
        refused = check_sound(client, _loop_choice(), cut)
    assert refused == Refused("Boom.ogg", "has no known length")
    assert cut.calls == []


def test_a_cut_of_exactly_600_kb_is_kept(tmp_path: Path) -> None:
    kept = _loop(tmp_path, Cutter(size=MAX_SOUND_BYTES))
    assert isinstance(kept, Kept)
    assert kept.size == 600_000
