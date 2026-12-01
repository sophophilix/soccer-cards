"""Run every stage and replace `data/api/v1/` in one step (`game-data-api` skill).

The build writes a new folder beside the API, validates it, and only then
swaps it in, so a failure leaves the last good output. Unchanged records keep
their `updateTime`, and an unchanged release its index stamp (ADR 0005 D3).
Slugs are kept in the committed registry `ids.toml`: a registered slug never
changes and is never given to another Q-id (ADR 0005 D2).
"""

import contextlib
import json
import shutil
import tempfile
import tomllib
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from soccer_cards_data import commentary, grades, names, normalise, photos, wikidata
from soccer_cards_data.commons import Avatar, check_photo
from soccer_cards_data.http import PoliteClient, mediawiki_error
from soccer_cards_data.loops import cut_loop_bytes, looks_like_mp3
from soccer_cards_data.ratings import FORMULA_VERSION
from soccer_cards_data.sounds import (
    MAX_LOOP_SOURCE_BYTES,
    MAX_SOUND_BYTES,
    Kept,
    SoundBudgetError,
    check_budget,
    check_sounds,
)
from soccer_cards_data.validate import ValidationError, validate
from soccer_cards_data.wikidata import WikidataError

API_DIR = Path(__file__).resolve().parents[3] / "api" / "v1"
MAX_PHOTO_BYTES = 25_000_000  # The largest original photo downloaded.
# In the order the index lists them.
LISTS = ("clubs", "credits", "players", "sounds", "commentary")
IDS_FILE = Path(__file__).resolve().parents[2] / "ids.toml"
IDS_HEADER = "# Stable ids (ADR 0005 D2), written by `scdata build`. Never reuse one."
KINDS = ("players", "clubs")
# Address, start, length, the file's bytes -> MP3.
ByteCutter = Callable[[str, float, float, bytes, bool], bytes]
_CLUB_PARAMS = {
    "action": "wbgetentities",
    "languages": "en|mul",
    "format": "json",
    "props": "labels|claims",
    "formatversion": "2",
}
# Instance of (P31) for a women's side that `wikidata.FOOTBALL_CLUBS` lacks, and
# the two that say a club is a women's one.
_WOMENS_TEAM = frozenset(("Q28140340",))
_WOMENS_CLUBS = frozenset(("Q51481377", "Q28140340"))
STAMP = ("dataVersion", "generateTime")  # Index fields that move with a release.


class BuildError(Exception):
    """The run stopped before the swap. The last good output is untouched."""


