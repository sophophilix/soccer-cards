import json
import re
from pathlib import Path

import pytest

from soccer_cards_data.grades import (
    SOUND_ROLE,
    GradeFileError,
    SoundChoice,
    load_club_corrections,
    load_grades,
    load_overrides,
    load_photo_choices,
    load_sound_choices,
)
from soccer_cards_data.ratings import (
    GOALKEEPER_RATINGS,
    OUTFIELD_RATINGS,
    Position,
    compute_card,
)


def player(qid: str = "Q1", group: str = "outfield", **lines: str) -> str:
    names = OUTFIELD_RATINGS if group == "outfield" else GOALKEEPER_RATINGS
    body = [lines.get(n, f'{n} = [3, "Known for long passes"]') for n in names]
    body += [line for name, line in lines.items() if name not in names]
    return "\n".join([f"[{group}.{qid}]", *body, ""])


def write(tmp_path: Path, name: str, text: str) -> Path:
    (tmp_path / name).write_text(text, encoding="utf-8")
    return tmp_path / name


def test_the_real_files_load_and_feed_the_formula() -> None:
    players = load_grades()
    overrides = load_overrides(players)
    keepers = [p for p in players.values() if p.group == "goalkeeper"]
    assert (len(players), len(keepers)) == (253, 31)
    assert sum(o.tier == "ICON" for o in overrides.values()) >= 2
    for entry in players.values():
        keeper = entry.group == "goalkeeper"
        compute_card(Position.GOALKEEPER if keeper else Position.FORWARD, entry.grades)


@pytest.mark.parametrize(
    ("text", "error"),
    [
        (player(qid="X1"), "X1: must be a Wikidata Q-id"),
        (player(pace='pace = [6, "Fast"]'), "Q1.pace: must be a grade from 1 to 5"),
        (player(pace='pace = [true, "Fast"]'), "Q1.pace: must be"),
        (player(pace=""), "Q1: needs exactly the outfield grades"),
        (player(group="goalkeeper", pace="pace = [3, 'x']"), "exactly the goalkeeper"),
        (player(group="striker"), "striker: must be one of outfield, goalkeeper"),
        (player(pace='pace = [3, "  "]'), "Q1.pace: needs a reason"),
        (player(pace='pace = [3, "Fast <b>"]'), "Q1.pace: must be plain text"),
        (player(pace='pace = [3, "Fast\\nvery"]'), "Q1.pace: must be plain text"),
        (player(pace=f'pace = [3, "{"a" * 161}"]'), "Q1.pace: is longer than"),
        (player(pace='pace = [3, "Fast, 91"]'), "Q1.pace: has a number under 100"),
        (player(pace='pace = [3, "Fast in Ultimate Team"]'), "names a video game"),
        (player(pace='pace = [3, "Fast, says Panini"]'), "names a video game"),
        (player(pace='pace = [3, "Fast in FIFA"]'), "names a video game"),
        (player(pace='pace = [3, "Fast on SoFIFA"]'), "names a video game"),
        (player(pace='pace = [3, "Fast on FUTBIN"]'), "names a video game"),
        (player(pace='pace = [3, "Fast on WhoScored"]'), "names a video game"),
        (player(pace='pace = [3, "Fast on SofaScore"]'), "names a video game"),
        (player() + player(group="goalkeeper"), "Q1: is listed twice"),
        ("[outfield.Q1\n", "p.toml: is not valid TOML"),
    ],
)
def test_a_bad_grade_file_is_refused(tmp_path: Path, text: str, error: str) -> None:
    with pytest.raises(GradeFileError, match=error):
        load_grades(write(tmp_path, "p.toml", text))


