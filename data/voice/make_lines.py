"""Voice the commentary lines on the team's computer (ADR 0015, Amendment 2).

Kokoro makes a reference clip of each base voice, and Chatterbox speaks every
line in it. Not run in CI. The voice packages load late, so tests skip them.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess  # noqa: S404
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
CHATTERBOX_REPO = "ResembleAI/chatterbox"
CHATTERBOX_REVISION = "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18"
CHATTERBOX_SHA256 = {
    "ve.safetensors": "f0921cab452fa278bc25cd23ffd59d36f816d7dc5181dd1bef9751a7fb61f63c",
    "t3_cfg.safetensors": "914cb1696f47527fe8852ca8f1fe1fa63cb34f76f9c715e84e067b744dd0da81",
    "s3gen.safetensors": "2b78103c654207393955e4900aac14a12de8ef25f4b09424f1ef91941f161d4e",
    "tokenizer.json": (
        "d71e3a44eabb1784df9a68e9f95b251ecbf1a7af6a9f50835856b2ca9d8c14a5"
    ),
    "conds.pt": "6552d70568833628ba019c6b03459e77fe71ca197d5c560cef9411bee9d87f4e",
}
REFERENCE_TEXT = (
    "The sun is out over the pitch, and the teams walk calmly onto the grass."
)
BASE_VOICES = {"lead": ("am_onyx", "en-us"), "second": ("bm_daniel", "en-gb")}
LEAD_FEELING = {"calm": (0.6, 0.45), "building": (0.8, 0.35), "huge": (1.1, 0.3)}
SECOND_FEELING = (0.5, 0.5)
SECOND_GOAL_FEELING = (0.8, 0.4)

LEVELS = ("calm", "building", "huge")
KINDS = ("feeling", "view")
TAGS = {"any", "late-goal", "equaliser", "second-miss", "big-lead", "first-goal"}
LEAD_LEVELS: dict[str, tuple[str, ...]] = dict.fromkeys(
    ("shot", "goal", "save", "wide", "fulltime", "pk-goal", "pk-save", "pk-miss"),
    LEVELS,
) | dict.fromkeys(("kickoff", "ball-won", "halftime"), LEVELS[:2])


class LineError(ValueError):
    """A line breaks a rule. The message starts with the line's id."""


class ChecksumError(RuntimeError):
    """A file's SHA-256 is not the expected one."""


def _fail(line: dict[str, Any], why: str) -> LineError:
    return LineError(f"{line.get('id', '?')}: {why}")


def check_lines(lines: list[dict[str, Any]]) -> None:
    """Check each line against the list rules."""
    seen: set[str] = set()
    for line in lines:
        if line.get("id") in seen:
            raise _fail(line, "duplicate id")
        seen.add(str(line.get("id")))
        if line.get("event") not in LEAD_LEVELS:
            raise _fail(line, f"unknown event {line.get('event')!r}")
        if not re.fullmatch(r"[a-z0-9-]+", str(line.get("id"))):
            raise _fail(line, "id must match [a-z0-9-]+")
        if any(c.isdigit() for c in str(line.get("text", "x"))):
            raise _fail(line, "text has a digit; spell numbers out")
        speaker = line.get("speaker")
        if speaker == "lead":
            if line.get("level") not in LEAD_LEVELS[line["event"]]:
                raise _fail(line, f"level {line.get('level')!r} not reachable")
            if "tags" in line or "kind" in line:
                raise _fail(line, "a lead line has no tags or kind")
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
    """Check every reachable lead level and second answer kind has a line."""
    have = {
        (ln["speaker"], ln["event"], ln.get("level") or ln.get("kind")) for ln in lines
    }
    for event, levels in LEAD_LEVELS.items():
        for level in levels:
            if ("lead", event, level) not in have:
                raise LineError(f"no lead line for {event} at {level}")
    for event in ("goal", "wide", "save", "kickoff", "fulltime"):
        for kind in KINDS:
            if ("second", event, kind) not in have:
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
    goal = line["event"] in ("goal", "pk-goal")
    return SECOND_GOAL_FEELING if goal else SECOND_FEELING


def verify_sha256(path: Path, expected: str) -> None:
    """Refuse a file whose SHA-256 differs."""
    with path.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    if digest != expected:
        raise ChecksumError(f"{path.name}: SHA-256 is {digest}, expected {expected}")


def fetch_chatterbox() -> Path:
    """Download the pinned Chatterbox files, check each, and return their folder."""
    from huggingface_hub import hf_hub_download

    paths = [
        Path(hf_hub_download(CHATTERBOX_REPO, name, revision=CHATTERBOX_REVISION))
        for name in CHATTERBOX_SHA256
    ]
    for path in paths:
        verify_sha256(path, CHATTERBOX_SHA256[path.name])
    return paths[0].parent


