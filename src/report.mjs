// Read-only views behind `/deja` and the CLI: a status dashboard, fix lookup for a
// pasted error, the playbook, stale and todo lists, what is known about a file, and
// a memory health check. Every function returns text; nothing here writes to stdout.
import { resolve } from 'node:path';
import { openDb } from './db.mjs';
import { errorSignature } from './errors.mjs';
import { fixesFor, latestHandoff, refreshStaleness, search } from './store.mjs';
import { ago, oneLine, projectName, relPath } from './util.mjs';

const row = (m) => `#${m.id} [${m.kind}${m.stale ? ', stale' : ''}] ${oneLine(m.title, 110)} (${ago(m.updated_at)})`;
const fixGist = (m) => oneLine(m.body.split('\nFix: ').pop(), 220);

/** One screen: what deja knows about this repo and what needs attention. */
export function status(project) {
  const db = openDb();
  refreshStaleness(project);
  const kinds = db.prepare("SELECT kind, COUNT(*) n FROM memories WHERE project = ? GROUP BY kind ORDER BY n DESC").all(project);
  const total = kinds.reduce((n, k) => n + k.n, 0);
  const one = (sql, ...a) => db.prepare(sql).get(project, ...a)?.n ?? 0;
  const stale = one("SELECT COUNT(*) n FROM memories WHERE project = ? AND stale = 1 AND kind != 'summary'");
  const sessions = one('SELECT COUNT(*) n FROM sessions WHERE project = ?');
  const recalled = one("SELECT COALESCE(SUM(hits), 0) n FROM memories WHERE project = ?");
  const datasets = one("SELECT COUNT(*) n FROM datasets WHERE project = ? AND kind != 'dag'");
  const out = [`deja · ${projectName(project)}`];
  if (!total && !sessions) {
    out.push('Nothing recorded yet. Work normally and deja learns as you go, or run `/deja onboard` to seed memory from this repo now.');
    return out.join('\n');
  }
  out.push(`${total} memories (${kinds.map((k) => `${k.n} ${k.kind}`).join(', ') || 'none'}) · ${sessions} session${sessions === 1 ? '' : 's'} · ${recalled} recall${recalled === 1 ? '' : 's'}${datasets ? ` · ${datasets} datasets mapped` : ''}`);
  const handoff = latestHandoff(project);
  if (handoff) out.push('', `Handoff waiting: ${row(handoff)}`);
  const todos = db.prepare("SELECT * FROM memories WHERE project = ? AND kind = 'todo' ORDER BY updated_at DESC LIMIT 5").all(project);
  if (todos.length) out.push('', 'Open todos:', ...todos.map((m) => '- ' + row(m)));
  const fixes = db.prepare("SELECT * FROM memories WHERE project = ? AND kind = 'fix' ORDER BY updated_at DESC LIMIT 3").all(project);
  if (fixes.length) out.push('', 'Latest fixes learned:', ...fixes.map((m) => `- ${row(m)}\n  ${fixGist(m)}`));
  if (stale) out.push('', `${stale} memor${stale === 1 ? 'y is' : 'ies are'} possibly outdated. \`/deja stale\` lists them for review.`);
  const last = db.prepare("SELECT * FROM memories WHERE project = ? AND kind = 'summary' ORDER BY created_at DESC LIMIT 1").get(project);
  if (last) out.push('', `Last session (${ago(last.created_at)}): ${oneLine(last.title, 120)}`);
  return out.join('\n');
}

/** Learned fixes. Given error text, matches its signature first (any repo), then words. */
export function fixes(project, query = '') {
  const db = openDb();
  const q = String(query || '').trim();
  if (!q) {
    const rows = db.prepare("SELECT * FROM memories WHERE project = ? AND kind = 'fix' ORDER BY updated_at DESC LIMIT 15").all(project);
    if (!rows.length) return 'No fixes learned in this repo yet. deja records one when a failing command later passes.';
    return rows.map((m) => `${row(m)}\n  ${fixGist(m)}`).join('\n');
  }
  const sig = errorSignature(q);
  const exact = sig ? fixesFor(sig.signature, project, 3) : [];
  const seen = new Set(exact.map((m) => m.id));
  const similar = search({ project, query: q, kind: 'fix', limit: 5, allProjects: true }).filter((m) => !seen.has(m.id)).slice(0, 3);
  if (!exact.length && !similar.length) return 'deja has not seen this error before. Once it is fixed, the fix is recorded automatically.';
  const lines = [];
  if (exact.length) lines.push('Same error seen before:', ...exact.map((m) => `- ${row(m)}${m.project !== project ? ` in ${projectName(m.project)}` : ''}\n  ${fixGist(m)}`));
  if (similar.length) lines.push(`${exact.length ? '\n' : ''}Similar fixes:`, ...similar.map((m) => `- ${row(m)}${m.project !== project ? ` in ${projectName(m.project)}` : ''}\n  ${fixGist(m)}`));
  return lines.join('\n');
}

