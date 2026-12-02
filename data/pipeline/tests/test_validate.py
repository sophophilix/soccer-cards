import json
from pathlib import Path
from typing import Any

import pytest

from soccer_cards_data.validate import SCHEMA_DIR, ValidationError, validate

EXAMPLES = SCHEMA_DIR / "examples"


def _example(name: str) -> dict[str, Any]:
    body = json.loads((EXAMPLES / name).read_text(encoding="utf-8"))
    assert isinstance(body, dict)
    return body


def _write(path: Path, body: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(body), encoding="utf-8")


@pytest.fixture
def api(tmp_path: Path) -> Path:
    """A valid API folder made from the schema's invented examples."""
    player = _example("player.outfield.json")
    schema = json.loads((SCHEMA_DIR / "player.schema.json").read_text("utf-8"))
    fields = schema["$defs"]["playerSummary"]["properties"]
    _write(tmp_path / "players/tavi-brightwell.json", player)
    summary = {k: v for k, v in player.items() if k in fields}
    _write(tmp_path / "players.json", {"players": [summary]})
    _write(tmp_path / "clubs.json", {"clubs": [_example("club.example.json")]})
    _write(tmp_path / "credits.json", _example("credits.example.json"))
    _write(tmp_path / "index.json", _example("index.example.json"))
    (tmp_path / "photos").mkdir()
    (tmp_path / "photos/tavi-brightwell.webp").write_bytes(b"RIFF")
    return tmp_path


def test_a_valid_folder_passes(api: Path) -> None:
    validate(api)


def test_a_schema_failure_names_the_file_and_the_field(api: Path) -> None:
    player = _example("player.outfield.json")
    player["outfieldRatings"]["pace"] = 100
    _write(api / "players/tavi-brightwell.json", player)

    with pytest.raises(ValidationError) as failure:
        validate(api)

    message = str(failure.value)
    assert message.startswith("players/tavi-brightwell.json $.outfieldRatings.pace:")


def test_an_incomplete_credit_fails(api: Path) -> None:
    credits = _example("credits.example.json")
    del credits["credits"][0]["attribution"]["author"]
    _write(api / "credits.json", credits)

    with pytest.raises(ValidationError, match=r"^credits\.json \$\.credits\[0\]"):
        validate(api)


def test_a_photo_without_a_credit_fails(api: Path) -> None:
    (api / "photos/stray.webp").write_bytes(b"RIFF")

    with pytest.raises(ValidationError, match=r"photos/stray\.webp has no credit"):
        validate(api)


def test_a_missing_list_file_fails(api: Path) -> None:
    (api / "clubs.json").unlink()

    with pytest.raises(ValidationError, match=r"clubs\.json is missing"):
        validate(api)


def test_a_stray_root_file_fails(api: Path) -> None:
    (api / "notes.txt").write_text("hi", encoding="utf-8")

    with pytest.raises(ValidationError, match=r"notes\.txt is not an API file"):
        validate(api)


def test_a_stray_file_in_players_fails(api: Path) -> None:
    (api / "players/readme.txt").write_text("hi", encoding="utf-8")

    with pytest.raises(ValidationError, match=r"players/readme\.txt is not"):
        validate(api)


def test_a_folder_in_photos_fails(api: Path) -> None:
    (api / "photos/extra").mkdir()

    with pytest.raises(ValidationError, match=r"photos/extra is not an API file"):
        validate(api)


def test_invalid_json_names_the_file(api: Path) -> None:
    (api / "players/tavi-brightwell.json").write_text("{nope", encoding="utf-8")

    with pytest.raises(ValidationError, match=r"^players/tavi-brightwell\.json is"):
        validate(api)


def test_a_file_that_is_not_utf8_names_the_file(api: Path) -> None:
    (api / "clubs.json").write_bytes(b"\xff\xfe{}")

    with pytest.raises(ValidationError, match=r"^clubs\.json is not UTF-8 JSON"):
        validate(api)


def _summary_list(api: Path) -> list[dict[str, Any]]:
    players = json.loads((api / "players.json").read_text("utf-8"))["players"]
    assert isinstance(players, list)
    return players


def test_a_repeated_player_name_fails(api: Path) -> None:
    players = _summary_list(api)
    _write(api / "players.json", {"players": players * 2})

    with pytest.raises(ValidationError, match=r"players\.json players/tavi.*unique"):
        validate(api)


