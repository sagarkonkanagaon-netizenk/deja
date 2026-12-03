---
name: onboard
description: Seed deja memory for a repo it has not seen: how it runs, decisions and traps, anchored to files. Use on a new repo.
---

# Onboard a repo into deja

Goal: 8 to 15 high-value memories in about five minutes, each anchored to the files it comes from. Quality over count: a memory nobody will need is noise in every future briefing.

1. **Check what exists.** Call `recall` with no query. Do not duplicate what is already there.
2. **Read the sources of truth**, only what exists: `README*`, `CONTRIBUTING*`, `CLAUDE.md`, `AGENTS.md`, `docs/` index pages, `package.json` / `pyproject.toml` / `go.mod` / `Cargo.toml` / `pom.xml` / `build.gradle` / `Makefile` / `justfile`, CI workflows (`.github/workflows/*`, `.gitlab-ci.yml`), `docker-compose*`, `.env.example`, migration folders. Skim `git log --oneline -30` for recent direction.
3. **Save memories with `remember`**, one fact each, always passing `files`:
   - `decision`: architecture choices and their reasons when the docs give them (framework, database, API style, monorepo layout).
   - `gotcha`: setup traps (required services, env vars, version pins, ports, slow or flaky tests, generated files that must not be edited).
   - `note`: how to run things: the exact test, lint, build and dev commands CI uses, and in what order.
   - `todo`: only explicit open work the docs mention.
   Skip anything a reader learns from one glance at the README title.
4. **Data repos:** if there are SQL, dbt, PySpark, notebook or Airflow files, call `scan_lineage` once.
5. **Verify one command.** Run the cheapest real check CI runs (a lint or a single fast test) so deja's playbook learns it. Skip if it needs secrets or services that are not up.
6. Report what was saved as a short list of titles, and suggest `/deja brief` to see what the next session will be told.
