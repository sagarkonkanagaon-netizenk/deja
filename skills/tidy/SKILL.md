---
name: tidy
description: Clean deja memory: verify stale memories against the code, merge duplicates, close finished todos.
---

# Tidy deja memory

1. Run `node "${CLAUDE_PLUGIN_ROOT}/bin/deja.mjs" health` to get the score and the lists.
2. **Stale memories first.** For each one, `get` it, read its files as they are now, and decide:
   - Still true: save it again with `remember` using the same title, kind and files. That re-anchors it and clears the stale flag.
   - Partly true: save the corrected version under the same title.
   - No longer true: `forget` it.
3. **Duplicates:** keep the clearer one (rewrite it to cover both if needed), `forget` the other.
4. **Old todos:** check the code; `forget` the finished ones and leave the rest.
5. **Loose decisions, gotchas and fixes (no files):** find the file each one is about and save it again with `files`, so it can be flagged stale in future.
6. Do not touch session summaries. Do not delete anything you could not verify; list those for the user instead.
7. Run `health` again and report the score before and after, and what changed, in a few lines.
