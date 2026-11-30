"""Cut a seamless loop from a checked sound with ffmpeg (ADR 0015 D4, D6).

ffmpeg runs at build time only. The cut reads the Commons file, by address or
from bytes the caller downloaded, and writes a temporary MP3 that is measured
and then thrown away. ffmpeg's own requests are not paced and Wikimedia answers
them with HTTP 429, so the build downloads the file itself and passes the bytes.
"""

import subprocess  # nosec B404 - ffmpeg only, with an argument list
import tempfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

from soccer_cards_data.http import USER_AGENT

FFMPEG = "ffmpeg"
FADE_SECONDS = 1.5
FFMPEG_TIMEOUT = 120  # Seconds.
BIT_RATE = "128k"
BYTES_PER_SECOND = 16_000  # BIT_RATE, as bytes.
SHORTEST = 0.9  # A loop under this share of its length was cut short.
SAMPLE_RATE = "44100"
PROTOCOLS = "https,tls,tcp,crypto"  # Never file:, concat: or a playlist.
LOCAL_PROTOCOLS = "file"  # Only for the one file this module writes itself.

Runner = Callable[..., "subprocess.CompletedProcess[str]"]


class LoopError(Exception):
    """ffmpeg could not cut the loop. The message is the reason."""


def _num(value: float) -> str:
    return f"{value:g}"


def loop_command(
    source: str,
    start: float,
    seconds: float,
    out: Path,
    protocols: str = PROTOCOLS,
) -> list[str]:
    """Return the ffmpeg arguments for a loop of `seconds` from `start`.

    It cuts `seconds + 1.5` and crossfades the last 1.5 seconds into the
    first 1.5, so the end of the loop runs on into its start.
    """
    total = seconds + FADE_SECONDS
    fade = _num(FADE_SECONDS)
    graph = (
        "[0:a]asplit=3[h][m][t];"
        f"[h]atrim=0:{fade},asetpts=PTS-STARTPTS[h1];"
        f"[m]atrim={fade}:{_num(seconds)},asetpts=PTS-STARTPTS[m1];"
        f"[t]atrim={_num(seconds)}:{_num(total)},asetpts=PTS-STARTPTS[t1];"
        f"[t1][h1]acrossfade=d={fade}:c1=tri:c2=tri[x];"
        "[x][m1]concat=n=2:v=0:a=1[out]"
    )
    quiet = ["-nostdin", "-hide_banner", "-loglevel", "error", "-y"]
    quiet += ["-protocol_whitelist", protocols]
    encode = f"-map [out] -c:a libmp3lame -b:a {BIT_RATE} -ar {SAMPLE_RATE}".split()
    # Wikimedia refuses ffmpeg's own User-Agent with HTTP 429.
    cut = ["-ss", _num(start), "-t", _num(total)]
    if source.startswith("https://"):  # The option is for HTTP inputs only.
        cut += ["-user_agent", USER_AGENT]
    cut += ["-i", source]
    return [FFMPEG, *quiet, *cut, "-filter_complex", graph, *encode, str(out)]


def cut_loop(
    source: str,
    start: float,
    seconds: float,
    run: Runner = subprocess.run,
) -> int:
    """Cut the loop and return the size of the MP3 in bytes.

    Raises:
        LoopError: As `cut_loop_bytes`.
    """
    return len(cut_loop_bytes(source, start, seconds, run=run))


def cut_loop_bytes(
    source: str,
    start: float,
    seconds: float,
    audio: bytes | None = None,
    run: Runner = subprocess.run,
) -> bytes:
    """Cut the loop and return the MP3.

    With `audio`, the cut reads those bytes and `source` only names where they
    came from. Without it, ffmpeg fetches `source` itself.

    Raises:
        LoopError: the source is not https, ffmpeg is missing, failed, timed out or wrote nothing.
    """
    if not source.startswith("https://"):
        raise LoopError("the sound source must be an https:// address")
    with tempfile.TemporaryDirectory() as folder:
        out = Path(folder) / "loop.mp3"
        if audio is None:
            args = loop_command(source, start, seconds, out)
        else:
            local = Path(folder) / "source.bin"
            local.write_bytes(audio)
            args = loop_command(str(local), start, seconds, out, LOCAL_PROTOCOLS)
        try:
            done: Any = run(
                args,
                capture_output=True,
                text=True,
                timeout=FFMPEG_TIMEOUT,
                check=False,
            )
        except FileNotFoundError as exc:
            raise LoopError("ffmpeg is not installed") from exc
        except subprocess.TimeoutExpired as exc:
            raise LoopError(f"ffmpeg took more than {FFMPEG_TIMEOUT} seconds") from exc
        if done.returncode != 0:
            detail = (done.stderr or "").strip()[:200]
            raise LoopError(f"ffmpeg failed with exit {done.returncode}: {detail}")
        data = out.read_bytes() if out.exists() else b""
        if not data:
            raise LoopError("ffmpeg wrote no sound")
        # ffmpeg can end at once with exit 0 when the host refuses it part way.
        if len(data) < SHORTEST * seconds * BYTES_PER_SECOND:
            raise LoopError(f"ffmpeg wrote only {len(data)} bytes for {seconds:g} s")
        return data