/** The commands that work here, with pass and fail counts. */
export function playbook(project) {
  const rows = openDb().prepare('SELECT * FROM commands WHERE project = ? ORDER BY ok DESC, last_ok DESC LIMIT 25').all(project);
  if (!rows.length) return 'No commands learned yet. deja learns test, build and run commands as they pass.';
  return rows.map((c) => `${c.ok >= 2 ? '✔' : '·'} ${c.command}  (worked ${c.ok}×${c.fail ? `, failed ${c.fail}×` : ''}${c.last_ok ? `, last ${ago(c.last_ok)}` : ''})`).join('\n');
}

/** Memories whose files changed since they were written, with the files. */
export function staleList(project) {
  refreshStaleness(project);
  const db = openDb();
  const rows = db.prepare("SELECT * FROM memories WHERE project = ? AND stale = 1 AND kind != 'summary' ORDER BY updated_at DESC LIMIT 30").all(project);
  if (!rows.length) return 'No memory is out of date.';
  const files = db.prepare('SELECT path FROM anchors WHERE memory_id = ?');
  return rows.map((m) => `${row(m)}\n  files: ${files.all(m.id).map((f) => f.path).join(', ')}`).join('\n');
}

export function todos(project) {
  const rows = openDb().prepare("SELECT * FROM memories WHERE project = ? AND kind = 'todo' ORDER BY updated_at DESC LIMIT 30").all(project);
  if (!rows.length) return 'No open todos.';
  return rows.map((m) => `${row(m)}${m.body ? '\n  ' + oneLine(m.body, 200) : ''}`).join('\n');
}

/** Everything anchored to a file, plus the sessions that changed it. */
export function aboutFile(project, path) {
  const db = openDb();
  refreshStaleness(project);
  const rel = relPath(project, resolve(project, path));
  const rows = db.prepare(`SELECT m.* FROM anchors a JOIN memories m ON m.id = a.memory_id
    WHERE m.project = ? AND (a.path = ? OR a.path LIKE ?) ORDER BY (m.kind = 'summary'), m.updated_at DESC LIMIT 20`).all(project, rel, `%${rel}`);
  if (!rows.length) return `Nothing recorded about ${rel}.`;
  return [`${rel}:`, ...rows.map((m) => `- ${row(m)}${m.body && m.kind !== 'summary' ? '\n  ' + oneLine(m.kind === 'fix' ? fixGist(m) : m.body, 200) : ''}`)].join('\n');
}

/** Memory health: duplicates, stale entries, old todos, unanchored notes, and a score. */
export function health(project) {
  const db = openDb();
  refreshStaleness(project);
  const mem = db.prepare("SELECT m.*, (SELECT COUNT(*) FROM anchors a WHERE a.memory_id = m.id) files FROM memories m WHERE project = ? AND kind != 'summary'").all(project);
  if (!mem.length) return 'No saved memories yet, so nothing to check.';
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const words = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 2));
  const dupes = [];
  for (let i = 0; i < mem.length && dupes.length < 10; i++) {
    const a = words(mem[i].title);
    for (let j = i + 1; j < mem.length; j++) {
      const b = words(mem[j].title);
      const inter = [...a].filter((w) => b.has(w)).length;
      if (a.size >= 3 && b.size >= 3 && inter / Math.max(a.size, b.size) >= 0.6) dupes.push([mem[i], mem[j]]);
    }
  }
  const stale = mem.filter((m) => m.stale);
  const oldTodos = mem.filter((m) => m.kind === 'todo' && Date.now() - m.updated_at > 30 * 86_400_000);
  const loose = mem.filter((m) => !m.files && ['decision', 'gotcha', 'fix'].includes(m.kind));
  const never = mem.filter((m) => !m.hits && Date.now() - m.created_at > 60 * 86_400_000);
  const penalty = (dupes.length * 3 + stale.length * 2 + oldTodos.length + loose.length + never.length * 0.5) / mem.length;
  const score = Math.max(0, Math.round(100 - penalty * 40));
  const out = [`Memory health for ${projectName(project)}: ${score}/100 across ${mem.length} saved memories.`];
  const block = (title, items, fmt) => items.length && out.push('', `${title} (${items.length}):`, ...items.slice(0, 8).map(fmt));
  block('Likely duplicates, merge or forget one', dupes, ([a, b]) => `- ${row(a)}\n  ${row(b)}`);
  block('Stale, check against the code', stale, (m) => '- ' + row(m));
  block('Todos older than 30 days', oldTodos, (m) => '- ' + row(m));
  block('Decisions, gotchas and fixes with no files (never flagged stale)', loose, (m) => '- ' + row(m));
  block('Never recalled in 60+ days', never, (m) => '- ' + row(m));
  if (out.length === 1) out.push('Nothing to clean up.');
  return out.join('\n');
}
