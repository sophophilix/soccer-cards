import io
import json
from collections.abc import Callable
from functools import partial
from pathlib import Path
from typing import Any

import httpx
import pytest
from PIL import Image

from soccer_cards_data import build
from soccer_cards_data.build import BuildError
from soccer_cards_data.http import FetchError, PoliteClient
from soccer_cards_data.ratings import FORMULA_VERSION, OUTFIELD_RATINGS
from soccer_cards_data.validate import ValidationError, validate

FIXTURES = Path(__file__).parent / "fixtures"
PHOTO = "photos/lionel-messi.webp"
AUDIO = b"ID3" + b"s" * 997  # A fake MP3 of 1,000 bytes.
LOOP = b"ID3" + b"L" * 99  # What the fake cutter returns.
CLIP = b"ID3" + b"c" * 57  # A fake commentary clip of 60 bytes.
LINE = (
    '{ id = "lead-goal-calm-1", speaker = "lead", event = "goal", '
    'level = "calm", text = "That one is in." },'
)
CLIP_FILES = {"lead-goal-calm-1": CLIP}
UPLOAD = "https://upload.wikimedia.org/wikipedia/commons/a/ab/"
RENAME = Path.rename  # The real one, which the interrupted swap wraps.
FIRST, LATER = "2026-11-21T09:00:00Z", "2026-11-22T10:30:00Z"
KEEPER = ("diving", "handling", "kicking", "reflexes", "speed", "positioning")

_dump = partial(json.dumps, ensure_ascii=False, indent=2, sort_keys=True)


class FakeWikimedia:
    """Answers from the saved replies, so no test reaches the network.

    Messi's photo is CC BY-SA and Neuer's is GFDL, which gives the avatar.
    """

    def __init__(self, *, no_photo: tuple[str, ...] = (), image: int = 200) -> None:
        self.no_photo, self.image, self.asked = no_photo, image, list[str]()
        self.positions = dict[str, list[str]]()  # Replaces a player's P413.
        self.open_teams = list[str]()  # Teams whose spells have no end date.
        self.closed_teams = list[str]()  # Teams whose spells get an end date.
        self.labels = dict[str, str]()  # Replaces an item's English label.
        self.not_a_footballer = False  # Drops every occupation.
        self.clubs = dict[str, dict[str, Any]]()  # Club items a correction names.
        self.audio = dict[str, bytes]()  # Sound files served, by Commons file name.
        self.reported = dict[str, int]()  # Sizes Commons says, where not the real one.
        teams = [FIXTURES / f"wikidata/{q}-teams.json" for q in ("Q615", "Q107365")]
        self.teams = [_json(path) for path in teams]

    def _sound(self, params: Any) -> dict[str, Any]:
        """Answer the sound file's page, or its length, as Commons does."""
        file = params["titles"].removeprefix("File:")
        if params["prop"] == "videoinfo":
            video = {"duration": 120.0}
            return {"query": {"pages": [{"videoinfo": [video]}]}}
        reply = _json(FIXTURES / "sounds/cc0.json")
        info = reply["query"]["pages"][0]["imageinfo"][0]
        slug = file.replace(" ", "_")
        info["size"] = self.reported.get(file, len(self.audio[file]))
        info["url"] = UPLOAD + slug
        info["descriptionurl"] = f"https://commons.wikimedia.org/wiki/File:{slug}"
        return reply

    def without_codes(self) -> "FakeWikimedia":
        """Drop every national team's FIFA code (P3441), and return self."""
        for entity in (e for t in self.teams for e in t["entities"].values()):
            entity.get("claims", {}).pop("P3441", None)
        return self

    def __call__(self, request: httpx.Request) -> httpx.Response:
        params = request.url.params
        self.asked.append(params.get("titles") or params.get("ids") or str(request.url))
        if request.url.host == "upload.wikimedia.org" and request.url.path.endswith(
            ".mp3"
        ):
            name = request.url.path.rsplit("/", 1)[1].replace("_", " ")
            return httpx.Response(200, content=self.audio[name])
        if request.url.host == "commons.wikimedia.org" and params.get(
            "titles", ""
        ).startswith("File:Sound"):
            return httpx.Response(200, json=self._sound(params))
        if request.url.host == "upload.wikimedia.org":
            out = io.BytesIO()
            Image.new("RGB", (60, 80), (20, 120, 60)).save(out, "PNG")
            return httpx.Response(self.image, content=out.getvalue())
        if request.url.host == "commons.wikimedia.org":
            name = "cc-by-sa-3.0" if "Messi" in params["titles"] else "gfdl-edited"
            return httpx.Response(200, json=_json(FIXTURES / f"commons/{name}.json"))
        ids = set(params["ids"].split("|"))
        if ids <= {"Q615", "Q107365"}:
            reply = _json(FIXTURES / f"wikidata/{params['ids']}.json")
            if params["ids"] in self.no_photo:
                del reply["entities"][params["ids"]]["claims"]["P18"]
            claims = reply["entities"][params["ids"]]["claims"]
            if params["ids"] in self.positions:
                claims["P413"] = [
                    {
                        "mainsnak": {
                            "snaktype": "value",
                            "datavalue": {
                                "type": "wikibase-entityid",
                                "value": {"id": item},
                            },
                        },
                        "rank": "normal",
                    }
                    for item in self.positions[params["ids"]]
                ]
            for claim in claims.get("P54", []):
                value = claim["mainsnak"].get("datavalue", {}).get("value", {})
                if value.get("id") in self.open_teams:
                    claim.get("qualifiers", {}).pop("P582", None)
                if value.get("id") in self.closed_teams:
                    quals = claim["qualifiers"]
                    quals["P582"] = claims["P54"][0]["qualifiers"]["P582"]
            if self.not_a_footballer:
                claims["P106"] = []
            if params["ids"] in self.labels:
                label = {"language": "en", "value": self.labels[params["ids"]]}
                reply["entities"][params["ids"]]["labels"] = {"en": label}
            return httpx.Response(200, json=reply)
        if ids <= set(self.clubs):
            return httpx.Response(
                200, json={"entities": {q: self.clubs[q] for q in ids}}
            )
        teams = next(t for t in self.teams if ids <= set(t["entities"]))
        for team_id, entity in teams["entities"].items():
            if team_id in self.labels:
                label = {"language": "en", "value": self.labels[team_id]}
                entity["labels"] = {"en": label}
        return httpx.Response(200, json=teams)