def build(
    client: PoliteClient,
    *,
    now: str,
    api_dir: Path = API_DIR,
    grades_file: Path = grades.PLAYERS_FILE,
    overrides_file: Path = grades.OVERRIDES_FILE,
    photos_file: Path = grades.PHOTOS_FILE,
    clubs_file: Path = grades.CLUBS_FILE,
    sounds_file: Path = grades.SOUNDS_FILE,
    ids_file: Path = IDS_FILE,
    lines_file: Path = commentary.LINES_FILE,
    chosen_dir: Path = commentary.CHOSEN_DIR,
    cut_bytes: ByteCutter = cut_loop_bytes,
) -> tuple[str, ...]:
    """Build the API at `now`, an RFC 3339 moment, and return what was dropped.

    Raises:
        BuildError: No players, no single national team code, or a schema
            failure. A stage's own error passes through. Nothing is swapped.
    """
    entries = grades.load_grades(grades_file)
    if not entries:
        raise BuildError(f"{grades_file.name} lists no players")
    overrides = grades.load_overrides(entries, overrides_file)
    chosen = grades.load_photo_choices(entries, photos_file)
    corrections = grades.load_club_corrections(entries, clubs_file)
    sound_choices = grades.load_sound_choices(sounds_file)
    voice = _commentary(lines_file, chosen_dir)  # Before any download.
    facts = {qid: wikidata.fetch_player(client, qid) for qid in sorted(entries)}
    corrected = _corrected_clubs(client, corrections, facts)  # Before any download.
    years = {q: y for q, f in facts.items() if (y := names.birth_year(f)) is not None}
    labels = {qid: names.display_name(f) for qid, f in facts.items()}
    codes = _team_codes(facts)  # Before any download.
    _check_positions(facts, entries)  # Also before any download.
    ids = _read_ids(ids_file)
    slugs = ids["players"] = _slugs(ids["players"], labels, years)
    problems = [line for f in facts.values() for line in f.skipped]
    api_dir.parent.mkdir(parents=True, exist_ok=True)
    leftovers = sorted(api_dir.parent.glob(f".{api_dir.name}-*"))
    if not api_dir.exists() and (
        kept := [p for p in leftovers if p.name.endswith("-old")]
    ):
        kept[0].rename(api_dir)  # A run was killed between the renames.
    for stale in leftovers:
        if not stale.name.endswith("-old"):
            shutil.rmtree(stale, ignore_errors=True)
    work = Path(tempfile.mkdtemp(prefix=f".{api_dir.name}-", dir=api_dir.parent))
    work.chmod(0o755)  # mkdtemp gives 0700, and this folder becomes the served API.
    try:
        # First, while Wikimedia has seen few requests: ffmpeg's own are not paced.
        sound_list, sound_problems = _sounds(client, sound_choices, work, cut_bytes)
        problems += sound_problems
        _write_commentary(work, voice, sound_list)
        records = []
        for qid, fact in facts.items():
            photo = _photo(client, fact, chosen.get(qid), slugs[qid], work)
            if isinstance(photo, Avatar):
                problems.append(f"{qid}: avatar, {photo.reason!a}")
            record = normalise.build_player(
                fact,
                entries[qid],
                overrides.get(qid),
                photo,
                slug=slugs[qid],
                national_team_code=codes[qid],
                update_time=now,
                correction=corrected.get(qid),
            )
            records.append(record)
            problems += record.problems
        problems += _career_report(records)
        problems += _left_out_report(facts.values())
        problems += _write_all(
            work, api_dir, records, ids["clubs"], now, sound_list, voice
        )
        try:
            validate(work)
        except ValidationError as exc:
            raise BuildError(str(exc)) from exc
        _write_ids(ids_file, ids)  # Before the swap, so no live slug is unregistered.
        _swap(work, api_dir)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return tuple(problems)


@dataclass(frozen=True)
class Check:
    """What `scdata check` says about one Q-id: `line` is ready to print."""

    qid: str
    ok: bool
    line: str


def check_players(client: PoliteClient, qids: Iterable[str]) -> list[Check]:
    """Run the build's pre-download checks on these players alone.

    Fetches only the given Q-ids, once each, and writes nothing. A player is
    refused for the same reasons the build refuses it: no item, no single
    national team code, no usable position or a label that isn't a plain name.
    """
    results = []
    for qid in dict.fromkeys(qids):
        try:
            results.append(_check_player(client, qid))
        except (WikidataError, BuildError, names.LabelError) as exc:
            shown = qid if qid.isascii() and qid.isprintable() else ascii(qid)
            results.append(Check(qid, False, f"{shown}: {exc}"))
    return results


def _check_player(client: PoliteClient, qid: str) -> Check:
    facts = wikidata.fetch_player(client, qid)
    names.display_name(facts)
    code = _team_codes({qid: facts})[qid]
    position = _any_position(facts)
    open_clubs = sorted(
        (
            s
            for s in facts.clubs
            if s.end is None and not normalise.is_youth_side(s.team_label)
        ),
        key=lambda s: (s.start or "", s.team),
    )
    club = "no club"  # As the build: a missing or unplain club label isn't a refusal.
    if open_clubs:
        with contextlib.suppress(names.LabelError):
            club = names.club_name(open_clubs[-1].team, open_clubs[-1].team_label)
    return Check(qid, True, f"{qid}: ok {code} {position} {club}")


