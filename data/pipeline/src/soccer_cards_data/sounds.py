"""Check the licence of each listed Commons sound file (ADR 0015 D4 and D6)."""

import re
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from typing import Any, NamedTuple
from urllib.parse import urlsplit

from soccer_cards_data.commons import API_URL, Publish, decide, plain_author
from soccer_cards_data.grades import SoundChoice
from soccer_cards_data.http import PoliteClient, mediawiki_error

MAX_SOUND_BYTES = 600_000  # One file.
MAX_TOTAL_BYTES = 2_000_000  # All kept files together.
# A page that names a child (ADR 0015 D4). Whole words, so "chilly" passes.
_CHILD = re.compile(
    r"\b(child|children|kids?|boys?|girls?|toddlers?|baby|babies|infants?"
    r"|kindergarten|schoolchild(ren)?|pupils?)\b",
    re.IGNORECASE,
)


class SoundBudgetError(Exception):
    """The kept sounds together are over the size budget."""


@dataclass(frozen=True)
class Kept:
    """The sound may be published with this credit."""

    role: str
    file: str
    source_uri: str  # The Commons file page.
    author: str  # Plain text.
    license_code: str
    audio_url: str  # On upload.wikimedia.org.
    size: int  # Bytes.


@dataclass(frozen=True)
class Refused:
    """The sound is not used, for the reason given."""

    file: str
    reason: str


class SoundReport(NamedTuple):
    """Every listed sound, kept or refused, in list order."""

    kept: list[Kept]
    refused: list[Refused]


def check_sounds(client: PoliteClient, choices: Sequence[SoundChoice]) -> SoundReport:
    """Check each listed sound, then the size of the kept ones together.

    Raises:
        SoundBudgetError: The kept files are over `MAX_TOTAL_BYTES` together.
    """
    results = [check_sound(client, choice) for choice in choices]
    kept = [r for r in results if isinstance(r, Kept)]
    refused = [r for r in results if isinstance(r, Refused)]
    total = sum(sound.size for sound in kept)
    if total > MAX_TOTAL_BYTES:
        names = ", ".join(sound.file for sound in kept)
        raise SoundBudgetError(
            f"kept sounds {names} are {total} bytes together, "
            f"over the {MAX_TOTAL_BYTES} byte limit"
        )
    return SoundReport(kept, refused)


def check_sound(client: PoliteClient, choice: SoundChoice) -> Kept | Refused:
    """Fetch the metadata of `File:<file>` and decide keep or refuse.

    Raises:
        FetchError: Commons could not be asked. That fails the run.
    """
    params = {
        "action": "query",
        "format": "json",
        "formatversion": "2",
        "prop": "imageinfo",
        "iiprop": "extmetadata|url|size|mime",
        "iiextmetadatafilter": (
            "Artist|LicenseShortName|License|NonFree|ImageDescription|Categories"
        ),
        "iiextmetadatalanguage": "en",
        "titles": f"File:{choice.file}",
    }
    # Never cached: a file deleted or relicensed on Commons drops on the next run.
    reply = client.get_json(API_URL, params, check=mediawiki_error, cache=False)
    decision = decide(reply)
    if not isinstance(decision, Publish):
        return Refused(choice.file, decision.reason)
    if decision.license_code.startswith("CC-BY-SA-"):
        return Refused(choice.file, f"share-alike licence {decision.license_code}")
    info: dict[str, Any] = reply["query"]["pages"][0]["imageinfo"][0]  # type: ignore[index]
    if _CHILD.search(f"{choice.file} {_page_text(info)}"):
        return Refused(choice.file, "page describes a child")
    if choice.file.lower().endswith(".mp3"):
        if info.get("mime") != "audio/mpeg":
            return Refused(choice.file, "is not an MP3 file")
        url, size = decision.image_url, info.get("size")
    else:
        # The site serves Commons' MP3 copy, so the copy's size is what counts.
        copy = _mp3_copy(client, choice.file)
        if isinstance(copy, Refused):
            return copy
        url, size = copy, client.head(copy)
        if size is None:
            return Refused(choice.file, "MP3 copy is not ready: it has no size")
    if not isinstance(size, int) or not 0 < size <= MAX_SOUND_BYTES:
        return Refused(choice.file, f"size is not 1 to {MAX_SOUND_BYTES} bytes")
    code = decision.license_code
    return Kept(
        choice.role, choice.file, decision.source_uri, decision.author, code, url, size
    )


def _mp3_copy(client: PoliteClient, file: str) -> str | Refused:
    """Return the address of Commons' MP3 copy of `file`, or why there is none."""
    params = {
        "action": "query",
        "format": "json",
        "formatversion": "2",
        "prop": "videoinfo",
        "viprop": "derivatives|size|mime|url",
        "titles": f"File:{file}",
    }
    reply = client.get_json(API_URL, params, check=mediawiki_error, cache=False)
    for source in _derivative_sources(reply):
        parts = urlsplit(source)
        if parts.scheme != "https" or parts.hostname != "upload.wikimedia.org":
            return Refused(file, "MP3 copy is not on upload.wikimedia.org")
        return source
    return Refused(file, "has no MP3 copy")


def _derivative_sources(reply: object) -> Iterator[str]:
    """Yield the address of each MP3 derivative in a `prop=videoinfo` reply."""
    try:
        derivatives = reply["query"]["pages"][0]["videoinfo"][0]["derivatives"]  # type: ignore[index]
    except (KeyError, IndexError, TypeError):
        return
    if not isinstance(derivatives, list):
        return
    for item in derivatives:
        if isinstance(item, dict):
            kind, source = item.get("type"), item.get("src")
            mp3 = isinstance(kind, str) and kind.startswith("audio/mpeg")
            if mp3 and isinstance(source, str):
                yield source


def _page_text(info: dict[str, Any]) -> str:
    """Return the description and categories the page shows, as plain text."""
    meta = info["extmetadata"]
    values = (
        meta.get(key, {}).get("value", "") for key in ("ImageDescription", "Categories")
    )
    return " ".join(plain_author(str(v).replace("|", " ")) for v in values)
