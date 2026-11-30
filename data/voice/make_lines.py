"""Voice the commentary lines on the team's computer (ADR 0015, Amendment 2).

Kokoro makes a reference clip of each base voice. Chatterbox then speaks every
line in that voice. Nothing here runs in CI, on the site or in the pipeline.
The voice packages are imported only when takes are made, so the line list
rules can be tested without them.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import tomllib
import urllib.request
from pathlib import Path
from typing import Any

HERE = Path(__file__).parent
CACHE = Path.home() / ".cache" / "soccer-cards-voice"
RELEASE = (
    "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
)
MODEL_SHA256 = {
    "kokoro-v1.0.onnx": (
        "7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5"
    ),
    "voices-v1.0.bin": (
        "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"
    ),
}
REFERENCE_TEXT = (
    "The sun is out over the pitch today, and the two teams are walking "
    "calmly onto the grass."
)
# speaker: (Kokoro voice, Kokoro language)
BASE_VOICES = {"lead": ("am_onyx", "en-us"), "second": ("bm_daniel", "en-gb")}
# Chatterbox feeling settings: (exaggeration, cfg_weight)
LEAD_FEELING = {"calm": (0.6, 0.45), "building": (0.8, 0.35), "huge": (1.1, 0.3)}
SECOND_FEELING = (0.5, 0.5)
SECOND_GOAL_FEELING = (0.8, 0.4)

LEVELS = ("calm", "building", "huge")
KINDS = ("feeling", "view")
TAGS = frozenset(
    {"any", "late-goal", "equaliser", "second-miss", "big-lead", "first-goal"}
)
# The levels a lead event can reach.
LEAD_LEVELS: dict[str, tuple[str, ...]] = {
    "kickoff": LEVELS[:2],
    "ball-won": LEVELS[:2],
    "shot": LEVELS,
    "goal": LEVELS,
    "save": LEVELS,
    "wide": LEVELS,
    "halftime": LEVELS[:2],
    "fulltime": LEVELS,
    "pk-goal": LEVELS,
    "pk-save": LEVELS,
    "pk-miss": LEVELS,
}
# Events where the second commentator must give both kinds of answer.
SECOND_EVENTS = ("goal", "wide", "save", "kickoff", "fulltime")
EVENTS = frozenset(LEAD_LEVELS)


class LineError(ValueError):
    """A line breaks a rule. The message starts with the line's id."""


class ChecksumError(RuntimeError):
    """A file's SHA-256 is not the expected one."""


def _fail(line: dict[str, Any], why: str) -> LineError:
    return LineError(f"{line.get('id', '?')}: {why}")


def check_lines(lines: list[dict[str, Any]]) -> None:
    """Check each line against the list rules.

    Raises:
        LineError: With the id of the first line that breaks a rule.
    """
    seen: set[str] = set()
    for line in lines:
        if line.get("id") in seen:
            raise _fail(line, "duplicate id")
        seen.add(str(line.get("id")))
        if line.get("event") not in EVENTS:
            raise _fail(line, f"unknown event {line.get('event')!r}")
        text = str(line.get("text", ""))
        if not text.strip() or any(c.isdigit() for c in text):
            raise _fail(line, "text is empty or has a digit; spell numbers out")
        speaker = line.get("speaker")
        if speaker == "lead":
            if line.get("level") not in LEAD_LEVELS[line["event"]]:
                raise _fail(line, f"level {line.get('level')!r} not reachable")
            if "tags" in line or "kind" in line:
                raise _fail(line, "a lead line has a level, not tags or a kind")
        elif speaker == "second":
            if "level" in line:
                raise _fail(line, "a second line has tags, not a level")
            if line.get("kind") not in KINDS:
                raise _fail(line, f"unknown kind {line.get('kind')!r}")
            tags = line.get("tags")
            if not tags or not set(tags) <= TAGS:
                raise _fail(line, f"unknown or missing tags {tags!r}")
        else:
            raise _fail(line, f"unknown speaker {speaker!r}")


def check_coverage(lines: list[dict[str, Any]]) -> None:
    """Check that every event has lines at every level it can reach.

    Raises:
        LineError: When a lead level or a second answer kind has no line.
    """
    for event, levels in LEAD_LEVELS.items():
        for level in levels:
            if not any(
                (ln["speaker"], ln["event"], ln.get("level")) == ("lead", event, level)
                for ln in lines
            ):
                raise LineError(f"no lead line for {event} at {level}")
    for event in SECOND_EVENTS:
        for kind in KINDS:
            if not any(
                (ln["speaker"], ln["event"], ln.get("kind")) == ("second", event, kind)
                for ln in lines
            ):
                raise LineError(f"no second line for {event} as {kind}")