def _any_position(facts: wikidata.PlayerFacts) -> str:
    """Return the card position for either grade group, or fail as the build does."""
    for group in ("outfield", "goalkeeper"):
        try:
            return normalise.card_position(
                facts, grades.GradeEntry(facts.qid, group, {}, {})
            )
        except normalise.NormaliseError:
            continue
    raise BuildError(f"needs a usable position: {facts.qid} lists none")


def _career_report(records: list[normalise.PlayerRecord]) -> list[str]:
    """Count the players with spells, and the spells with games and goals."""
    spells = [s for r in records for s in r.career]
    full = sum(1 for s in spells if s.appearances and s.goals)
    return [
        f"career spells: {sum(1 for r in records if r.career)} of {len(records)} "
        f"players have spells, {len(spells)} spells, {full} with games and goals"
    ]


def _left_out_report(facts: Iterable[wikidata.PlayerFacts]) -> list[str]:
    """List each youth, reserve or academy club the rule leaves out, once."""
    found = {
        s.team: s.team_label
        for f in facts
        for s in f.clubs
        if s.team_label and normalise.is_youth_side(s.team_label)
    }
    if not found:
        return []
    listed = ", ".join(
        f"{label} ({q})" for q, label in sorted(found.items(), key=_by_label)
    )
    return [f"left out {len(found)} reserve, youth or academy sides: {listed}"]


def _by_label(item: tuple[str, str | None]) -> tuple[str, str]:
    return (item[1] or "", item[0])


def _photo(
    client: PoliteClient,
    fact: wikidata.PlayerFacts,
    choice: grades.PhotoChoice | None,
    slug: str,
    work: Path,
) -> normalise.SizedPhoto | Avatar | None:
    """Check the player's Commons photo, and write it when it may be published.

    A hand choice replaces Wikidata's P18, or removes the photo.
    """
    file_name = fact.photo if choice is None else choice.file
    if file_name is None:
        return None
    decision = check_photo(client, file_name)
    if isinstance(decision, Avatar):
        return decision
    image = client.get_bytes(decision.image_url, max_bytes=MAX_PHOTO_BYTES)
    return normalise.SizedPhoto(decision, photos.write_photo(image, slug, work))


def _sounds(
    client: PoliteClient,
    choices: list[grades.SoundChoice],
    work: Path,
    cut_bytes: ByteCutter,
) -> tuple[list[dict[str, object]], list[str]]:
    """Write each kept sound and return its entries. A refused one is reported."""
    cuts: dict[tuple[str, float, float, bool], bytes] = {}

    def cut(source: str, start: float, seconds: float, clean: bool) -> int:
        audio = client.get_bytes(source, max_bytes=MAX_LOOP_SOURCE_BYTES)
        data = cut_bytes(source, start, seconds, audio, clean)
        cuts[source, start, seconds, clean] = data
        return len(data)

    try:
        report = check_sounds(client, choices, cut)
    except SoundBudgetError as exc:
        raise BuildError(str(exc)) from exc
    loops = {c.file: (c.loop_start, c.loop_seconds, c.clean) for c in choices}
    entries = []
    for sound in report.kept:
        start, seconds, clean = loops[sound.file]
        if start is not None and seconds is not None:
            data = cuts[sound.audio_url, start, seconds, clean]
        else:
            data = client.get_bytes(sound.audio_url, max_bytes=MAX_SOUND_BYTES)
        _check_mp3(sound, data)
        entry = _sound_entry(sound)
        (work / "sounds").mkdir(exist_ok=True)
        (work / str(entry["uri"])).write_bytes(data)
        entries.append(entry)
    problems = [f"sound {r.file}: refused, {r.reason!a}" for r in report.refused]
    return entries, problems


def _commentary(lines_file: Path, chosen_dir: Path) -> commentary.Commentary:
    try:
        return commentary.load_commentary(lines_file, chosen_dir)
    except commentary.CommentaryError as exc:
        raise BuildError(str(exc)) from exc