@pytest.mark.parametrize(
    ("text", "error"),
    [
        ('Q2 = { tier = "ICON", reason = "Great" }', "Q2: is not in the grade file"),
        ('Q1 = { tier = "GOAT", reason = "Great" }', "Q1: must be one of BASE"),
        ('Q1 = { tier = "ICON" }', "Q1: must be { tier = ..., reason = ... }"),
        ('Q1 = { tier = "ICON", reason = "Top 10" }', "Q1: has a number"),
        ('Q01 = { tier = "ICON", reason = "Great" }', "Q01: must be a Wikidata"),
    ],
)
def test_a_bad_override_is_refused(tmp_path: Path, text: str, error: str) -> None:
    players = load_grades(write(tmp_path, "p.toml", player()))
    with pytest.raises(GradeFileError, match=error):
        load_overrides(players, write(tmp_path, "o.toml", text))


@pytest.mark.parametrize("reason", ["The Best FIFA Men's Player", "FIFA World Cup"])
def test_fifa_as_the_governing_body_is_allowed(tmp_path: Path, reason: str) -> None:
    players = load_grades(write(tmp_path, "p.toml", player()))
    path = write(tmp_path, "o.toml", f'Q1 = {{ tier = "ICON", reason = "{reason}" }}')
    assert load_overrides(players, path)["Q1"].tier == "ICON"


def test_a_photo_entry_is_an_avatar_or_a_named_file(tmp_path: Path) -> None:
    players = load_grades(write(tmp_path, "p.toml", player() + player("Q3")))
    path = write(
        tmp_path,
        "ph.toml",
        'Q1 = { photo = "avatar", reason = "A promotional shot" }\n'
        'Q3 = { photo = "Some Player 2020.jpg", reason = "A clearer shot" }\n',
    )
    choices = load_photo_choices(players, path)
    assert choices["Q1"].file is None
    assert choices["Q3"].file == "Some Player 2020.jpg"


@pytest.mark.parametrize(
    ("text", "error"),
    [
        ('Q1 = { photo = "avatar" }', "Q1: must be { photo = ..., reason = ... }"),
        ('Q1 = { photo = "avatar", reason = " " }', "Q1: needs a reason"),
        ('Q2 = { photo = "avatar", reason = "Bad" }', "Q2: is not in the grade file"),
        ('Q1 = { photo = "File:A.jpg", reason = "Bad" }', "Q1: must be avatar or"),
        ('Q1 = { photo = "A|B.jpg", reason = "Bad" }', "Q1: must be avatar or"),
    ],
)
def test_a_bad_photo_entry_is_refused(tmp_path: Path, text: str, error: str) -> None:
    players = load_grades(write(tmp_path, "p.toml", player()))
    with pytest.raises(GradeFileError, match=error):
        load_photo_choices(players, write(tmp_path, "ph.toml", text))


def test_the_real_photo_file_removes_schmeichels_photo() -> None:
    choices = load_photo_choices(load_grades())
    assert choices["Q182314"].file is None


def _sound(**changes: str) -> str:
    fields = {
        "role": "crowd",
        "file": "Crowd clapping.mp3",
        "reason": "Warm clapping for the match",
        "checked": "2026-11-30",
    }
    fields |= changes
    body = [f'{key} = "{value}"' for key, value in fields.items() if value != "<none>"]
    return "\n".join(["[[sound]]", *body, ""])


def test_sound_entries_load_in_file_order(tmp_path: Path) -> None:
    text = _sound() + _sound(role="line-kick-off", file="Kick off.mp3")
    sounds = load_sound_choices(write(tmp_path, "s.toml", text))
    assert sounds == [
        SoundChoice("crowd", "Crowd clapping.mp3", "Warm clapping for the match", DAY),
        SoundChoice(
            "line-kick-off", "Kick off.mp3", "Warm clapping for the match", DAY
        ),
    ]


def test_an_empty_sound_file_is_an_empty_list(tmp_path: Path) -> None:
    assert load_sound_choices(write(tmp_path, "s.toml", "# none yet\n")) == []


DAY = "2026-11-30"


