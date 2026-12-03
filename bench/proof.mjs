// `npm run proof`: does deja hand back the right fix when an error repeats, and does
// it stay quiet when a different error shows up? Replays the real-world failures in
// bench/cases.mjs through the same hook handlers Claude Code and Codex call.
//
// For every case: a first session fails, runs the fix and passes, so deja learns it.
// Later, in a different checkout on a different machine path, the same error appears
// with new paths, line numbers, ports and ids: deja should inject the fix. Then a
// different error from the same tool appears: deja should inject no fix at all.
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CASES, HOLDOUT } from './cases.mjs';

process.env.DEJA_HOME = mkdtempSync(join(tmpdir(), 'deja-proof-'));
process.env.DEJA_DB = ':memory:';
const { failure, postToolUse, sessionStart } = await import('../src/hooks.mjs');
const { tokens } = await import('../src/util.mjs');

const repo = (name) => {
  const root = join(process.env.DEJA_HOME, name);
  mkdirSync(join(root, '.git'), { recursive: true });
  return root;
};
const ctx = (r) => r?.hookSpecificOutput?.additionalContext ?? '';
const fail = (cwd, session_id, command, error) => failure({ cwd, session_id, tool_name: 'Bash', tool_input: { command }, error });
const pass = (cwd, session_id, command) => postToolUse({ cwd, session_id, tool_name: 'Bash', tool_input: { command }, tool_response: { stdout: 'ok' } });

const ALL = [...CASES.map((c) => ({ ...c, set: 'main' })), ...HOLDOUT.map((c) => ({ ...c, set: 'holdout' }))];

// 1. Learn: one session per case, in the developer's first checkout.
const first = repo('laptop-checkout');
ALL.forEach((c, i) => {
  const s = `learn-${i}`;
  sessionStart({ cwd: first, session_id: s });
  fail(first, s, c.cmd, c.first);
  for (const step of c.fix) pass(first, s, step);
  pass(first, s, c.cmd);
});

// 2. Recall: weeks later, another checkout, new session, same error with different details.
const later = repo('other-machine-clone');
const results = ALL.map((c, i) => {
  const s = `later-${i}`;
  sessionStart({ cwd: later, session_id: s });
  const t = performance.now();
  const hit = ctx(fail(later, s, c.cmd, c.later));
  const ms = performance.now() - t;
  const recalled = hit.includes(c.fix[0]);
  // 3. Stay quiet: a different failure from the same tool must not bring back any learned fix.
  const miss = ctx(fail(later, `${s}-other`, c.cmd, c.other));
  const wrong = ALL.some((k) => miss.includes(k.fix[0]));
  return { set: c.set, stack: c.stack, cmd: c.cmd, recalled, wrong, tokens: tokens(hit), ms };
});

const n = results.length;
const hits = results.filter((r) => r.recalled);
const avgTokens = Math.round(hits.reduce((a, r) => a + r.tokens, 0) / Math.max(1, hits.length));
const p50 = [...results.map((r) => r.ms)].sort((a, b) => a - b)[Math.floor(n / 2)];
const stacks = new Set(results.map((r) => r.stack)).size;
const score = (rs) => ({ n: rs.length, recalled: rs.filter((r) => r.recalled).length, wrong: rs.filter((r) => r.wrong).length });
const pct = (a, b) => `${Math.round((100 * a) / b)}%`;

console.log(`deja proof: ${n} real-world failures across ${stacks} stacks, Node ${process.versions.node}\n`);
console.log('| Set | Stack | Command | Same error later: fix handed back | Different error: stayed quiet |');
console.log('| --- | --- | --- | :---: | :---: |');
for (const r of results) console.log(`| ${r.set} | ${r.stack} | \`${r.cmd}\` | ${r.recalled ? '✔' : '✘'} | ${r.wrong ? '✘' : '✔'} |`);
console.log('');
/** @type {Array<[string, typeof results]>} */
const sets = [['Main set', results.filter((r) => r.set === 'main')], ['Holdout set', results.filter((r) => r.set === 'holdout')], ['All', results]];
for (const [name, rs] of sets) {
  const s = score(rs);
  console.log(`${name.padEnd(12)} fix handed back ${s.recalled}/${s.n} (${pct(s.recalled, s.n)}), wrong fix injected ${s.wrong}/${s.n}`);
}
console.log(`Cost of a recall: ~${avgTokens} tokens of context, ${p50.toFixed(1)} ms in-process (p50)`);
const all = score(results);
if (process.argv.includes('--strict') && (all.recalled < n || all.wrong)) process.exit(1);