def _json(path: Path) -> dict[str, Any]:
    body = json.loads(path.read_text(encoding="utf-8"))
    assert isinstance(body, dict)
    return body


def _grades(path: Path, messi_pace: int = 5) -> None:
    rows = ["[outfield.Q615]", f'pace = [{messi_pace}, "Invented"]']
    rows += [f'{name} = [4, "Invented"]' for name in OUTFIELD_RATINGS[1:]]
    rows += ["[goalkeeper.Q107365]", *(f'{n} = [4, "Invented"]' for n in KEEPER)]
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")


def _run(
    tmp: Path,
    now: str = FIRST,
    net: FakeWikimedia | None = None,
    photos: str = "",
    clubs: str = "",
    sounds: str = "",
    cut: Callable[[str, float, float, bytes, bool], bytes] | None = None,
    lines: str = LINE,
    clips: dict[str, bytes] | None = None,
) -> tuple[str, ...]:
    (tmp / "chosen").mkdir(exist_ok=True)
    (tmp / "lines.toml").write_text(f"lines = [\n{lines}\n]\n", encoding="utf-8")
    for name, data in (CLIP_FILES if clips is None else clips).items():
        (tmp / "chosen" / f"{name}.mp3").write_bytes(data)
    if not (tmp / "players.toml").exists():
        _grades(tmp / "players.toml")
    (tmp / "overrides.toml").touch()
    (tmp / "photos.toml").write_text(photos, encoding="utf-8")
    (tmp / "clubs.toml").write_text(clubs, encoding="utf-8")
    (tmp / "sounds.toml").write_text(sounds, encoding="utf-8")
    fake = httpx.MockTransport(net or FakeWikimedia())
    with PoliteClient(tmp / "cache", transport=fake, sleep=lambda _: None) as client:
        return build.build(
            client,
            now=now,
            api_dir=tmp / "api/v1",
            grades_file=tmp / "players.toml",
            overrides_file=tmp / "overrides.toml",
            photos_file=tmp / "photos.toml",
            clubs_file=tmp / "clubs.toml",
            sounds_file=tmp / "sounds.toml",
            ids_file=tmp / "ids.toml",
            lines_file=tmp / "lines.toml",
            chosen_dir=tmp / "chosen",
            **({"cut_bytes": cut} if cut else {}),
        )


def _tree(root: Path) -> dict[str, bytes]:
    files = (p for p in sorted(root.rglob("*")) if p.is_file())
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in files}


