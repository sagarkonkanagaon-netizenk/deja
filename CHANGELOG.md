# Changelog

## 0.5.1

**Distribution**
- Published to npm as `deja-memory` by a manual GitHub Actions workflow, with provenance.

**Proof**
- `npm run proof` replays 30 real-world failures from 26 stacks and reports how often deja hands back the right fix and how often it wrongly injects one. Results are in the README, holdout set included.

**More accurate fix recall** (found by the proof)
- A fix for one module, table or rule no longer comes back for a different one: `Cannot find module 'zod'` used to get the fix for `'dotenv'`.
- The same error wrapped in extra lines (a log prefix, a klog line, an import banner) now matches when one error line is identical.
- IP addresses and `localhost` normalize to one placeholder, so `localhost:5432` and `127.0.0.1:55432` count as the same outage.
- Fix titles show `host:port` and `…/file.py` instead of internal placeholders.
- `deja status` says "1 session" and "1 recall".

## 0.5.0

**New: `/deja`, one command for everything**
- `/deja` shows a live dashboard of the repo (memory counts, a waiting handoff, open todos, latest fixes, stale memories) and takes a subcommand for every action: `fix`, `handoff`, `onboard`, `debug`, `retro`, `tidy`, `recall`, `remember`, `forget`, `todo`, `done`, `file`, `playbook`, `brief`, `lineage`, `scan`, `share`, `import`, `ui`, `stats`, `doctor`, `off`, `on`.
- `/deja fix <error>` finds the fix for a pasted error by signature across every repo, then by wording.

**New: workflow skills**
- `handoff`: a note the next session opens with. Handoffs lead the session briefing for two weeks.
- `onboard`: seeds memory for a repo deja has never seen, so the first session is already briefed.
- `debug`: memory-first debugging that records the root cause.
- `retro`: saves a session's decisions, gotchas and root causes.
- `tidy`: a memory health score, plus verifying stale memories, merging duplicates and closing finished todos.
- The existing guidance skill is now `memory-habits` and is no longer listed as a slash command.

**New CLI views**
- `deja status`, `deja why <error>` (alias `fixes`), `deja playbook`, `deja file <path>`, `deja todos`, `deja stale`, `deja health`, `deja brief`, `deja handoff <title>`.

**Other**
- Every MCP tool now declares all four annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`), so hosts can tell which tools only read, which delete, and that none reach the network.

## 0.4.0

**New: OpenAI Codex support**
- deja installs as a Codex plugin (`codex plugin marketplace add sagarkonkanagaon-netizenk/deja`, then `codex plugin add deja@deja`) with its hooks, MCP tools and skill.
- Codex and Claude Code share one memory: a fix learned in one comes back in the other.
- Hooks understand Codex payloads: files changed through `apply_patch`, and failed shell commands reported as `Exit code: N` text or an `exit_code` field on `PostToolUse`.
- The MCP server finds the user's project when an agent starts it inside the plugin folder, as Codex does.

## 0.3.0

**New: `deja ui`**
- `/deja:ui` or `deja ui` opens a visual browser of everything deja knows about a repo: memories with kind and staleness filters, learned fixes (error, fix and cause), the command playbook with pass rates, an interactive lineage graph and a session timeline.
- It is one self-contained HTML file with the data inlined: no server, no port, no network. It works offline, follows the system light or dark theme with a manual toggle, and fits phone screens.
- `--all` covers every repo on the machine, `--out FILE` picks the path and `--no-open` skips launching the browser.
- Memory text is escaped so nothing stored can break out of the page's data block.

## 0.2.0

**New: command playbook**
- deja learns which test, build, lint and run commands actually work in each repo and lists them in the session briefing, with links to fixes for the ones that need a step first.

**Accuracy**
- Error signatures ignore the summary lines every failure prints (Jest, Vitest, pytest, RSpec, Go, Gradle, Maven, make, tsc, cargo, npm), so different failing tests no longer look like the same bug.
- Signatures now recognise CamelCase exception names, assertion diffs, Go and Vitest failures, ESLint rule lines, Terraform's boxed errors, and C#/Maven positions, and they normalize durations.
- A passing run of a *different* test target no longer counts as the fix (`pytest tests/b.py` does not resolve `pytest tests/a.py`).

**Behaviour**
- After `/compact` or `/clear`, the briefing and file memories are shown again.
- Linked git worktrees share the main repository's memory.
- Slash commands and pasted blobs no longer name session summaries.
- Injected context is labelled as notes to verify, not instructions.
- The newest 200 session summaries are kept per repo (`DEJA_KEEP_SUMMARIES`), and `deja prune` clears older history.

**Performance**
- Stale checks skip hashing files whose mtime and size are unchanged.
- Files over 1 MB are not parsed for lineage inside hooks.

**Internals**
- Schema migrations via `PRAGMA user_version`; 0.1 databases upgrade in place.
- New `docs/ARCHITECTURE.md`.

## 0.1.0

- First release: error → fix memory, stale detection, contextual recall, data lineage, MCP server, CLI, slash commands and skill.