def fetch_models() -> dict[str, Path]:
    """Download the Kokoro files to the cache and check them before use."""
    CACHE.mkdir(parents=True, exist_ok=True)
    paths = {name: CACHE / name for name in MODEL_SHA256}
    for name, path in paths.items():
        if not path.exists():
            with urllib.request.urlopen(RELEASE + name, timeout=60) as reply:  # noqa: S310
                path.write_bytes(reply.read())
        verify_sha256(path, MODEL_SHA256[name])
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
    """Speak each line and write mono MP3 takes, each with a JSON seed record."""
    import soundfile as sf
    import torch
    from chatterbox.tts import ChatterboxTTS

    clips = make_references(fetch_models())
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    model = ChatterboxTTS.from_local(fetch_chatterbox(), device)
    out.mkdir(parents=True, exist_ok=True)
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
            wav_path = out / f"{name}.wav"
            sf.write(wav_path, wav.squeeze().cpu().numpy(), model.sr)
            subprocess.run(  # noqa: S603
                ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path)]  # noqa: S607
                + ["-ac", "1", "-b:a", "48k", str(wav_path.with_suffix(".mp3"))],
                check=True,
                timeout=120,
            )
            wav_path.unlink()
            record = {
                "text": line["text"],
                "voice": BASE_VOICES[line["speaker"]][0],
                "exaggeration": exaggeration,
                "cfg_weight": cfg_weight,
                "seed": seed,
            }
            (out / f"{name}.json").write_text(json.dumps(record, indent=1) + "\n")


def load_picks(path: Path) -> list[dict[str, Any]]:
    """Read the lead's picks: one `{ id, take, seed }` per line."""
    picks: list[dict[str, Any]] = tomllib.loads(path.read_text("utf-8"))["picks"]
    return picks


def check_picks(lines: list[dict[str, Any]], picks: list[dict[str, Any]]) -> None:
    """Check the picks name each line once, each with a take from 1 to 3."""
    known = {ln["id"] for ln in lines}
    seen: set[str] = set()
    for pick in picks:
        pick_id = str(pick.get("id"))
        if pick_id in seen:
            raise LineError(f"{pick_id}: picked twice")
        seen.add(pick_id)
        if pick_id not in known:
            raise LineError(f"{pick_id}: no such line")
        if pick.get("take") not in (1, 2, 3):
            raise LineError(f"{pick_id}: take {pick.get('take')!r} is not 1 to 3")
    for missing in sorted(known - seen):
        raise LineError(f"{missing}: no pick")


def keep_takes(picks: list[dict[str, Any]], takes: Path, out: Path) -> None:
    """Write each chosen take as a mono 32 kbps MP3 without tags."""
    out.mkdir(parents=True, exist_ok=True)
    for pick in picks:
        name = f"{pick['id']}-t{pick['take']}"
        mp3, record = takes / f"{name}.mp3", takes / f"{name}.json"
        if not mp3.is_file() or not record.is_file():
            raise LineError(f"{pick['id']}: take file {name} is missing")
        if json.loads(record.read_text("utf-8")).get("seed") != pick["seed"]:
            raise LineError(f"{pick['id']}: seed in {name}.json differs from picks")
        subprocess.run(  # noqa: S603
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp3)]  # noqa: S607
            + ["-map_metadata", "-1", "-write_xing", "0", "-id3v2_version", "0"]
            + ["-ac", "1", "-b:a", "32k", str(out / f"{pick['id']}.mp3")],
            check=True,
            timeout=120,
        )


def main() -> None:
    """Check the line list, then make the takes or keep the chosen ones."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--keep", action="store_true", help="keep the picked takes")
    parser.add_argument("--from-dir", type=Path, default=HERE / "takes")
    parser.add_argument("--takes", type=int, default=3)
    parser.add_argument("--only", help="make the takes of one line id again")
    args = parser.parse_args()
    lines = load_lines(HERE / "lines.toml")
    check_coverage(lines)
    if args.keep:
        picks = load_picks(HERE / "picks.toml")
        check_picks(lines, picks)
        keep_takes(picks, args.from_dir, HERE / "chosen")
        return
    if args.only:
        lines = [ln for ln in lines if ln["id"] == args.only]
        if not lines:
            parser.error(f"--only: no line has the id {args.only!r}")
    make_takes(lines, args.takes, HERE / "takes")


if __name__ == "__main__":
    main()