def test_a_repeated_club_name_fails(api: Path) -> None:
    club = _example("club.example.json")
    _write(api / "clubs.json", {"clubs": [club, club]})

    with pytest.raises(ValidationError, match=r"clubs\.json clubs/harbour.*unique"):
        validate(api)


def test_a_file_name_that_differs_from_its_id_fails(api: Path) -> None:
    (api / "players/tavi-brightwell.json").rename(api / "players/other.json")

    with pytest.raises(
        ValidationError, match=r"players/tavi-brightwell\.json is missing"
    ):
        validate(api)


def test_a_full_record_with_another_id_fails(api: Path) -> None:
    player = _example("player.outfield.json")
    player["name"] = "players/someone-else"
    _write(api / "players/tavi-brightwell.json", player)

    with pytest.raises(ValidationError, match=r"^players/tavi-brightwell\.json name"):
        validate(api)


def test_a_full_record_without_a_summary_fails(api: Path) -> None:
    _write(api / "players.json", {"players": []})

    with pytest.raises(ValidationError, match=r"players/tavi-brightwell\.json is not"):
        validate(api)


def test_a_club_that_does_not_exist_fails(api: Path) -> None:
    _write(api / "clubs.json", {"clubs": []})

    with pytest.raises(
        ValidationError, match=r"players\.json players/tavi.*clubs/harb"
    ):
        validate(api)


def test_a_summary_photo_without_a_credit_fails(api: Path) -> None:
    _write(api / "credits.json", {"credits": []})
    (api / "photos/tavi-brightwell.webp").unlink()

    with pytest.raises(ValidationError, match=r"players\.json players/tavi.*no credit"):
        validate(api)


def test_a_credit_for_an_unknown_player_fails(api: Path) -> None:
    credits = _example("credits.example.json")
    credits["credits"][0]["player"] = "players/nobody"
    _write(api / "credits.json", credits)

    with pytest.raises(
        ValidationError, match=r"credits\.json \$\.credits\[0\].*nobody"
    ):
        validate(api)


def test_a_credit_for_a_missing_photo_fails(api: Path) -> None:
    (api / "photos/tavi-brightwell.webp").unlink()

    with pytest.raises(
        ValidationError, match=r"credits\.json \$\.credits\[0\].*missing"
    ):
        validate(api)


def test_a_summary_that_differs_from_its_full_record_fails(api: Path) -> None:
    players = _summary_list(api)
    players[0]["displayName"] = "Someone Else"
    _write(api / "players.json", {"players": players})

    with pytest.raises(
        ValidationError, match=r"players\.json players/tavi.*displayName"
    ):
        validate(api)


def test_a_goalkeeper_with_outfield_ratings_fails(api: Path) -> None:
    player = _example("player.outfield.json")
    player["position"] = "GOALKEEPER"
    _write(api / "players/tavi-brightwell.json", player)

    with pytest.raises(ValidationError, match=r"^players/tavi-brightwell\.json"):
        validate(api)


def test_a_summary_that_omits_a_field_the_full_record_has_fails(api: Path) -> None:
    players = _summary_list(api)
    del players[0]["club"]
    _write(api / "players.json", {"players": players})
    _write(api / "clubs.json", {"clubs": []})

    with pytest.raises(ValidationError, match=r"players\.json players/tavi.*club"):
        validate(api)


def test_a_repeated_credit_photo_fails(api: Path) -> None:
    credits = _example("credits.example.json")
    credits["credits"] *= 2
    _write(api / "credits.json", credits)

    with pytest.raises(
        ValidationError, match=r"credits\.json \$\.credits\[1\].*repeated"
    ):
        validate(api)


def _sound(name: str, size: int) -> dict[str, Any]:
    return {
        "role": "crowd",
        "uri": f"sounds/{name}",
        "bytes": size,
        "attribution": {
            "author": "Invented Author",
            "licenseCode": "CC0-1.0",
            "sourceUri": "https://commons.wikimedia.org/wiki/File:Invented.ogg",
        },
    }


def _add_sound(api: Path, name: str = "crowd.mp3", size: int = 4) -> None:
    """Write one listed sound, replacing any list already there."""
    (api / "sounds").mkdir(exist_ok=True)
    (api / "sounds" / name).write_bytes(b"x" * size)
    _write(api / "sounds.json", {"sounds": [_sound(name, size)]})


def test_a_valid_sound_list_and_folder_pass(api: Path) -> None:
    _add_sound(api)

    validate(api)


def test_an_empty_sound_list_without_a_folder_passes(api: Path) -> None:
    _write(api / "sounds.json", {"sounds": []})

    validate(api)


