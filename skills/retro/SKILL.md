---
name: retro
description: Save this session's decisions, gotchas and root causes to deja. Use when a feature, fix or investigation is finished.
---

# Session retro

Look back over this session and pick out only what a future session could not learn quickly from the code or git history:

- **Decisions** made between real alternatives, and the reason ("chose cursor pagination: offset timed out past 2M rows").
- **Gotchas** that cost time: surprising behavior, environment traps, ordering constraints, misleading errors.
- **Root causes** of bugs fixed in this session, if not already saved.
- **Unfinished work** as `todo`.

For each, call `recall` with its key words first; update the existing memory (same title) instead of adding a near-duplicate. Then `remember` it with a title that stands alone, two or three lines of why, and the `files` involved.

Aim for three to six memories. Zero is a fine answer for a routine session: say so rather than saving filler. Finish with the list of titles saved.
