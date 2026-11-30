"""The committed `data/api/v1` folder is valid and can fill a pack (T-0084)."""

import json
import tomllib
from collections import Counter
from pathlib import Path
from typing import Any

from soccer_cards_data.grades import load_club_corrections, load_grades
from soccer_cards_data.normalise import is_youth_side
from soccer_cards_data.validate import validate

PIPELINE = Path(__file__).resolve().parents[1]
API = Path(__file__).resolve().parents[2] / "api/v1"
PLAYER_COUNT = 292


def _json(rel: str) -> Any:
    return json.loads((API / rel).read_text(encoding="utf-8"))


def test_the_committed_folder_passes_the_schema() -> None:
    validate(API)


def test_it_holds_every_player_in_the_set() -> None:
    assert len(_json("players.json")["players"]) == PLAYER_COUNT
    assert len(list((API / "players").glob("*.json"))) == PLAYER_COUNT


def test_every_photo_has_a_credit_and_every_credit_a_file() -> None:
    credited = {c["uri"] for c in _json("credits.json")["credits"]}
    on_disk = {f"photos/{p.name}" for p in (API / "photos").glob("*.webp")}
    on_players = {
        p["photo"]["uri"] for p in _json("players.json")["players"] if "photo" in p
    }
    assert on_disk == credited
    assert on_players <= credited


def test_it_holds_a_photo_for_every_player_but_the_avatars() -> None:
    players = _json("players.json")["players"]
    avatars = [p["displayName"] for p in players if "photo" not in p]
    assert avatars == [
        "Aymen Dahmen",
        "Can Uzun",
        "Cecilie Fløe",
        "Christiane Endler",
        "Emma Færge",
        "Ermedin Demirovi\u0107",
        "Ferdi Kad\u0131o\u011flu",
        "Giorgi Kochorashvili",
        "Irene Paredes",
        "Kenan Y\u0131ld\u0131z",
        "Lennart Karl",
        "Peter Schmeichel",
        "Roland Sallai",
        "Salma Paralluelo",
        "Vicki Becho",
        "Vincenzo Grifo",
    ]
    assert len(list((API / "photos").glob("*.webp"))) == PLAYER_COUNT - len(avatars)


def test_the_tier_spread_lets_a_pack_be_drawn() -> None:
    tiers = Counter(p["tier"] for p in _json("players.json")["players"])
    assert tiers["BASE"] >= 8
    for tier in ("RARE", "LEGEND", "ICON"):
        assert tiers[tier] >= 1


def test_messi_and_ronaldo_are_icons() -> None:
    tiers = {p["name"]: p["tier"] for p in _json("players.json")["players"]}
    assert tiers["players/lionel-messi"] == "ICON"
    assert tiers["players/cristiano-ronaldo"] == "ICON"


def test_every_spells_club_is_in_clubs_and_spells_are_ordered() -> None:
    clubs = {c["name"] for c in _json("clubs.json")["clubs"]}
    with_spells = 0
    for path in (API / "players").glob("*.json"):
        spells = json.loads(path.read_text(encoding="utf-8")).get("careerSpells")
        if spells is None:
            continue
        with_spells += 1
        assert {s["club"] for s in spells} <= clubs, path.name
        starts = [s["startYear"] for s in spells]
        assert starts == sorted(starts), path.name
        assert all(s.get("endYear", s["startYear"]) >= s["startYear"] for s in spells)
    assert with_spells > 0


def test_no_two_clubs_share_a_display_name() -> None:
    names = [c["displayName"] for c in _json("clubs.json")["clubs"]]
    assert [n for n, count in Counter(names).items() if count > 1] == []


def test_no_reserve_or_academy_side_is_a_club() -> None:
    names = {c["displayName"] for c in _json("clubs.json")["clubs"]}
    assert not names & {
        "FC Barcelona Atlètic",
        "Australian Institute of Sport Football Program",
        "New South Wales Institute of Sport",
    }
    assert not [n for n in names if is_youth_side(n)]


def test_the_corrected_players_show_their_new_clubs() -> None:
    ids = tomllib.loads((PIPELINE / "ids.toml").read_text(encoding="utf-8"))
    corrections = load_club_corrections(load_grades())
    players = {p["name"]: p for p in _json("players.json")["players"]}
    clubs = {c["name"] for c in _json("clubs.json")["clubs"]}

    for qid, line in corrections.items():
        slug = ids["players"][qid]
        club = f"clubs/{ids['clubs'][line.club]}"
        assert players[f"players/{slug}"]["club"] == club
        assert _json(f"players/{slug}.json")["club"] == club
        assert club in clubs
    kiedrzynek = players["players/katarzyna-kiedrzynek"]
    assert kiedrzynek["club"] == "clubs/paris-saint-germain-feminine"
    assert players["players/klara-buhl"]["club"] == "clubs/fc-bayern-munich-women"


def test_the_published_sounds_pass_the_schema_and_stay_under_2_mb() -> None:
    sounds = _json("sounds.json")["sounds"]
    roles = {"music-match", "crowd", "whistle", "goal-roar", "kick"}
    assert {s["role"] for s in sounds} == roles
    for sound in sounds:
        assert (API / sound["uri"]).stat().st_size == sound["bytes"]
    assert sum(s["bytes"] for s in sounds) <= 2_000_000
    assert _json("index.json")["collections"][-1]["itemCount"] == len(sounds)


def test_the_published_credits_have_no_link_and_the_loops_say_what_changed() -> None:
    by_role = {s["role"]: s["attribution"] for s in _json("sounds.json")["sounds"]}
    assert not [
        c for c in by_role.values() if "<" in c["author"] or "http" in c["author"]
    ]
    assert by_role["music-match"]["author"] == "Jason Shaw, audionautix.com"
    assert "changes" in by_role["music-match"]
    assert by_role["music-match"]["changes"] == (
        "Cut to a 25-second loop with faded ends"
    )
    assert "noise reduced" in by_role["crowd"]["changes"]
    assert "changes" not in by_role["kick"]
