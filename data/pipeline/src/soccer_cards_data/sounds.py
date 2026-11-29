"""Check the licence of each listed Commons sound file (ADR 0015 D4 and D6).

A file is kept only with a complete credit: its file page, its author as plain
text and a licence that is CC0, public domain or CC BY. Share-alike is refused,
as is a file that is too big or that is a recording of a child. Nothing here
downloads the sound; the build does that later (T-0233).
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass

from soccer_cards_data.commons import API_URL, Publish, decide, plain_author
from soccer_cards_data.grades import SoundChoice
from soccer_cards_data.http import PoliteClient, mediawiki_error

MAX_SOUND_BYTES = 600_000  # One file (ADR 0015 D6 sets 2 MB for all of them).
MAX_TOTAL_BYTES = 2_000_000  # All kept files together.
MP3_MIME = "audio/mpeg"
# A page that names a child, in its text or its categories (ADR 0015 D4).
# Whole words only, so "chilly" and "boyish" pass. Too many hits are safe.
_CHILD = re.compile(
    r"\b(child|children|childs|kid|kids|boy|boys|girl|girls|toddler|toddlers"
    r"|baby|babies|infant|infants|kindergarten|schoolchild|schoolchildren"
    r"|pupil|pupils)\b",
    re.IGNORECASE,
)


class SoundBudgetError(Exception):
    """The kept sounds together are over the size budget."""


@dataclass(frozen=True)
class Kept:
    """The sound may be published with this credit."""

    role: str
    file: str  # The Commons file name, as listed.
    source_uri: str  # The Commons file page.
    author: str  # Plain text, matching the schema's pattern.
    license_code: str  # CC0-1.0, CC-PDM-1.0 or a CC-BY id.
    audio_url: str  # The original file on upload.wikimedia.org.
    size: int  # Bytes.


@dataclass(frozen=True)
class Refused:
    """The sound is not used, for the reason given."""

    file: str
    reason: str


@dataclass(frozen=True)
class SoundReport:
    """Every listed sound, kept or refused, in list order."""

    kept: tuple[Kept, ...]
    refused: tuple[Refused, ...]


def check_sounds(client: PoliteClient, choices: Sequence[SoundChoice]) -> SoundReport:
    """Check each listed sound, then the size of the kept ones together.

    Raises:
        FetchError: Commons could not be asked. That fails the run.
        SoundBudgetError: The kept files are over `MAX_TOTAL_BYTES` together.
    """
    kept: list[Kept] = []
    refused: list[Refused] = []
    for choice in choices:
        outcome = check_sound(client, choice)
        if isinstance(outcome, Kept):
            kept.append(outcome)
        else:
            refused.append(outcome)
    total = sum(sound.size for sound in kept)
    if total > MAX_TOTAL_BYTES:
        names = ", ".join(sound.file for sound in kept)
        raise SoundBudgetError(
            f"kept sounds {names} are {total} bytes together, "
            f"over the {MAX_TOTAL_BYTES} byte limit"
        )
    return SoundReport(tuple(kept), tuple(refused))


def check_sound(client: PoliteClient, choice: SoundChoice) -> Kept | Refused:
    """Fetch the metadata of `File:<file>` and decide keep or refuse.

    Raises:
        FetchError: Commons could not be asked, or answered with an error.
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
    return _decide(choice, reply)


def _decide(choice: SoundChoice, reply: object) -> Kept | Refused:
    decision = decide(reply)
    if not isinstance(decision, Publish):
        return Refused(choice.file, decision.reason)
    if decision.license_code.startswith("CC-BY-SA-"):
        return Refused(choice.file, f"share-alike licence {decision.license_code}")
    info = _imageinfo(reply)
    if info.get("mime") != MP3_MIME:
        return Refused(choice.file, "is not an MP3 file")
    size = info.get("size")
    if not isinstance(size, int) or isinstance(size, bool) or size < 1:
        return Refused(choice.file, "size is missing")
    if size > MAX_SOUND_BYTES:
        return Refused(choice.file, f"is larger than {MAX_SOUND_BYTES} bytes")
    if _CHILD.search(f"{choice.file} {_page_text(info)}"):
        return Refused(choice.file, "page describes a child")
    return Kept(
        role=choice.role,
        file=choice.file,
        source_uri=decision.source_uri,
        author=decision.author,
        license_code=decision.license_code,
        audio_url=decision.image_url,
        size=size,
    )


def _imageinfo(reply: object) -> dict[str, object]:
    """Return the first `imageinfo` item. `decide` has already read it."""
    query = reply.get("query") if isinstance(reply, dict) else None
    pages = query.get("pages") if isinstance(query, dict) else None
    page = pages[0] if isinstance(pages, list) and pages else None
    infos = page.get("imageinfo") if isinstance(page, dict) else None
    info = infos[0] if isinstance(infos, list) and infos else None
    return info if isinstance(info, dict) else {}


def _page_text(info: dict[str, object]) -> str:
    """Return the description and categories the file page shows, as plain text."""
    meta = info.get("extmetadata")
    if not isinstance(meta, dict):
        return ""
    parts: list[str] = []
    for key in ("ImageDescription", "Categories"):
        value = meta.get(key)
        text = value.get("value") if isinstance(value, dict) else None
        if isinstance(text, str):
            parts.append(plain_author(text.replace("|", " ")))
    return " ".join(parts)
