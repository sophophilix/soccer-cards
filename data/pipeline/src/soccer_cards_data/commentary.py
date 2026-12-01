"""Read the spoken commentary lines and their kept takes (ADR 0015, Amendments 2, 3).

`data/voice/lines.toml` says what each line is and `data/voice/chosen/<id>.mp3`
holds the take the lead kept. Nothing is fetched. The files are made on the
team's computer, so a missing or oversize one stops the build with its id.
"""

import json
import tomllib
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator  # type: ignore[import-untyped]
from referencing import Registry, Resource

from soccer_cards_data.loops import looks_like_mp3
from soccer_cards_data.validate import SCHEMA_DIR

VOICE_DIR = Path(__file__).resolve().parents[3] / "voice"
LINES_FILE = VOICE_DIR / "lines.toml"
CHOSEN_DIR = VOICE_DIR / "chosen"
MAX_CLIP_BYTES = 60_000  # One clip, as `commentary.schema.json` says.
CREDIT: dict[str, Any] = {
    "voices": "Computer voices made with Kokoro and Chatterbox",
    "programs": [
        {
            "title": "Kokoro v1.0",
            "licenseCode": "Apache-2.0",
            "sourceUri": "https://huggingface.co/hexgrad/Kokoro-82M",
        },
        {
            "title": "Chatterbox",
            "licenseCode": "MIT",
            "sourceUri": "https://github.com/resemble-ai/chatterbox",
        },
    ],
}
_OPTIONAL = ("level", "kind", "tags")


class CommentaryError(Exception):
    """A line or its clip can't be published. The message names the line id."""


@dataclass(frozen=True)
class Commentary:
    """Every line in `lines.toml` order, and each clip by its published path."""

    credit: dict[str, Any]
    lines: list[dict[str, Any]]
    clips: dict[str, bytes]


def load_commentary(
    lines_file: Path = LINES_FILE, chosen_dir: Path = CHOSEN_DIR
) -> Commentary:
    """Return the commentary, checked against its schema and the kept files.

    Raises:
        CommentaryError: There are no lines, an id repeats, a line has no
            chosen file or a chosen file has no line, a clip is over 60,000
            bytes or is not an MP3, or an entry breaks the schema.
    """
    rows = _rows(lines_file)
    if not rows:
        raise CommentaryError(f"{lines_file.name} has no lines")
    ids = [str(row.get("id")) for row in rows]
    for line_id in sorted({i for i in ids if ids.count(i) > 1}):
        raise CommentaryError(f"line {line_id} is repeated in {lines_file.name}")
    kept = {p.name: p for p in sorted(chosen_dir.glob("*")) if p.is_file()}
    for name in kept:
        if name.removesuffix(".mp3") not in ids or not name.endswith(".mp3"):
            raise CommentaryError(
                f"chosen file {name} has no line in {lines_file.name}"
            )
    entries, clips = [], {}
    for row, line_id in zip(rows, ids, strict=True):
        path = kept.get(f"{line_id}.mp3")
        if path is None:
            raise CommentaryError(f"line {line_id} has no chosen file")
        data = path.read_bytes()
        if not 0 < len(data) <= MAX_CLIP_BYTES:
            raise CommentaryError(
                f"line {line_id} clip is {len(data)} bytes, not 1 to {MAX_CLIP_BYTES}"
            )
        if not looks_like_mp3(data):
            raise CommentaryError(f"line {line_id} clip does not start like an MP3")
        entry = _entry(row, line_id, len(data))
        clips[entry["uri"]] = data
        entries.append(entry)
    return Commentary(CREDIT, entries, clips)


def _rows(lines_file: Path) -> list[dict[str, Any]]:
    body = tomllib.loads(lines_file.read_text(encoding="utf-8"))
    rows = body.get("lines", [])
    if not isinstance(rows, list) or not all(isinstance(r, dict) for r in rows):
        raise CommentaryError(f"{lines_file.name} lines must be a list of tables")
    return rows


def _entry(row: dict[str, Any], line_id: str, size: int) -> dict[str, Any]:
    entry: dict[str, Any] = {
        key: row[key] for key in ("id", "speaker", "event", "text") if key in row
    }
    entry |= {key: row[key] for key in _OPTIONAL if key in row}
    entry |= {"uri": f"commentary/{line_id}.mp3", "bytes": size}
    errors = sorted(_validator().iter_errors(entry), key=str)
    if errors:
        reason = ascii(errors[0].message[:200])
        raise CommentaryError(f"line {line_id} {errors[0].json_path}: {reason}")
    return entry


@cache
def _validator() -> Draft202012Validator:
    """Return a validator for one `commentaryLine`."""
    schemas = {
        p.name: json.loads(p.read_text(encoding="utf-8"))
        for p in sorted(SCHEMA_DIR.glob("*.schema.json"))
    }
    registry: Registry[Any] = Registry().with_resources(
        (name, Resource.from_contents(body)) for name, body in schemas.items()
    )
    schema = {"$ref": "commentary.schema.json#/$defs/commentaryLine"}
    return Draft202012Validator(schema, registry=registry)
