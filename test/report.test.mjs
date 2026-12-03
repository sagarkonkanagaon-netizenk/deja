import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ctx, repo, write } from './helpers.mjs';
import { failure, postToolUse, sessionStart } from '../src/hooks.mjs';
import { addMemory } from '../src/store.mjs';
import { aboutFile, fixes, health, playbook, staleList, status, todos } from '../src/report.mjs';

const bash = (cwd, session_id, command) => ({ cwd, session_id, tool_name: 'Bash', tool_input: { command }, tool_response: { stdout: '' } });

test('status on an empty repo points at onboarding', () => {
  assert.match(status(repo()), /Nothing recorded yet.*\/deja onboard/s);
});

test('a pasted error finds the fix learned for it, even from another repo', () => {
  const a = repo();
  failure({ cwd: a, session_id: 'r1', tool_name: 'Bash', tool_input: { command: 'pytest' }, error: "E   ModuleNotFoundError: No module named 'polars'" });
  postToolUse(bash(a, 'r1', 'uv add polars'));
  postToolUse(bash(a, 'r1', 'pytest'));
  const b = repo();
  const out = fixes(b, "E   ModuleNotFoundError: No module named 'polars'\n  at /some/other/path.py:3");
  assert.match(out, /Same error seen before/);
  assert.match(out, /uv add polars/);
  assert.match(fixes(b, "ModuleNotFoundError: No module named 'polars'"), /Similar fixes:[\s\S]*uv add polars/);
  assert.match(fixes(b, 'TypeError: something never seen in any repo xyzzy'), /not seen this error before/);
  assert.match(playbook(a), /pytest/);
});

test('a handoff leads the next briefing and shows in status', () => {
  const cwd = repo();
  addMemory({ project: cwd, kind: 'decision', title: 'Errors use problem+json', body: 'clients parse type' });
  addMemory({ project: cwd, kind: 'note', title: 'Finish the auth refactor', body: 'middleware done; tests next', tags: ['handoff'] });
  const brief = ctx(sessionStart({ cwd, session_id: 'h1' }));
  assert.ok(brief.indexOf('Handoff from a previous session') < brief.indexOf('Decisions and gotchas'));
  assert.match(brief, /tests next/);
  assert.match(status(cwd), /Handoff waiting: #\d+/);
});

test('file view, stale list, todos and health report what needs attention', () => {
  const cwd = repo({ 'src/db.ts': 'v1' });
  addMemory({ project: cwd, kind: 'gotcha', title: 'Pool size must stay under 20 on RDS', files: ['src/db.ts'] });
  addMemory({ project: cwd, kind: 'gotcha', title: 'Pool size must stay under 20 for RDS proxy' });
  addMemory({ project: cwd, kind: 'todo', title: 'Add retry to the webhook client' });
  assert.match(aboutFile(cwd, 'src/db.ts'), /Pool size must stay under 20 on RDS/);
  assert.match(todos(cwd), /webhook client/);
  assert.match(staleList(cwd), /No memory is out of date/);
  write(cwd, 'src/db.ts', 'v2, changed');
  assert.match(staleList(cwd), /stale.*\n\s+files: src\/db\.ts/);
  const h = health(cwd);
  assert.match(h, /\d+\/100/);
  assert.match(h, /Likely duplicates/);
  assert.match(h, /Stale, check against the code/);
  assert.match(h, /with no files/);
});