def _write_commentary(
    work: Path, voice: commentary.Commentary, sounds: list[dict[str, object]]
) -> None:
    """Write each clip, once the sounds and the clips fit the budget together."""
    sound_bytes = sum(int(str(s["bytes"])) for s in sounds)
    try:
        check_budget(sound_bytes, sum(len(data) for data in voice.clips.values()))
    except SoundBudgetError as exc:
        raise BuildError(str(exc)) from exc
    (work / "commentary").mkdir(exist_ok=True)
    for uri, data in voice.clips.items():
        (work / uri).write_bytes(data)


def _check_mp3(sound: Kept, data: bytes) -> None:
    if len(data) != sound.size:
        raise BuildError(
            f"sound {sound.file} is {len(data)} bytes, "
            f"not the {sound.size} Commons reported"
        )
    if not looks_like_mp3(data):
        raise BuildError(f"sound {sound.file} does not start like an MP3")


def _sound_entry(sound: Kept) -> dict[str, object]:
    credit: dict[str, object] = {
        "author": sound.author,
        "licenseCode": sound.license_code,
        "sourceUri": sound.source_uri,
    }
    if sound.changes:
        credit["changes"] = sound.changes
    uri = f"sounds/{sound.role}.mp3"
    return {"role": sound.role, "uri": uri, "bytes": sound.size, "attribution": credit}


def _corrected_clubs(
    client: PoliteClient,
    corrections: Mapping[str, grades.ClubCorrection],
    facts: Mapping[str, wikidata.PlayerFacts],
) -> dict[str, normalise.CorrectedClub]:
    """Read each corrected club from Wikidata and check the line, or fail naming it.

    A club must be a football club with a plain label, and on the player's side:
    women's for a woman, men's for a man.
    """
    ids = sorted({c.club for c in corrections.values()})
    items: dict[str, object] = {}
    for i in range(0, len(ids), wikidata.BATCH):
        params = _CLUB_PARAMS | {"ids": "|".join(ids[i : i + wikidata.BATCH])}
        reply = client.get_json(wikidata.API_URL, params, check=mediawiki_error)
        entities = reply.get("entities") if isinstance(reply, dict) else None
        if not isinstance(entities, dict):
            raise BuildError("unexpected reply from Wikidata for the club corrections")
        items.update(entities)
    found: dict[str, normalise.CorrectedClub] = {}
    for qid, line in sorted(corrections.items()):
        club = _club_item(items.get(line.club), line)
        try:
            names.club_name(club.qid, club.label)
        except names.LabelError as exc:
            raise BuildError(f"{qid}: club {exc}") from exc
        try:
            normalise.check_correction(facts[qid], club)
        except normalise.NormaliseError as exc:
            raise BuildError(str(exc)) from exc
        found[qid] = club
    return found


def _club_item(item: object, line: grades.ClubCorrection) -> normalise.CorrectedClub:
    """Return the club a correction names, or raise BuildError naming its line."""
    where = f"{line.qid}: {line.club}"
    if not isinstance(item, dict) or "missing" in item:
        raise BuildError(f"{where} is not an item in Wikidata")
    claims = item.get("claims")
    kinds = _item_ids(claims, "P31")
    classes = _item_ids(claims, "P2094")
    if not (wikidata.FOOTBALL_CLUBS | _WOMENS_TEAM) & kinds:
        raise BuildError(f"{where} is not a football club")
    women = wikidata.WOMENS_FOOTBALL in classes or bool(_WOMENS_CLUBS & kinds)
    labels = item.get("labels")
    label = None
    for language in ("en", "mul"):
        value = labels.get(language) if isinstance(labels, dict) else None
        text = value.get("value") if isinstance(value, dict) else None
        if isinstance(text, str) and text.strip():
            label = text
            break
    return normalise.CorrectedClub(line.club, label, women, line.source, line.checked)