@pytest.mark.parametrize(
    ("text", "error"),
    [
        (_sound(role="applause"), "Crowd clapping.mp3: role must be one of"),
        (_sound(role="line-"), "Crowd clapping.mp3: role must be one of"),
        (_sound(role="line-Kick"), "Crowd clapping.mp3: role must be one of"),
        (_sound(file="Crowd.ogg"), "Crowd.ogg: file must be an .mp3 file name"),
        (_sound(file="File:Crowd.mp3"), "File:Crowd.mp3: file must be an .mp3"),
        (_sound(file="A|B.mp3"), "A|B.mp3: file must be an .mp3"),
        (_sound(reason="<none>"), "Crowd clapping.mp3: must be"),
        (_sound(reason=" "), "Crowd clapping.mp3: needs a reason"),
        (_sound(checked="30 Nov 2026"), "Crowd clapping.mp3: checked must be a date"),
        (_sound(checked="2026-02-30"), "Crowd clapping.mp3: checked must be a date"),
        (_sound() + _sound(role="kick"), "Crowd clapping.mp3: is listed twice"),
        (_sound() + "extra = 1\n", "Crowd clapping.mp3: must be"),
        ("sound = 3\n", "sound: must be a list of"),
        ("[[other]]\nrole = 'crowd'\n", "other: must be a list of"),
    ],
)
def test_a_bad_sound_entry_is_refused(tmp_path: Path, text: str, error: str) -> None:
    with pytest.raises(GradeFileError, match=re.escape(error)):
        load_sound_choices(write(tmp_path, "s.toml", text))


def test_sound_roles_match_the_schema() -> None:
    schema = Path(__file__).resolve().parents[3] / "packages/schema/schemas/v1"
    sounds = json.loads((schema / "sounds.schema.json").read_text(encoding="utf-8"))
    role = sounds["$defs"]["sound"]["properties"]["role"]["pattern"]
    assert role == f"^{SOUND_ROLE.pattern}$"


def test_the_real_sound_list_loads() -> None:
    sounds = load_sound_choices()
    assert sounds
    assert all(s.file.endswith(".mp3") for s in sounds)


WIKI = "https://en.wikipedia.org/wiki/Invented_Player"


def _line(qid: str = "Q1", **fields: str) -> str:
    body = {
        "club": "Q9",
        "source": WIKI,
        "checked": "2026-11-29",
        "reason": "Moved in the summer",
    } | fields
    shown = ", ".join(f'{k} = "{v}"' for k, v in body.items())
    return f"{qid} = {{ {shown} }}\n"


def test_a_club_correction_holds_the_club_the_page_and_the_day(tmp_path: Path) -> None:
    players = load_grades(write(tmp_path, "p.toml", player()))

    found = load_club_corrections(players, write(tmp_path, "c.toml", _line()))

    line = found["Q1"]
    assert (line.club, line.source, line.checked) == ("Q9", WIKI, "2026-11-29")
    assert line.reason == "Moved in the summer"


def test_the_real_club_file_loads_and_corrects_kiedrzynek() -> None:
    found = load_club_corrections(load_grades())

    assert len(found) >= 8
    assert found["Q16648117"].club == "Q3365295"  # Paris Saint-Germain Feminine.


@pytest.mark.parametrize(
    ("text", "error"),
    [
        (_line("Q2"), "Q2: is not in the grade file"),
        (_line(club="Paris"), "Paris: must be a Wikidata Q-id"),
        (_line(source="https://example.com/x"), "Q1: source must be an English"),
        (_line(source="https://sofifa.com/player/1"), "Q1: source must be an English"),
        (_line(checked="29 Nov"), "Q1: checked must be a date"),
        (_line(checked="2026-13-01"), "Q1: checked must be a date"),
        (_line(reason=" "), "Q1: needs a reason"),
        (_line(reason="Moved <b>"), "Q1: must be plain text"),
        ('Q1 = { club = "Q9" }\n', "Q1: must be { club = ..., source = ..."),
        (_line() + _line(club="Q8"), "c.toml: is not valid TOML"),
    ],
)
def test_a_bad_club_correction_is_refused(
    tmp_path: Path, text: str, error: str
) -> None:
    players = load_grades(write(tmp_path, "p.toml", player()))
    with pytest.raises(GradeFileError, match=error):
        load_club_corrections(players, write(tmp_path, "c.toml", text))