def test_a_build_writes_every_file_valid_and_sorted(tmp_path: Path) -> None:
    problems = _run(tmp_path)

    api = tmp_path / "api/v1"
    files = _tree(api)
    players = ["players/lionel-messi.json", "players/manuel-neuer.json"]
    names = ("clubs", "commentary", "credits", "index", "players", "sounds")
    lists = [f"{name}.json" for name in names]
    clip = "commentary/lead-goal-calm-1.mp3"
    assert set(files) == {*lists, *players, PHOTO, clip}
    assert files[clip] == CLIP
    validate(api)
    for name in set(files) - {PHOTO, clip}:
        assert files[name].decode() == _dump(_json(api / name)) + "\n", name
    index = _json(api / "index.json")
    assert (index["formulaVersion"], index["dataVersion"]) == (FORMULA_VERSION, 1)
    assert index["generateTime"] == FIRST
    assert [c["collectionId"] for c in index["collections"]] == [
        "clubs",
        "credits",
        "players",
        "sounds",
        "commentary",
    ]
    assert [c["itemCount"] for c in index["collections"]] == [5, 1, 2, 0, 1]
    assert _json(api / "sounds.json") == {"sounds": []}
    [line] = _json(api / "commentary.json")["lines"]
    assert (line["id"], line["uri"], line["bytes"]) == (
        "lead-goal-calm-1",
        clip,
        len(CLIP),
    )
    clubs = [c["name"] for c in _json(api / "clubs.json")["clubs"]]
    assert clubs == [
        "clubs/fc-barcelona",
        "clubs/fc-bayern-munich",
        "clubs/inter-miami-cf",
        "clubs/paris-saint-germain-fc",
        "clubs/schalke-04",
    ]
    assert _json(api / players[0])["club"] == "clubs/inter-miami-cf"
    [credit] = _json(api / "credits.json")["credits"]
    assert (credit["player"], credit["uri"]) == (
        "players/lionel-messi",
        "photos/lionel-messi.webp",
    )
    assert credit["attribution"]["licenseCode"] == "CC-BY-SA-3.0"
    assert "photo" not in _json(api / players[1])
    assert "Q107365: avatar, \"licence 'gfdl' is not allowed\"" in problems


def test_a_player_without_a_photo_asks_commons_nothing(tmp_path: Path) -> None:
    net = FakeWikimedia(no_photo=("Q107365",))

    _run(tmp_path, net=net)

    assert not any("Neuer" in asked for asked in net.asked)
    assert "photo" not in _json(tmp_path / "api/v1/players/manuel-neuer.json")
    assert (tmp_path / "api/v1" / PHOTO).is_file()