def test_a_sound_list_that_breaks_the_schema_fails(api: Path) -> None:
    _add_sound(api)
    listed = _sound("crowd.mp3", 4)
    listed["attribution"]["licenseCode"] = "CC-BY-SA-4.0"
    _write(api / "sounds.json", {"sounds": [listed]})

    with pytest.raises(ValidationError, match=r"sounds\.json \$\.sounds\[0\]"):
        validate(api)


def test_a_sound_folder_without_a_list_fails(api: Path) -> None:
    (api / "sounds").mkdir()
    (api / "sounds/crowd.mp3").write_bytes(b"xxxx")

    with pytest.raises(ValidationError, match=r"sounds/crowd\.mp3 is not listed"):
        validate(api)


def test_a_sound_list_without_a_folder_fails(api: Path) -> None:
    _write(api / "sounds.json", {"sounds": [_sound("crowd.mp3", 4)]})

    with pytest.raises(ValidationError, match=r"sounds/crowd\.mp3 is missing"):
        validate(api)


def test_a_listed_sound_that_is_missing_fails(api: Path) -> None:
    _add_sound(api)
    (api / "sounds/crowd.mp3").unlink()

    with pytest.raises(ValidationError, match=r"sounds/crowd\.mp3 is missing"):
        validate(api)


def test_an_unlisted_sound_fails(api: Path) -> None:
    _add_sound(api)
    (api / "sounds/kick.mp3").write_bytes(b"xxxx")

    with pytest.raises(ValidationError, match=r"sounds/kick\.mp3 is not listed"):
        validate(api)


def test_a_sound_size_mismatch_fails(api: Path) -> None:
    _add_sound(api)
    (api / "sounds/crowd.mp3").write_bytes(b"xxxxx")

    with pytest.raises(ValidationError, match=r"sounds/crowd\.mp3 is 5 bytes"):
        validate(api)


def test_an_ogg_in_sounds_fails(api: Path) -> None:
    _add_sound(api)
    (api / "sounds/crowd.ogg").write_bytes(b"xxxx")

    with pytest.raises(ValidationError, match=r"sounds/crowd\.ogg is not an API"):
        validate(api)


def test_a_folder_in_sounds_fails(api: Path) -> None:
    _add_sound(api)
    (api / "sounds/extra").mkdir()

    with pytest.raises(ValidationError, match=r"sounds/extra is not an API file"):
        validate(api)


def test_a_sound_file_name_outside_the_pattern_fails(api: Path) -> None:
    _add_sound(api)
    (api / "sounds/crowd_loud.mp3").write_bytes(b"xxxx")

    with pytest.raises(ValidationError, match=r"sounds/crowd_loud\.mp3 is not an API"):
        validate(api)


def test_a_repeated_sound_uri_fails(api: Path) -> None:
    _add_sound(api)
    listed = _sound("crowd.mp3", 4)
    _write(api / "sounds.json", {"sounds": [listed, listed]})

    with pytest.raises(ValidationError, match=r"sounds/crowd\.mp3 is repeated"):
        validate(api)


def test_sounds_over_two_million_bytes_fail(api: Path) -> None:
    names = ("crowd.mp3", "kick.mp3", "whistle.mp3")
    (api / "sounds").mkdir()
    listed = []
    for name, size in zip(names, (1_000_000, 1_000_000, 1), strict=True):
        (api / "sounds" / name).write_bytes(b"x" * size)
        listed.append(_sound(name, size))
    _write(api / "sounds.json", {"sounds": listed})

    with pytest.raises(ValidationError, match=r"sounds total 2000001 bytes"):
        validate(api)


def test_sounds_at_two_million_bytes_pass(api: Path) -> None:
    _add_sound(api, size=2_000_000)

    validate(api)


def test_a_regular_file_named_sounds_fails(api: Path) -> None:
    (api / "sounds").write_bytes(b"xxxx")

    with pytest.raises(ValidationError, match=r"sounds is not a folder"):
        validate(api)


def _line(name: str, size: int, line_id: str | None = None) -> dict[str, Any]:
    return {
        "id": line_id or name.removesuffix(".mp3"),
        "speaker": "lead",
        "event": "goal",
        "level": "calm",
        "text": "That one is in.",
        "uri": f"commentary/{name}",
        "bytes": size,
    }


def _credit() -> dict[str, Any]:
    program = {
        "title": "Kokoro v1.0",
        "licenseCode": "Apache-2.0",
        "sourceUri": "https://huggingface.co/hexgrad/Kokoro-82M",
    }
    return {"voices": "Computer voices", "programs": [program]}


