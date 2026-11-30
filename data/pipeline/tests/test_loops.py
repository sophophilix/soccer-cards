import subprocess
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import pytest

from soccer_cards_data.loops import (
    FFMPEG_TIMEOUT,
    LoopError,
    cut_loop,
    cut_loop_bytes,
    loop_command,
)

SOURCE = "https://upload.wikimedia.org/wikipedia/commons/a/ab/A (b) [c].ogg"


def test_the_command_cuts_crossfades_and_encodes_as_one_argument_list() -> None:
    args = loop_command(SOURCE, 8.0, 25.0, Path("/work/out.mp3"))
    head = "ffmpeg -nostdin -hide_banner -loglevel error -y -protocol_whitelist https,tls,tcp,crypto -ss 8 -t 26.5 -i"
    tail = "-map [out] -c:a libmp3lame -b:a 128k -ar 44100 /work/out.mp3"
    graph = (
        "[0:a]asplit=3[h][m][t];"
        "[h]atrim=0:1.5,asetpts=PTS-STARTPTS[h1];"
        "[m]atrim=1.5:25,asetpts=PTS-STARTPTS[m1];"
        "[t]atrim=25:26.5,asetpts=PTS-STARTPTS[t1];"
        "[t1][h1]acrossfade=d=1.5:c1=tri:c2=tri[x];"
        "[x][m1]concat=n=2:v=0:a=1[out]"
    )
    assert args == [*head.split(), SOURCE, "-filter_complex", graph, *tail.split()]


def test_a_clean_loop_filters_after_the_crossfade_in_the_same_run() -> None:
    out = Path("/work/out.mp3")
    plain = loop_command(SOURCE, 5.0, 18.0, out)
    clean = loop_command(SOURCE, 5.0, 18.0, out, clean=True)
    noise = "afftdn=nr=12,highpass=f=120,lowpass=f=3500,volume=0.8"
    old = "[x][m1]concat=n=2:v=0:a=1[out]"
    new = f"[x][m1]concat=n=2:v=0:a=1[c];[c]{noise}[out]"
    at = plain.index("-filter_complex") + 1
    assert plain[at].endswith(old)
    expected = [*plain[:at], plain[at].replace(old, new), *plain[at + 1 :]]
    assert clean == expected


class Runner:
    """A fake `subprocess.run` that writes `size` bytes to the output file."""

    def __init__(
        self, size: int = 400_000, code: int = 0, error: Exception | None = None
    ) -> None:
        self.size, self.code, self.error = size, code, error
        self.calls: list[tuple[Sequence[str], dict[str, Any]]] = []

    def __call__(
        self, args: Sequence[str], **kwargs: Any
    ) -> subprocess.CompletedProcess[str]:
        self.calls.append((args, kwargs))
        if self.error:
            raise self.error
        if self.code == 0:
            Path(args[-1]).write_bytes((b"ID3" + b"x" * self.size)[: self.size])
        return subprocess.CompletedProcess(args, self.code, "", "bad filter")


def test_cut_loop_returns_the_cut_size_and_runs_without_a_shell() -> None:
    run = Runner(size=400_123)
    assert cut_loop(SOURCE, 8.0, 25.0, run=run) == 400_123
    ((args, kwargs),) = run.calls
    assert args[0] == "ffmpeg"
    assert SOURCE in args
    assert kwargs["timeout"] == FFMPEG_TIMEOUT
    assert not kwargs.get("shell")


def test_a_loop_that_ffmpeg_cut_short_is_refused() -> None:
    cut = cut_loop_bytes(SOURCE, 8.0, 25.0, run=Runner(size=360_000))
    assert cut[:3] == b"ID3"  # 90 percent of 25 seconds at 128 kbps passes.
    assert len(cut) == 360_000
    with pytest.raises(LoopError, match="only 359999 bytes for 25 s"):
        cut_loop_bytes(SOURCE, 8.0, 25.0, run=Runner(size=359_999))


@pytest.mark.parametrize(
    ("run", "reason"),
    [
        (Runner(error=FileNotFoundError("ffmpeg")), "ffmpeg is not installed"),
        (Runner(code=1), "ffmpeg failed with exit 1: bad filter"),
        (
            Runner(error=subprocess.TimeoutExpired("ffmpeg", FFMPEG_TIMEOUT)),
            "ffmpeg took more than",
        ),
        (Runner(size=0), "ffmpeg wrote no sound"),
    ],
)
def test_ffmpeg_that_fails_raises_a_loop_error(run: Runner, reason: str) -> None:
    with pytest.raises(LoopError, match=reason):
        cut_loop_bytes(SOURCE, 8.0, 25.0, run=run)


@pytest.mark.parametrize(
    "source",
    ["file:/etc/passwd", "concat:a|b", "http://example.org/a.ogg", "local/a.ogg"],
)
def test_a_source_that_is_not_https_is_refused_before_ffmpeg_runs(source: str) -> None:
    run = Runner()
    with pytest.raises(LoopError, match="https"):
        cut_loop(source, 8.0, 25.0, run=run)
    assert run.calls == []


def test_given_bytes_ffmpeg_reads_a_local_file_and_makes_no_request() -> None:
    run = Runner(size=400_000)
    cut_loop_bytes(SOURCE, 8.0, 25.0, b"ID3xx", run=run)
    ((args, _),) = run.calls
    assert SOURCE not in args
    assert args[args.index("-protocol_whitelist") + 1] == "file"
    assert args[args.index("-i") + 1].endswith("source.bin")
    assert args.index("-f") + 1 == args.index("mp3")
    assert args.index("-f") < args.index("-i")  # The format applies to this input.


def test_a_remote_source_forces_no_input_format() -> None:
    run = Runner()
    cut_loop_bytes(SOURCE, 8.0, 25.0, run=run)
    ((args, _),) = run.calls
    assert "-f" not in args[: args.index("-i")]


@pytest.mark.parametrize("audio", [b"ID3\x04rest", b"\xff\xfbrest", b"\xff\xe3rest"])
def test_a_source_that_starts_like_an_mp3_is_cut(audio: bytes) -> None:
    run = Runner()
    cut_loop_bytes(SOURCE, 8.0, 25.0, audio, run=run)
    assert len(run.calls) == 1


@pytest.mark.parametrize("audio", [b"<html><body>", b"OggS", b"\xff", b"", b"\xff\x00"])
def test_a_source_that_does_not_start_like_an_mp3_is_refused_before_ffmpeg(
    audio: bytes,
) -> None:
    run = Runner()
    with pytest.raises(LoopError, match="does not start like an MP3"):
        cut_loop_bytes(SOURCE, 8.0, 25.0, audio, run=run)
    assert run.calls == []


def test_any_os_error_from_ffmpeg_becomes_a_loop_error() -> None:
    run = Runner(error=PermissionError("denied"))
    with pytest.raises(LoopError, match="ffmpeg could not run: denied"):
        cut_loop_bytes(SOURCE, 8.0, 25.0, run=run)
