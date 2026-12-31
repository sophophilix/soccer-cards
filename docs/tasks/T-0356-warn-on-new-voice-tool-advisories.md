---
id: T-0356
title: Warn in CI when the voice tool gets a new advisory
component: ci
kind: chore
agent: infra-implementer
paths:
  - .github/workflows/scans.yml
  - data/voice/osv-scanner.toml
  - docs/security/accepted-advisories.md
dependencies: []
max_changed_lines: 150
status: ready
---

## Goal

CI never scans `data/voice/uv.lock`, the commentary voice tool's
lockfile. On 2026-12-01 the tech lead accepted the advisories in it
(#449), because the tool runs only on the tech lead's computer. That
waiver named packages and counts, not advisory IDs. Since then OSV has
added advisories the tech lead never saw: four in `orjson` 3.13.0 (the
worst rated 9.8), one more in `transformers` and one more in `pillow`. A
quick audit of d2047b0 found them, and no check in this repository did.

After this task, CI scans the voice lockfile on every run. An advisory
the tech lead has accepted, listed by ID, passes silently. Any other
advisory shows as a warning on the run. The job never fails because of
the voice tool, so the 2026-12-01 decision still holds.

## Context

- `.github/workflows/scans.yml`, job `dependencies`: the steps that scan
  `data/pipeline/uv.lock` and `apps/api/uv.lock` are the pattern, with
  OSV-Scanner 2.7.0 checked by SHA-256 and the package-count check.
- `osv-scanner.toml` at the root holds the ignores for the site, the
  pipeline and the API. Leave it unchanged. The voice tool's ignores go
  in their own file, `data/voice/osv-scanner.toml`, passed with
  `--config`, so a voice waiver never hides a finding elsewhere.
- The advisory IDs to list: every advisory OSV-Scanner 2.7.0 reports on
  `data/voice/uv.lock` at origin/main when you build this. Find them by
  running the scanner with no ignores. On 2026-12-31 the tech lead
  accepted, in the main session, the advisories #449 did not cover (four
  in `orjson` 3.13.0, which has no fixed release, and the extra one each
  in `transformers` and `pillow`) until 2027-03-01: "yes pls", in reply
  to the lead's question. So every advisory OSV published on or before
  2026-12-31 is covered by #449 or by that decision. One published later
  (OSV's `published` field) is not: leave it out, so it shows as a
  warning, and report it. Each entry's `reason` names the
  package, says "local voice tool only, waiver #449", and gives
  `ignoreUntil = 2027-03-01`, the waiver's review date.
- `docs/security/accepted-advisories.md` has no row for the voice
  waiver. Add one open row for it, in the page's format, quoting the
  tech lead's words from #449 ("yes agree, add dependabot for
  data/voice") and the new decision, with recheck 2027-03-01.
- The comment in `.github/dependabot.yml` says the tool is "not scanned
  in CI". That file is outside this task's paths. Report it so the lead
  can fix it in a follow-up.
- Skill: `ci-supply-chain`.

## Acceptance criteria

- A step named `Scan data/voice/uv.lock (warn only)` runs in the
  `dependencies` job with `--config=data/voice/osv-scanner.toml`.
- An advisory not in that file prints one `::warning::` line per
  package, naming the package, version and advisory IDs.
- The step exits 0 when OSV-Scanner finds vulnerabilities (exit 1).
  Any other non-zero exit, or a package count below the lockfile's
  `[[package]]` count, fails the step, as for the other lockfiles.
- With every current ID listed, the step prints no warning.
- `docs/security/accepted-advisories.md` has the voice row.
- `make check COMPONENT=ci` passes.

## Edge cases

- `data/voice/uv.lock` absent (an old branch): the step says so and
  passes, as the `apps/api` step does.
- The scanner download or its checksum fails: the job fails as now.
- An entry's `ignoreUntil` passes: its advisory turns into a warning,
  not a failure.

## Tests

- ci: `make check COMPONENT=ci` (actionlint and the workflow scanners)
  on the changed workflow.
- ci: run the step's shell by hand against `data/voice/uv.lock` twice,
  once with the new config (no warning) and once with an empty config
  (warnings, exit 0), and report both outputs.

## Out of scope

- Upgrading anything in `data/voice`. chatterbox-tts 0.1.7 pins most of
  the affected packages, and `orjson` has no fixed release.
- The root `osv-scanner.toml`, the `dependency-review` job and
  `.github/dependabot.yml`.
