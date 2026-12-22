# Soccer Cards

@AGENTS.md

## Claude Code only

Pi reads `AGENTS.md` and never this file. Put anything both harnesses need
in `AGENTS.md`.

- Svelte code: the `svelte` plugin's skills and its MCP server
  (`get-documentation`, `svelte-autofixer`).
- Python tooling: `/astral:uv` for dependencies and `/astral:ruff` for lint
  and format. The type gate is still mypy (`make check COMPONENT=data`).