def _item_ids(claims: object, prop: str) -> frozenset[str]:
    """Return the item ids a property names, leaving out deprecated statements."""
    found = set()
    for statement in claims.get(prop, []) if isinstance(claims, dict) else []:
        if not isinstance(statement, dict) or statement.get("rank") == "deprecated":
            continue
        snak = statement.get("mainsnak")
        value = snak.get("datavalue") if isinstance(snak, dict) else None
        body = value.get("value") if isinstance(value, dict) else None
        if isinstance(body, dict) and isinstance(body.get("id"), str):
            found.add(body["id"])
    return frozenset(found)


def _team_codes(facts: Mapping[str, wikidata.PlayerFacts]) -> dict[str, str]:
    """Return each player's one senior national team code, or fail naming all."""
    codes: dict[str, str] = {}
    failed = []
    for qid, fact in facts.items():
        try:
            current, _ = normalise.current_senior_teams(fact)
        except normalise.NormaliseError as exc:
            failed.append(str(exc))
            continue
        found = sorted({s.code for s in current if s.code})
        if len(found) == 1:
            codes[qid] = found[0]
        else:
            failed.append(f"{qid}: found {found}")
    if failed:
        raise BuildError("needs one national team code: " + "; ".join(failed))
    return codes


def _check_positions(
    facts: Mapping[str, wikidata.PlayerFacts], entries: Mapping[str, grades.GradeEntry]
) -> None:
    """Fail naming every player with no usable position."""
    failed = []
    for qid, fact in facts.items():
        try:
            normalise.card_position(fact, entries[qid])
        except normalise.NormaliseError as exc:
            failed.append(str(exc))
    if failed:
        raise BuildError("needs a usable position: " + "; ".join(failed))


def _slugs(
    known: Mapping[str, str],
    labels: Mapping[str, str],
    years: Mapping[str, int] | None = None,
) -> dict[str, str]:
    """Keep every registered slug and give each new Q-id one nobody has had."""
    slugs = dict(known)  # Retired slugs stay, so a new name can't take one.
    new = {qid: label for qid, label in labels.items() if qid not in known}
    for qid, wanted in sorted(names.assign_slugs(new, years).items()):
        slug, n = wanted, 2
        while slug in slugs.values():
            slug, n = f"{wanted}-{n}", n + 1
        slugs[qid] = slug
    return slugs


def _read_ids(path: Path) -> dict[str, dict[str, str]]:
    """Return the registry, empty when the file doesn't exist yet."""
    text = path.read_text(encoding="utf-8") if path.is_file() else ""
    data = tomllib.loads(text)
    return {kind: dict(data.get(kind, {})) for kind in KINDS}


def _write_ids(path: Path, ids: Mapping[str, Mapping[str, str]]) -> None:
    """Write the registry sorted, through a partial file so it is never cut short."""
    lines = [IDS_HEADER]
    for kind in KINDS:
        entries = (f'{q} = "{s}"' for q, s in sorted(ids[kind].items()))
        lines += ["", f"[{kind}]", *entries]
    partial = path.with_suffix(".part")
    partial.write_text("\n".join(lines) + "\n", encoding="utf-8")
    partial.replace(path)