def load_lines(path: Path) -> list[dict[str, Any]]:
    """Read and check a line list."""
    lines: list[dict[str, Any]] = tomllib.loads(path.read_text("utf-8"))["lines"]
    check_lines(lines)
    return lines


def seed_for(line_id: str, take: int) -> int:
    """Return the fixed seed of one take, so it can be made again exactly."""
    digest = hashlib.sha256(f"{line_id}:{take}".encode()).digest()
    return int.from_bytes(digest[:4], "big")


def feeling_for(line: dict[str, Any]) -> tuple[float, float]:
    """Return the Chatterbox (exaggeration, cfg_weight) for a line."""
    if line["speaker"] == "lead":
        return LEAD_FEELING[line["level"]]
    return (
        SECOND_GOAL_FEELING if line["event"] in ("goal", "pk-goal") else SECOND_FEELING
    )


def verify_sha256(path: Path, expected: str) -> None:
    """Refuse a file whose SHA-256 differs.

    Raises:
        ChecksumError: When the digest is not the expected one.
    """
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != expected:
        raise ChecksumError(f"{path.name}: SHA-256 is {digest}, expected {expected}")


def fetch_models() -> dict[str, Path]:
    """Download the Kokoro files to the cache and check them before use."""
    CACHE.mkdir(parents=True, exist_ok=True)
    paths: dict[str, Path] = {}
    for name, expected in MODEL_SHA256.items():
        path = CACHE / name
        if not path.exists():
            partial = path.with_suffix(".part")
            with urllib.request.urlopen(RELEASE + name, timeout=60) as reply:  # noqa: S310
                partial.write_bytes(reply.read())
            verify_sha256(partial, expected)
            partial.replace(path)
        verify_sha256(path, expected)
        paths[name] = path
    return paths


def make_references(paths: dict[str, Path]) -> dict[str, Path]:
    """Make one reference clip of each base voice with Kokoro."""
    import soundfile as sf
    from kokoro_onnx import Kokoro

    kokoro = Kokoro(str(paths["kokoro-v1.0.onnx"]), str(paths["voices-v1.0.bin"]))
    clips: dict[str, Path] = {}
    for speaker, (voice, lang) in BASE_VOICES.items():
        samples, rate = kokoro.create(REFERENCE_TEXT, voice=voice, speed=1.0, lang=lang)
        clips[speaker] = CACHE / f"reference-{voice}.wav"
        sf.write(clips[speaker], samples, rate)
    return clips


def make_takes(lines: list[dict[str, Any]], takes: int, out: Path) -> None:
    """Speak each line with Chatterbox and write mono MP3 takes and a manifest."""
    import soundfile as sf
    import torch
    from chatterbox.tts import ChatterboxTTS

    clips = make_references(fetch_models())
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    model = ChatterboxTTS.from_pretrained(device=device)
    out.mkdir(parents=True, exist_ok=True)
    manifest_path = out / "manifest.json"
    manifest: dict[str, Any] = (
        json.loads(manifest_path.read_text("utf-8")) if manifest_path.exists() else {}
    )
    for line in lines:
        exaggeration, cfg_weight = feeling_for(line)
        for take in range(1, takes + 1):
            seed = seed_for(line["id"], take)
            torch.manual_seed(seed)
            wav = model.generate(
                line["text"],
                audio_prompt_path=str(clips[line["speaker"]]),
                exaggeration=exaggeration,
                cfg_weight=cfg_weight,
            )
            name = f"{line['id']}-t{take}"
            sf.write(out / f"{name}.mp3", wav.squeeze().cpu().numpy(), model.sr)
            manifest[name] = {
                "text": line["text"],
                "voice": BASE_VOICES[line["speaker"]][0],
                "exaggeration": exaggeration,
                "cfg_weight": cfg_weight,
                "seed": seed,
            }
            manifest_path.write_text(
                json.dumps(manifest, indent=2, sort_keys=True) + "\n", "utf-8"
            )


def main() -> None:
    """Check the line list, then make the takes."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--takes", type=int, default=3)
    parser.add_argument("--only", help="make the takes of one line id again")
    args = parser.parse_args()
    lines = load_lines(HERE / "lines.toml")
    check_coverage(lines)
    if args.only:
        lines = [ln for ln in lines if ln["id"] == args.only]
        if not lines:
            parser.error(f"no line with id {args.only!r}")
    make_takes(lines, args.takes, HERE / "takes")


if __name__ == "__main__":
    main()