def test_an_avatar_choice_publishes_no_photo_and_asks_commons_nothing(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()

    _run(tmp_path, net=net, photos='Q615 = { photo = "avatar", reason = "Promo" }')

    assert not any("Messi" in asked for asked in net.asked)
    assert "photo" not in _json(tmp_path / "api/v1/players/lionel-messi.json")
    assert not (tmp_path / "api/v1" / PHOTO).exists()


def test_a_named_file_replaces_the_photo_and_is_licence_checked(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    choice = 'Q615 = { photo = "Chosen Messi.jpg", reason = "Clearer" }'

    _run(tmp_path, net=net, photos=choice)

    assert "File:Chosen Messi.jpg" in net.asked
    assert not any("File:Leo Messi" in asked for asked in net.asked)
    assert (tmp_path / "api/v1" / PHOTO).is_file()


def test_a_rerun_with_no_change_gives_identical_bytes(tmp_path: Path) -> None:
    _run(tmp_path)
    first = _tree(tmp_path / "api")

    _run(tmp_path, now=LATER)

    assert _tree(tmp_path / "api") == first


def test_a_change_moves_only_the_changed_times(tmp_path: Path) -> None:
    _run(tmp_path)
    _grades(tmp_path / "players.toml", messi_pace=1)

    _run(tmp_path, now=LATER)

    api = tmp_path / "api/v1"
    index = _json(api / "index.json")
    assert (index["dataVersion"], index["generateTime"]) == (2, LATER)
    assert _json(api / "players/lionel-messi.json")["updateTime"] == LATER
    assert _json(api / "players/manuel-neuer.json")["updateTime"] == FIRST
    assert {c["updateTime"] for c in _json(api / "clubs.json")["clubs"]} == {FIRST}


def _refuse(api_dir: Path) -> None:
    raise ValidationError("players.json $.players: invented")


def _cut(self: Path, target: Path) -> Path:
    """Fail the rename of the new folder into place, as a lost disk would."""
    if Path(target).name == "v1" and not self.name.endswith("-old"):
        raise OSError("the disk went away")
    return RENAME(self, target)


@pytest.mark.parametrize(
    ("net", "patch", "error"),
    [
        (FakeWikimedia(image=404), None, FetchError),  # A failed stage.
        (None, (build, "validate", _refuse), BuildError),  # A schema failure.
        (None, (Path, "rename", _cut), OSError),  # An interrupted swap.
    ],
)
def test_a_failure_keeps_the_old_output(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    net: FakeWikimedia | None,
    patch: tuple[object, str, object] | None,
    error: type[Exception],
) -> None:
    _run(tmp_path)
    before = _tree(tmp_path / "api")
    _grades(tmp_path / "players.toml", messi_pace=1)
    if patch:
        monkeypatch.setattr(*patch)

    with pytest.raises(error):
        _run(tmp_path, now=LATER, net=net)

    assert _tree(tmp_path / "api") == before


def test_a_line_without_a_clip_stops_the_build_and_keeps_the_old_output(
    tmp_path: Path,
) -> None:
    _run(tmp_path)
    before = _tree(tmp_path / "api")
    (tmp_path / "chosen/lead-goal-calm-1.mp3").unlink()

    with pytest.raises(BuildError, match="lead-goal-calm-1"):
        _run(tmp_path, now=LATER, clips={})

    assert _tree(tmp_path / "api") == before


def test_a_clip_without_a_line_stops_the_build_with_its_id(tmp_path: Path) -> None:
    with pytest.raises(BuildError, match="lead-extra-1"):
        _run(tmp_path, clips=CLIP_FILES | {"lead-extra-1": CLIP})


def test_no_lines_at_all_stops_the_build(tmp_path: Path) -> None:
    with pytest.raises(BuildError, match="no lines"):
        _run(tmp_path, lines="", clips={})


def test_a_changed_clip_moves_the_data_version(tmp_path: Path) -> None:
    _run(tmp_path)

    _run(tmp_path, now=LATER, clips={"lead-goal-calm-1": CLIP + b"z"})

    index = _json(tmp_path / "api/v1/index.json")
    assert index["dataVersion"] == 2
    assert (tmp_path / "api/v1/commentary/lead-goal-calm-1.mp3").read_bytes() == (
        CLIP + b"z"
    )


def test_an_empty_grades_file_fails_before_anything_is_written(tmp_path: Path) -> None:
    (tmp_path / "players.toml").write_text("", encoding="utf-8")
    net = FakeWikimedia()

    with pytest.raises(BuildError, match="no players"):
        _run(tmp_path, net=net)

    assert not (tmp_path / "api").exists()
    assert net.asked == []


def test_a_missing_team_code_fails_before_any_photo_is_fetched(tmp_path: Path) -> None:
    net = FakeWikimedia().without_codes()

    with pytest.raises(BuildError, match="needs one national team code"):
        _run(tmp_path, net=net)

    assert not any("File:" in a or "upload" in a for a in net.asked)
    assert not (tmp_path / "api").exists()
    assert not (tmp_path / "ids.toml").exists()


def test_registered_slugs_are_kept_and_a_retired_one_is_never_reused(
    tmp_path: Path,
) -> None:
    # Messi keeps a slug his name no longer gives, and Q1 left the set but
    # still holds the one Neuer's name would take.
    (tmp_path / "ids.toml").write_text(
        '[players]\nQ1 = "manuel-neuer"\nQ615 = "leo-messi"\n'
        '[clubs]\nQ16844931 = "miami"\n',
        encoding="utf-8",
    )

    _run(tmp_path)

    api = tmp_path / "api/v1"
    assert _json(api / "players/leo-messi.json")["club"] == "clubs/miami"
    assert (api / "players/manuel-neuer-2.json").is_file()
    ids = (tmp_path / "ids.toml").read_text(encoding="utf-8")
    assert 'Q1 = "manuel-neuer"\nQ107365 = "manuel-neuer-2"\nQ615 = "leo-messi"' in ids


def test_the_new_folder_is_world_readable_and_stale_ones_are_removed(
    tmp_path: Path,
) -> None:
    stale = tmp_path / "api/.v1-abandoned"
    stale.mkdir(parents=True)
    (stale / "half.json").write_text("{", encoding="utf-8")

    _run(tmp_path)

    assert not stale.exists()
    assert (tmp_path / "api/v1").stat().st_mode & 0o777 == 0o755


def test_a_failed_run_leaves_the_registry_alone(tmp_path: Path) -> None:
    ids = '[players]\nQ1 = "someone"\n\n[clubs]\n'
    (tmp_path / "ids.toml").write_text(ids, encoding="utf-8")

    with pytest.raises(FetchError):
        _run(tmp_path, net=FakeWikimedia(image=404))

    assert (tmp_path / "ids.toml").read_text(encoding="utf-8") == ids


def test_a_run_killed_between_the_renames_restores_the_last_good_copy(
    tmp_path: Path,
) -> None:
    _run(tmp_path)
    before = _tree(tmp_path / "api/v1")
    (tmp_path / "api/v1").rename(tmp_path / "api/.v1-abc-old")
    (tmp_path / "api/.v1-def").mkdir()

    with pytest.raises(FetchError):
        _run(tmp_path, now=LATER, net=FakeWikimedia(image=404))

    assert _tree(tmp_path / "api/v1") == before
    assert [p.name for p in (tmp_path / "api").iterdir()] == ["v1"]


def _relabel(net: FakeWikimedia, team: str, label: str, code: str | None) -> None:
    """Change one saved team entity: its English label and its FIFA code."""
    for entities in (t["entities"] for t in net.teams):
        if team in entities:
            entities[team]["labels"]["en"]["value"] = label
            if code:
                datavalue = {"type": "string", "value": code}
                snak = {"snaktype": "value", "datavalue": datavalue}
                entities[team]["claims"]["P3441"] = [
                    {"mainsnak": snak, "rank": "normal"}
                ]


def test_youth_spells_for_another_country_do_not_change_the_code(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    _relabel(net, "Q1187790", "Spain national under-20 football team", "ESP")
    _relabel(net, "Q316497", "France national under-20 football team", "FRA")

    _run(tmp_path, net=net)

    assert _json(tmp_path / "api/v1/players/lionel-messi.json")["nationalTeamCode"]


def test_the_current_senior_team_gives_the_code_and_the_others_are_dropped(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    _relabel(net, "Q1187790", "Spain national football team", "ESP")  # Ended 2005.

    dropped = _run(tmp_path, net=net)

    player = _json(tmp_path / "api/v1/players/lionel-messi.json")
    assert player["nationalTeamCode"] == "ARG"
    assert "Q615: dropped senior national team Spain national football team" in dropped


def test_two_current_senior_teams_fail_naming_the_player(tmp_path: Path) -> None:
    net = FakeWikimedia()
    net.open_teams = ["Q1187790", "Q79800"]
    _relabel(net, "Q1187790", "Spain national football team", "ESP")

    with pytest.raises(BuildError, match="Q615: can't tell"):
        _run(tmp_path, net=net)


def test_only_youth_spells_fail_and_every_failing_player_is_named_at_once(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    _relabel(net, "Q79800", "Argentina national under-21 football team", None)
    _relabel(net, "Q43310", "Germany national under-21 football team", None)

    with pytest.raises(BuildError) as error:
        _run(tmp_path, net=net)

    assert "Q615: found" in str(error.value)
    assert "Q107365: found" in str(error.value)
    assert not any("upload" in a for a in net.asked)


def test_a_specific_only_player_builds_with_the_mapped_position(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    net.positions = {"Q615": ["Q8025128"]}  # Wing half.

    _run(tmp_path, net=net)

    player = _json(tmp_path / "api/v1/players/lionel-messi.json")
    assert player["position"] == "MIDFIELDER"


def test_players_with_no_usable_position_are_named_at_once_before_any_download(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    net.positions = {"Q615": ["Q1"], "Q107365": ["Q11681748"]}  # Winger, no keeper.

    with pytest.raises(BuildError) as error:
        _run(tmp_path, net=net)

    assert "Q615: no Wikidata position" in str(error.value)
    assert "Q107365: no Wikidata position" in str(error.value)
    assert not any("upload" in a or "File:" in a for a in net.asked)


def test_every_spells_club_is_in_clubs_and_the_report_counts_spells(
    tmp_path: Path,
) -> None:
    problems = _run(tmp_path)

    api = tmp_path / "api/v1"
    clubs = {c["name"] for c in _json(api / "clubs.json")["clubs"]}
    messi = _json(api / "players/lionel-messi.json")
    spells = messi["careerSpells"]
    assert [(s["club"], s["startYear"]) for s in spells] == [
        ("clubs/fc-barcelona", 2004),
        ("clubs/paris-saint-germain-fc", 2021),
        ("clubs/inter-miami-cf", 2023),
    ]
    assert spells[0]["appearanceCount"]["value"] == 520
    assert "clubs/fc-barcelona-atletic" not in clubs
    assert {s["club"] for s in spells} <= clubs
    assert "endYear" not in spells[-1]
    assert "careerSpells" not in _json(api / "players.json")["players"][0]
    ids = (tmp_path / "ids.toml").read_text(encoding="utf-8")
    assert 'Q7156 = "fc-barcelona"' in ids
    assert (
        "career spells: 2 of 2 players have spells, 5 spells, 5 with games and goals"
        in problems
    )
    (left_out,) = (p for p in problems if p.startswith("left out "))
    assert "reserve, youth or academy sides: " in left_out
    assert "FC Barcelona Atlètic (Q10467)" in left_out
    assert "FC Barcelona C (Q2346842)" in left_out


def _womens_psg(net: FakeWikimedia) -> FakeWikimedia:
    """Make Inter Miami CF a women's side that shares PSG's name."""
    entity = net.teams[0]["entities"]["Q16844931"]
    entity["labels"]["en"] = {"language": "en", "value": "Paris Saint-Germain FC"}
    value = {"type": "wikibase-entityid", "value": {"id": "Q606060"}}
    item = {"snaktype": "value", "datavalue": value}
    entity["claims"] = {"P2094": [{"rank": "normal", "mainsnak": item}]}
    return net


def test_a_womens_side_sharing_a_name_gains_women_and_is_reported(
    tmp_path: Path,
) -> None:
    problems = _run(tmp_path, net=_womens_psg(FakeWikimedia()))

    api = tmp_path / "api/v1"
    names = [c["displayName"] for c in _json(api / "clubs.json")["clubs"]]
    assert names.count("Paris Saint-Germain FC") == 1
    assert names.count("Paris Saint-Germain FC Women") == 1
    assert len(names) == len(set(names))
    assert (
        "renamed 1 women's side: Q16844931 to Paris Saint-Germain FC Women" in problems
    )


def test_a_registered_slug_is_kept_when_its_club_gains_women(tmp_path: Path) -> None:
    _run(tmp_path)
    ids = tmp_path / "ids.toml"
    assert 'Q16844931 = "inter-miami-cf"' in ids.read_text(encoding="utf-8")

    _run(tmp_path, LATER, _womens_psg(FakeWikimedia()))

    after = ids.read_text(encoding="utf-8")
    assert 'Q16844931 = "inter-miami-cf"' in after  # Never changed or reused.
    clubs = _json(tmp_path / "api/v1/clubs.json")["clubs"]
    assert "clubs/inter-miami-cf" in {c["name"] for c in clubs}


def _check(tmp: Path, qids: list[str], net: FakeWikimedia) -> list[build.Check]:
    fake = httpx.MockTransport(net)
    with PoliteClient(tmp / "cache", transport=fake, sleep=lambda _: None) as client:
        return build.check_players(client, qids)


def test_a_check_says_ok_with_code_position_and_club(tmp_path: Path) -> None:
    [result] = _check(tmp_path, ["Q615"], FakeWikimedia())

    assert result.ok
    assert result.line.startswith("Q615: ok ARG FORWARD ")
    assert result.line.endswith("Inter Miami CF")


def test_a_check_gives_each_reason_and_downloads_nothing(tmp_path: Path) -> None:
    net = FakeWikimedia()
    net.positions["Q107365"] = []
    codeless = FakeWikimedia().without_codes()

    [good, no_position] = _check(tmp_path, ["Q615", "Q107365"], net)
    [no_code] = _check(tmp_path / "other", ["Q615"], codeless)

    assert good.ok
    assert not no_position.ok
    assert no_position.line.startswith("Q107365: needs a usable position")
    assert not no_code.ok
    assert no_code.line.startswith("Q615: needs one national team code")
    assert not any(a.startswith("File:") or "Messi" in a for a in net.asked)
    assert {p.name for p in tmp_path.iterdir()} == {"cache", "other"}


def test_a_check_asks_once_for_a_repeated_id_and_refuses_a_bad_one(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()

    results = _check(tmp_path, ["Q615", "banana", "Q615"], net)

    assert [r.qid for r in results] == ["Q615", "banana"]
    assert [r.ok for r in results] == [True, False]
    assert "not a Wikidata item id" in results[1].line
    assert net.asked.count("Q615") == 1


def test_a_check_refuses_a_mixed_script_name_and_a_non_footballer(
    tmp_path: Path,
) -> None:
    mixed = FakeWikimedia()
    mixed.labels["Q615"] = "Lionel Меssi"  # noqa: RUF001  Cyrillic on purpose.
    other = FakeWikimedia()
    other.not_a_footballer = True

    [bad_name] = _check(tmp_path, ["Q615"], mixed)
    [bad_item] = _check(tmp_path / "other", ["Q615"], other)

    assert not bad_name.ok
    assert bad_name.line.startswith("Q615: ")
    assert "Q615" in bad_name.line
    assert not bad_item.ok
    assert "not an association football player" in bad_item.line


def test_a_check_says_no_club_when_no_spell_is_open(tmp_path: Path) -> None:
    net = FakeWikimedia()
    net.closed_teams = ["Q16844931"]

    [result] = _check(tmp_path, ["Q615"], net)

    assert result.ok
    assert result.line.endswith("no club")


def test_a_check_accepts_a_player_whose_club_label_is_not_plain(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    net.labels["Q16844931"] = "x" * 100

    [result] = _check(tmp_path, ["Q615"], net)

    assert result.ok
    assert result.line.endswith("no club")


def test_a_check_echoes_a_malformed_id_escaped(tmp_path: Path) -> None:
    [result] = _check(tmp_path, ["Q1\x1b[2J"], FakeWikimedia())

    assert "\x1b" not in result.line


WIKI = "https://en.wikipedia.org/wiki/Invented_Player"


def _club_item(
    label: str = "Invented Town FC",
    kinds: tuple[str, ...] = ("Q476028",),
    classes: tuple[str, ...] = (),
) -> dict[str, Any]:
    def claim(item: str) -> dict[str, Any]:
        value = {"type": "wikibase-entityid", "value": {"id": item}}
        return {"rank": "normal", "mainsnak": {"snaktype": "value", "datavalue": value}}

    claims = {"P31": [claim(k) for k in kinds], "P2094": [claim(c) for c in classes]}
    return {"labels": {"en": {"language": "en", "value": label}}, "claims": claims}


def _correction(club: str = "Q555", player: str = "Q615") -> str:
    return (
        f'{player} = {{ club = "{club}", source = "{WIKI}", '
        'checked = "2026-11-29", reason = "Moved in the summer" }\n'
    )


def test_a_correction_publishes_the_listed_club_and_leaves_the_spells(
    tmp_path: Path,
) -> None:
    (tmp_path / "a").mkdir()
    (tmp_path / "b").mkdir()
    _run(tmp_path / "a")
    net = FakeWikimedia()
    net.clubs["Q555"] = _club_item()

    _run(tmp_path / "b", net=net, clubs=_correction())

    plain, fixed = tmp_path / "a/api/v1", tmp_path / "b/api/v1"
    before = _json(plain / "players/lionel-messi.json")
    after = _json(fixed / "players/lionel-messi.json")
    assert after["club"] == "clubs/invented-town-fc"
    assert after["careerSpells"] == before["careerSpells"]
    names = {c["name"]: c["displayName"] for c in _json(fixed / "clubs.json")["clubs"]}
    assert names["clubs/invented-town-fc"] == "Invented Town FC"
    listed = _json(fixed / "players.json")["players"]
    summary = next(p for p in listed if p["name"] == "players/lionel-messi")
    assert summary["club"] == "clubs/invented-town-fc"


def test_a_correction_that_wikidata_already_shows_is_reported_and_builds(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    net.clubs["Q16844931"] = _club_item("Inter Miami CF")

    problems = _run(tmp_path, net=net, clubs=_correction("Q16844931"))

    assert any(
        p.startswith("Q615:") and "Q16844931" in p and "can be removed" in p
        for p in problems
    )
    assert (tmp_path / "api/v1/index.json").is_file()


@pytest.mark.parametrize(
    ("item", "message"),
    [
        (_club_item(kinds=("Q6256",)), "Q615: Q555 is not a football club"),
        (_club_item(kinds=()), "Q615: Q555 is not a football club"),
        (_club_item(classes=("Q606060",)), "Q615: .*Q555.*women's side"),
        (_club_item(label="x" * 100), "Q615: .*Q555"),
    ],
)
def test_a_bad_correction_club_stops_the_build_and_names_the_line(
    tmp_path: Path, item: dict[str, Any], message: str
) -> None:
    net = FakeWikimedia()
    net.clubs["Q555"] = item

    with pytest.raises(BuildError, match=message):
        _run(tmp_path, net=net, clubs=_correction())

    assert not (tmp_path / "api/v1").exists()


def test_a_correction_for_a_player_outside_the_set_stops_the_build(
    tmp_path: Path,
) -> None:
    with pytest.raises(ValueError, match="Q2: is not in the grade file"):
        _run(tmp_path, clubs=_correction(player="Q2"))


def test_a_correction_naming_a_missing_club_item_stops_the_build(
    tmp_path: Path,
) -> None:
    net = FakeWikimedia()
    net.clubs["Q555"] = {"missing": ""}

    with pytest.raises(BuildError, match=r"Q615: .*Q555"):
        _run(tmp_path, net=net, clubs=_correction())


def _sound(role: str, file: str, loop: bool = False) -> str:
    row = f'[[sound]]\nrole = "{role}"\nfile = "{file}"\nreason = "Test"\n'
    row += 'checked = "2026-11-30"\n'
    return row + ("loop_start = 8.0\nloop_seconds = 25.0\n" if loop else "")


def _cutter(calls: list[tuple[str, float, float]]) -> Callable[..., bytes]:
    def cut(
        source: str, start: float, seconds: float, audio: bytes, clean: bool
    ) -> bytes:
        assert audio == AUDIO  # The build downloaded the source itself.
        calls.append((source, start, seconds))
        return LOOP

    return cut


def test_a_kept_sound_is_downloaded_listed_and_credited(tmp_path: Path) -> None:
    net = FakeWikimedia()
    net.audio["Sound A.mp3"] = AUDIO

    _run(tmp_path, net=net, sounds=_sound("kick", "Sound A.mp3"))

    api = tmp_path / "api/v1"
    validate(api)
    assert (api / "sounds/kick.mp3").read_bytes() == AUDIO
    [sound] = _json(api / "sounds.json")["sounds"]
    assert (sound["role"], sound["uri"], sound["bytes"]) == (
        "kick",
        "sounds/kick.mp3",
        1000,
    )
    assert sound["attribution"]["author"] == "Example Recorder"
    assert sound["attribution"]["licenseCode"] == "CC0-1.0"
    assert _json(api / "index.json")["collections"][-1]["itemCount"] == 1
    before = _tree(api)
    _run(tmp_path, LATER, net=net, sounds=_sound("kick", "Sound A.mp3"))
    assert _tree(api) == before  # Twice gives the same files.


def test_a_loop_is_cut_by_the_given_cutter_and_credited_with_its_change(
    tmp_path: Path,
) -> None:
    net, calls = FakeWikimedia(), list[tuple[str, float, float]]()
    net.audio["Sound Loop.mp3"] = AUDIO

    loop = _sound("music-match", "Sound Loop.mp3", loop=True)
    _run(tmp_path, net=net, sounds=loop, cut=_cutter(calls))

    api = tmp_path / "api/v1"
    validate(api)
    [sound] = _json(api / "sounds.json")["sounds"]
    assert (api / sound["uri"]).read_bytes() == LOOP
    assert sound["attribution"]["changes"] == "Cut to a 25-second loop with faded ends"
    assert set(calls) == {(UPLOAD + "Sound_Loop.mp3", 8.0, 25.0)}


@pytest.mark.parametrize(
    ("served", "reported", "reason"),
    [
        (AUDIO, 999, "is 1000 bytes, not the 999 Commons reported"),
        (b"RIFF" + b"s" * 996, 1000, "does not start like an MP3"),
        (b"\xff", 1, "does not start like an MP3"),
    ],
)
def test_a_bad_download_stops_the_build_and_keeps_the_old_output(
    tmp_path: Path, served: bytes, reported: int, reason: str
) -> None:
    net = FakeWikimedia()
    net.audio["Sound A.mp3"] = served
    net.reported["Sound A.mp3"] = reported
    _run(tmp_path)
    before = _tree(tmp_path / "api/v1")

    with pytest.raises(BuildError, match=reason):
        _run(tmp_path, LATER, net=net, sounds=_sound("kick", "Sound A.mp3"))

    assert _tree(tmp_path / "api/v1") == before


def test_a_sound_taken_off_the_list_leaves_no_file_or_entry(tmp_path: Path) -> None:
    net = FakeWikimedia()
    net.audio["Sound A.mp3"] = AUDIO
    _run(tmp_path, net=net, sounds=_sound("kick", "Sound A.mp3"))
    assert (tmp_path / "api/v1/sounds/kick.mp3").is_file()

    _run(tmp_path, LATER, net=net, sounds="")

    api = tmp_path / "api/v1"
    assert not (api / "sounds/kick.mp3").exists()
    assert _json(api / "sounds.json") == {"sounds": []}