def _write_all(
    work: Path,
    old: Path,
    records: list[normalise.PlayerRecord],
    club_slugs: dict[str, str],
    now: str,
    sounds: list[dict[str, object]],
    voice: commentary.Commentary,
) -> list[str]:
    """Write every file into `work`, keeping the times of what didn't change.

    New clubs are added to `club_slugs`, the registry's club entries. Returns
    the report lines for the women's sides that were renamed.
    """
    club_names = {
        r.club_qid: r.club_display_name
        for r in records
        if r.club_qid and r.club_display_name
    }
    club_names |= {s.club_qid: s.club_display_name for r in records for s in r.career}
    women = frozenset().union(*(r.women for r in records))
    named = normalise.tell_womens_sides_apart(club_names, women)
    renamed = sorted(q for q in club_names if named[q] != club_names[q])
    club_names = named
    club_slugs.update(_slugs(club_slugs, club_names))
    old_list = _load(old / "clubs.json", {"clubs": []})["clubs"]
    old_clubs = {c["name"]: c for c in old_list}
    clubs: dict[str, dict[str, object]] = {}
    for record in records:
        if record.club_qid in club_slugs:
            club = f"clubs/{club_slugs[record.club_qid]}"
            record.player["club"] = record.summary["club"] = club
        if record.career:
            record.player["careerSpells"] = [
                s.body(club_slugs[s.club_qid]) for s in record.career
            ]
        for qid in [record.club_qid, *(s.club_qid for s in record.career)]:
            if qid in club_slugs:
                club = f"clubs/{club_slugs[qid]}"
                body: dict[str, object] = {"name": club, "updateTime": now}
                body["displayName"] = club_names[qid]
                clubs[club] = _keep_time(body, old_clubs.get(club))
        path = f"{record.player['name']}.json"
        _write(work / path, _keep_time(record.player, _load(old / path, None)))
    bodies: dict[str, list[dict[str, object]]] = {
        "clubs": list(clubs.values()),
        "credits": [
            {"player": r.player["name"]} | {k: p[k] for k in ("uri", "attribution")}
            for r in records
            if isinstance(p := r.player.get("photo"), dict)
        ],
        "players": [r.summary for r in records],
        "sounds": sounds,
    }
    for name, items in bodies.items():
        key = {"credits": "player", "sounds": "uri"}.get(name, "name")
        _write(work / f"{name}.json", {name: sorted(items, key=lambda i: str(i[key]))})
    _write(work / "commentary.json", {"credit": voice.credit, "lines": voice.lines})
    index: dict[str, object] = {
        "formulaVersion": FORMULA_VERSION,
        "collections": [
            {"collectionId": c, "uri": f"{c}.json", "schemaId": f"{c}.schema.json"}
            | {"itemCount": len(bodies[c]) if c in bodies else len(voice.lines)}
            for c in LISTS
        ],
    }
    previous: dict[str, Any] = _load(old / "index.json", {})
    same = {k: v for k, v in previous.items() if k not in STAMP} == index
    if same and _files(work) == _files(old):
        index |= {k: previous[k] for k in STAMP}
    else:
        version = previous.get("dataVersion", 0) + 1
        index |= {"dataVersion": version, "generateTime": now}
    _write(work / "index.json", index)
    if not renamed:
        return []
    listed = ", ".join(f"{q} to {club_names[q]}" for q in renamed)
    plural = "s" if len(renamed) > 1 else ""
    return [f"renamed {len(renamed)} women's side{plural}: {listed}"]


def _keep_time(new: dict[str, object], old: object) -> dict[str, object]:
    """Keep the old `updateTime` when nothing else in the record changed."""
    if isinstance(old, dict) and {**old, "updateTime": ""} == {**new, "updateTime": ""}:
        return new | {"updateTime": old["updateTime"]}
    return new


def _files(root: Path) -> dict[str, bytes]:
    """Return every file but the index, by its path inside `root`."""
    found = (p for p in sorted(root.rglob("*")) if p.is_file())
    files = {p.relative_to(root).as_posix(): p.read_bytes() for p in found}
    files.pop("index.json", None)
    return files


def _swap(work: Path, api_dir: Path) -> None:
    """Move `work` into place. If the second rename fails, the old copy goes back."""
    retired = work.with_name(work.name + "-old")
    if api_dir.exists():
        api_dir.rename(retired)
    try:
        work.rename(api_dir)
    except OSError:
        if retired.exists():
            retired.rename(api_dir)
        raise
    shutil.rmtree(retired, ignore_errors=True)


def _write(path: Path, body: Mapping[str, object]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(body, ensure_ascii=False, indent=2, sort_keys=True)
    path.write_text(text + "\n", encoding="utf-8")


def _load(path: Path, missing: Any) -> Any:
    """Return the file's JSON, or `missing` when there is no such file."""
    if not path.is_file():
        return missing
    return json.loads(path.read_text(encoding="utf-8"))
