// Private, offline fallback. The only writable database is a disposable index.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { LinkedSearch, isProtectedTopic, redactSensitiveOutput } from './linked-search.mjs';

const text = { type: 'string' }, flag = { type: 'boolean' };
const usage = 'node recall.mjs --private (--check | --query "topic" [--links]) [--workspace PATH] [--cx-root PATH] [--project NAME] [--limit 3] [--no-store] [--ephemeral]';

function clean(value) {
  return redactSensitiveOutput(value)
    .replace(/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/\S+/gi, '[connection redacted]')
    .replace(/\b(?:gh[pousr]_|github_pat_|xox[bpars]-|AIza|eyJ)[\w.-]{15,}/g, '[token redacted]')
    .replace(/\b\d{9,}\b/g, '[number redacted]')
    .replace(/^.*\b(?:authorization|cookie|passphrase|private[_ -]?key|bot[_ -]?token|[a-z_]*database_url)\b.*$/gim, '[restricted line]');
}

// Refuse indirect roots, including nested junctions and non-local UNC paths.
function regular(file, directory) {
  const resolved = path.resolve(file);
  const root = path.parse(resolved).root;
  if (root.startsWith('\\\\')) return false;
  const parts = resolved.slice(root.length).split(path.sep);
  let current = root;
  for (const [i, part] of parts.entries()) {
    current = path.join(current, part);
    const st = fs.lstatSync(current, {throwIfNoEntry: false});
    if (!st || st.isSymbolicLink()) return false;
    if (i < parts.length - 1 || directory) {
      if (!st.isDirectory()) return false;
    } else if (!st.isFile() || st.nlink !== 1) return false;
  }
  return true;
}

function cacheRoot(home) {
  if (!regular(home, true)) return null;
  const dir = path.join(home, '.linked-memory-cache');
  try {
    if (!fs.lstatSync(dir, {throwIfNoEntry: false})) fs.mkdirSync(dir, {mode: 0o700});
    return regular(dir, true) ? dir : null;
  } catch { return null; }
}

function sharedStore(file) {
  let db, status = file ? 'missing' : 'disabled';
  if (file && fs.lstatSync(file, {throwIfNoEntry: false})) {
    status = 'unavailable';
    try {
      if (!regular(file, false)) throw Error();
      db = new DatabaseSync(file, {readOnly: true});
      db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA busy_timeout=1500');
      const schema = db.prepare("SELECT type, sql FROM sqlite_master WHERE name='memory_entries'").get();
      if (schema?.type !== 'table' || !/^CREATE TABLE/i.test(schema.sql)) throw Error();
      db.prepare('SELECT id,category,title,content,updated_at FROM memory_entries LIMIT 0').all();
      status = 'read-only';
    } catch { db?.close(); db = null; }
  }
  db ??= new DatabaseSync(':memory:');
  return {
    status, db,
    getRevision: () => status === 'read-only'
      ? db.prepare('SELECT count(*) AS n, max(updated_at) AS last FROM memory_entries').get() : null,
    listEntries: () => status === 'read-only'
      ? db.prepare('SELECT id, category, title, content, updated_at AS updatedAt FROM memory_entries').all() : []
  };
}

function run() {
  const {values: v} = parseArgs({options: {
    private: flag, check: flag, links: flag, ephemeral: flag, 'no-store': flag,
    workspace: text, 'cx-root': text, project: text, query: text, limit: text, help: flag
  }});
  if (v.help) return console.log(usage);
  const query = v.query?.trim(), limit = Number(v.limit ?? 3);
  const project = v.project?.toUpperCase();
  if (!v.private || (v.check ? v.query !== undefined || v.links : !query || query.length > 240)
      || !Number.isInteger(limit) || limit < 1 || limit > 20
      || (project !== undefined && (!/^[A-Z0-9][A-Z0-9_-]{0,63}$/.test(project) || isProtectedTopic(project)))) {
    console.error(usage);
    process.exitCode = 2;
    return;
  }
  const env = process.env, home = os.homedir();
  const workspace = path.resolve(v.workspace || env.UNIFIED_MEMORY_OPENCLAW_WORKSPACE || path.join(home, '.openclaw', 'workspace'));
  const cx = v['cx-root'] || env.CODEXENCE_ROOT || (path.basename(process.cwd()).toUpperCase() === 'CODEXENCE' ? process.cwd() : null);
  const cxRoot = cx ? path.resolve(cx) : null;
  const memoryDir = path.join(workspace, 'memory');
  const root = env.UNIFIED_MEMORY_ROOT || path.join(home, 'ai-shared-brain', 'unified-memory-mcp');
  const databaseFile = v['no-store'] ? null : path.resolve(env.UNIFIED_MEMORY_DB_FILE || path.join(root, 'unified-memory.sqlite'));
  if ((fs.existsSync(workspace) && !regular(workspace, true)) || (v.workspace && !regular(workspace, true))
      || (cxRoot && !regular(cxRoot, true)) || (project && !cxRoot)) {
    console.error('Check workspace and CODEXENCE roots. Use direct local directories.');
    process.exitCode = 2;
    return;
  }
  const store = sharedStore(databaseFile);
  const paths = {
    workspace, memoryDir, memoryFile: path.join(workspace, 'MEMORY.md'),
    mirrorFile: path.join(memoryDir, 'unified-shared-memory.md'),
    databaseFile, cxRoot, project, root: v.ephemeral ? null : cacheRoot(home)
  };
  const search = new LinkedSearch(paths, store, clean);
  try {
    const docs = search.refresh();
    const counts = {};
    let references = 0;
    for (const d of docs.values()) {
      counts[d.group] = (counts[d.group] || 0) + 1;
      references += [...d.links.values()].filter(r => r === 'REFERENCES').length;
    }
    if (v.check) {
      console.log(JSON.stringify({
        sources: counts, references, sharedStore: store.status,
        cache: paths.root && !search.temporary ? 'local' : 'temporary',
        changed: search.lastChanged, removed: search.lastRemoved
      }));
    } else {
      if (store.status !== 'read-only' && databaseFile) console.error('Shared store unavailable. Searching eligible Markdown only.');
      if (v.links) {
        const graph = search.network(query, {nodes: [], edges: []}).connected_network;
        const labels = new Map(graph.nodes.map(n => [n.id, clean(n.label)]));
        console.log(JSON.stringify(graph.edges.map(e => ({
          from: labels.get(e.source), to: labels.get(e.target), relation: e.relation, via: e.details
        }))));
      } else console.log(search.search(query, limit, 'all'));
    }
    if (!docs.size || store.status === 'unavailable') process.exitCode = 3;
  } finally {
    search.close();
    store.db.close();
  }
}

try { run(); }
catch (err) {
  console.error(err.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' ? usage : 'Recall failed. Verify Node 24, local paths and SQLite access. Retry with --ephemeral or --no-store to isolate the issue.');
  process.exitCode = 1;
}
