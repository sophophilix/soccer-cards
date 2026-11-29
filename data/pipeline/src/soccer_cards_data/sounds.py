"""Check the licence of each listed Commons sound file (ADR 0015 D4 and D6)."""

import re
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, NamedTuple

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
    return _decide(choice, reply)


def _decide(choice: SoundChoice, reply: object) -> Kept | Refused:
    decision = decide(reply)
    if not isinstance(decision, Publish):
        return Refused(choice.file, decision.reason)
    if decision.license_code.startswith("CC-BY-SA-"):
        return Refused(choice.file, f"share-alike licence {decision.license_code}")
    info: dict[str, Any] = reply["query"]["pages"][0]["imageinfo"][0]  # type: ignore[index]
    if info.get("mime") != "audio/mpeg":
        return Refused(choice.file, "is not an MP3 file")
    size = info.get("size")
    if not isinstance(size, int) or not 0 < size <= MAX_SOUND_BYTES:
        return Refused(choice.file, f"size is not 1 to {MAX_SOUND_BYTES} bytes")
    if _CHILD.search(f"{choice.file} {_page_text(info)}"):
        return Refused(choice.file, "page describes a child")
    code, url = decision.license_code, decision.image_url
    return Kept(
        choice.role, choice.file, decision.source_uri, decision.author, code, url, size
    )


def _page_text(info: dict[str, Any]) -> str:
    """Return the description and categories the page shows, as plain text."""
    meta = info["extmetadata"]
    values = (
        meta.get(key, {}).get("value", "") for key in ("ImageDescription", "Categories")
    )
    return " ".join(plain_author(str(v).replace("|", " ")) for v in values)
