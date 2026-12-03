---
name: handoff
description: Leave a handoff in deja so the next session picks up where this one stopped. Use when wrapping up or switching tasks.
argument-hint: "[anything the next session must know]"
---

# Handoff to the next session

deja shows the newest handoff at the top of the next session's briefing, in this repo, for two weeks. Write it for a capable colleague who has none of this conversation.

1. Collect the facts, not the story: the goal, what is done (with file paths), what is half done, what is next in order, and anything that will bite (a failing test, a migration not yet run, a flag left on). Run `git status` and `git diff --stat` if the repo uses git, so the list of touched files is real.
2. Save it with the deja `remember` tool:
   - `kind`: `note`
   - `tags`: `["handoff"]`
   - `title`: the goal in one line, starting with a verb ("Finish moving auth to middleware").
   - `body`: up to about 12 short lines: `Done:`, `In progress:`, `Next:`, `Watch out:`. Add the user's note ($ARGUMENTS) verbatim if there is one.
   - `files`: the files that matter, so the handoff is flagged stale if someone else changes them first.
3. Save each separate unfinished item that will outlive the handoff as its own `todo` memory.
4. Tell the user in one line that the next session in this repo opens with it.

When you pick up a handoff at the start of a session and the work it describes is finished, `forget` it so it stops leading the briefing.