def _add_line(api: Path, name: str = "lead-goal-calm-1.mp3", size: int = 4) -> None:
    """Write one listed clip, replacing any list already there."""
    (api / "commentary").mkdir(exist_ok=True)
    (api / "commentary" / name).write_bytes(b"x" * size)
    body = {"credit": _credit(), "lines": [_line(name, size)]}
    _write(api / "commentary.json", body)


def test_a_valid_commentary_list_and_folder_pass(api: Path) -> None:
    _add_line(api)

    validate(api)


def test_a_commentary_list_that_breaks_the_schema_fails(api: Path) -> None:
    _add_line(api)
    body = json.loads((api / "commentary.json").read_text(encoding="utf-8"))
    body["lines"][0]["text"] = "<b>In</b>"
    _write(api / "commentary.json", body)

    with pytest.raises(ValidationError, match=r"commentary\.json \$\.lines\[0\]"):
        validate(api)


def test_an_unlisted_clip_fails(api: Path) -> None:
    _add_line(api)
    (api / "commentary/lead-extra-1.mp3").write_bytes(b"xxxx")

    with pytest.raises(ValidationError, match=r"commentary/lead-extra-1\.mp3 is not"):
        validate(api)


def test_a_listed_clip_that_is_missing_fails(api: Path) -> None:
    _add_line(api)
    (api / "commentary/lead-goal-calm-1.mp3").unlink()

    with pytest.raises(ValidationError, match=r"lead-goal-calm-1\.mp3 is missing"):
        validate(api)


def test_a_clip_at_the_wrong_size_fails(api: Path) -> None:
    _add_line(api)
    (api / "commentary/lead-goal-calm-1.mp3").write_bytes(b"xxxxx")

    with pytest.raises(ValidationError, match=r"lead-goal-calm-1\.mp3 is 5 bytes"):
        validate(api)


def test_a_repeated_line_id_fails(api: Path) -> None:
    _add_line(api)
    (api / "commentary/lead-goal-calm-2.mp3").write_bytes(b"xxxx")
    lines = [_line("lead-goal-calm-1.mp3", 4), _line("lead-goal-calm-2.mp3", 4)]
    lines[1]["id"] = "lead-goal-calm-1"
    _write(api / "commentary.json", {"credit": _credit(), "lines": lines})

    with pytest.raises(ValidationError, match=r"id lead-goal-calm-1 is repeated"):
        validate(api)


def test_a_repeated_clip_uri_fails(api: Path) -> None:
    _add_line(api)
    listed = _line("lead-goal-calm-1.mp3", 4)
    twin = listed | {"id": "lead-goal-calm-2"}
    _write(api / "commentary.json", {"credit": _credit(), "lines": [listed, twin]})

    with pytest.raises(ValidationError, match=r"lead-goal-calm-1\.mp3 is repeated"):
        validate(api)


def test_a_clip_with_a_name_outside_the_pattern_fails(api: Path) -> None:
    _add_line(api)
    (api / "commentary/Lead_Goal.mp3").write_bytes(b"xxxx")

    with pytest.raises(ValidationError, match=r"commentary/Lead_Goal\.mp3 is not"):
        validate(api)


def _fill(api: Path, last_clip: int) -> None:
    """List 3 sounds of 600,000 bytes and 4 clips: three of 50,000 and the last."""
    (api / "sounds").mkdir()
    sounds = []
    for name in ("crowd.mp3", "kick.mp3", "whistle.mp3"):
        (api / "sounds" / name).write_bytes(b"x" * 600_000)
        sounds.append(_sound(name, 600_000))
    _write(api / "sounds.json", {"sounds": sounds})
    (api / "commentary").mkdir()
    lines = []
    for number, size in enumerate((50_000, 50_000, 50_000, last_clip), start=1):
        name = f"lead-goal-calm-{number}.mp3"
        (api / "commentary" / name).write_bytes(b"x" * size)
        lines.append(_line(name, size))
    _write(api / "commentary.json", {"credit": _credit(), "lines": lines})


def test_sounds_and_commentary_over_two_million_bytes_fail_together(
    api: Path,
) -> None:
    _fill(api, last_clip=50_001)

    with pytest.raises(ValidationError, match=r"sounds total 1800000 bytes.*200001"):
        validate(api)


def test_sounds_and_commentary_at_two_million_bytes_pass_together(api: Path) -> None:
    _fill(api, last_clip=50_000)

    validate(api)
