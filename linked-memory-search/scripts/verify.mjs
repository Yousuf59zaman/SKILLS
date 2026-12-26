// Isolated smoke tests, no owner data, network calls, service restarts or agent writes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./recall.mjs', import.meta.url));
function fixture(t) {
  const tmp = fs.realpathSync(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(tmp, 'linked-search-test-'));
  t.after(() => {
    if (path.dirname(fs.realpathSync(dir)) === tmp && path.basename(dir).startsWith('linked-search-test-'))
      fs.rmSync(dir, {recursive: true, force: true});
  });
  const workspace = path.join(dir, 'workspace');
  const notes = path.join(workspace, 'memory');
  const cx = path.join(dir, 'CODEXENCE');
  const database = path.join(dir, 'fixture.sqlite');
  fs.mkdirSync(notes, {recursive: true});
  fs.mkdirSync(path.join(cx, 'Shared'), {recursive: true});
  const put = (file, text) => fs.writeFileSync(path.join(notes, file), text);
  const invoke = (...args) => spawnSync(process.execPath, ['--no-warnings', cli, ...args], {
    cwd: dir, encoding: 'utf8', timeout: 15000,
    env: {
      SYSTEMROOT: process.env.SYSTEMROOT, HOME: dir, USERPROFILE: dir,
      UNIFIED_MEMORY_OPENCLAW_WORKSPACE: workspace, CODEXENCE_ROOT: cx,
      UNIFIED_MEMORY_DB_FILE: database
    }
  });
  function run(...args) {
    const out = invoke('--private', ...args);
    assert.equal(out.status, 0, out.stderr);
    return out.stdout;
  }
  const check = () => JSON.parse(run('--check'));
  return {put, run, check, invoke, database, cx, notes, dir};
}

test('private scope required, protected sources, mirrors, nested files and hardlinks excluded', t => {
  const {put, run, check, invoke, notes, dir} = fixture(t);
  put('safe.md', 'orchid visible\npassword = excludedMarker\n');
  put('credentials.md', 'excludedMarker');
  put('unified-shared-memory.md', 'excludedMarker');
  fs.mkdirSync(path.join(notes, 'nested'));
  put('nested/other.md', 'excludedMarker');
  put('outside.md', 'excludedMarker');
  fs.linkSync(path.join(notes, 'outside.md'), path.join(dir, 'extra.md'));
  assert.equal(invoke('--query', 'orchid').status, 2);
  assert.equal(invoke('--private', '--check', '--project', '../trap').status, 2);
  assert.equal(invoke('--private', '--query', 'orchid', '--limit', '0').status, 2);
  assert.equal(check().sources.notes, 1);
  assert.doesNotMatch(run('--query', 'excludedMarker'), /excludedMarker/);
  assert.match(run('--query', 'orchid'), /orchid visible/);
});

test('Bangla and Banglish, direct link, reverse link and topic-only association', t => {
  const {put, run, check, cx} = fixture(t);
  put('rollout.md', 'Telegram staging approved. [[PROJECT-INDEX]]\n');
  put('channel.md', 'Telegram delivery\n');
  fs.writeFileSync(path.join(cx, 'Shared', 'PROJECT-INDEX.md'), 'Orchid overview');
  assert.equal(check().references, 1);
  const text = run('--query', 'amar টেলিগ্রাম স্টেজিং');
  assert.match(text, /staging approved/);
  assert.match(text, /REFERENCES .*PROJECT-INDEX/);
  assert.match(run('--query', 'Orchid'), /REFERENCED_BY .*rollout/);
  const links = JSON.parse(run('--query', 'telegram staging', '--links'));
  assert.ok(links.some(l => l.relation === 'SHARED_TOPIC' && l.via === 'telegram'));
  assert.ok(links.some(l => l.relation === 'REFERENCES' && l.from === 'rollout.md'));
});

test('index reuses unchanged sources, refreshes changed files and drops deleted files', t => {
  const {put, run, check, notes, dir} = fixture(t);
  put('memo.md', 'sproutMarker content');
  put('other.md', 'unrelated text');
  assert.equal(check().changed, 2);
  assert.equal(check().changed, 0);
  put('memo.md', 'orchardMarker new content');
  assert.equal(check().changed, 1);
  assert.doesNotMatch(run('--query', 'sproutMarker'), /sproutMarker/);
  assert.match(run('--query', 'orchardMarker'), /orchardMarker/);
  fs.unlinkSync(path.join(notes, 'memo.md'));
  assert.equal(check().removed, 1);
  assert.doesNotMatch(run('--query', 'orchardMarker'), /orchardMarker/);
  const cache = path.join(dir, '.linked-memory-cache');
  for (const name of fs.readdirSync(cache))
    assert.equal(fs.readFileSync(path.join(cache, name)).includes('orchardMarker'), false);
});

test('SQLite shared decisions stay read-only, refresh on edits, and can be excluded', t => {
  const {put, run, check, database} = fixture(t);
  put('note.md', 'plain source');
  const db = new DatabaseSync(database);
  db.exec("CREATE TABLE memory_entries(id TEXT,category TEXT,title TEXT,content TEXT,updated_at TEXT);" +
    "INSERT INTO memory_entries VALUES ('sample','decision','Orchid','amberMarker','2025-01-01');");
  db.close();
  const before = fs.readFileSync(database);
  assert.equal(check().sharedStore, 'read-only');
  assert.match(run('--query', 'amberMarker'), /amberMarker/);
  assert.deepEqual(fs.readFileSync(database), before);
  const writer = new DatabaseSync(database);
  writer.exec("UPDATE memory_entries SET content='tealMarker'");
  writer.close();
  assert.match(run('--query', 'tealMarker'), /tealMarker/);
  assert.doesNotMatch(run('--query', 'tealMarker', '--no-store'), /tealMarker/);
});

test('status prioritizes current sections, ambiguous links stay unresolved', t => {
  const {put, run, cx} = fixture(t);
  put('memo.md', '[[PROJECT-INDEX]]');
  put('PROJECT-INDEX.md', 'first');
  fs.writeFileSync(path.join(cx, 'Shared', 'PROJECT-INDEX.md'), 'second');
  fs.writeFileSync(path.join(cx, 'Shared', 'ORCHID-STATUS.md'),
    '## 2025-01-01\nOrchid staging paused\n## 2025-02-01\nOrchid staging restored\n');
  assert.equal(JSON.parse(run('--ephemeral', '--check', '--project', 'Orchid')).references, 0);
  assert.match(run('--query', 'orchid staging', '--project', 'Orchid'), /staging restored/);
});

test('unknown database format is reported without changing the store', t => {
  const {put, invoke, database} = fixture(t);
  put('brief.md', 'allowed');
  fs.writeFileSync(database, 'incompatible fixture');
  const result = invoke('--private', '--check');
  assert.equal(result.status, 3);
  assert.equal(JSON.parse(result.stdout).sharedStore, 'unavailable');
  assert.equal(fs.readFileSync(database, 'utf8'), 'incompatible fixture');
});
