import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { mergeWorkflow } from './sync-workflow-instructions.mjs';

const cli = fileURLToPath(new URL('./sync-agent-skills.mjs', import.meta.url));
const start = '<!-- project-workflow-default:start -->';
const end = '<!-- project-workflow-default:end -->';
const files = {
  codex: '.codex/AGENTS.md', claude: '.claude/CLAUDE.md', antigravity: '.gemini/GEMINI.md',
  vscode: 'appdata/Code/User/prompts/owner-context.instructions.md', opencode: '.config/opencode/AGENTS.md',
};

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow home-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const env = { ...process.env, HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'appdata') };
  const root = spawnSync(process.execPath, ['-p', 'require("os").homedir()'], { env, encoding: 'utf8' });
  assert.equal(root.stdout.trim(), home);
  const run = (args, expected = 0) => {
    const res = spawnSync(process.execPath, [cli, '--no-github-check', '--json', ...args],
      { env, cwd: home, encoding: 'utf8' });
    assert.equal(res.status, expected, res.stderr);
    return JSON.parse(res.stdout);
  };
  return { home, run };
}

test('fresh checkout install creates five personalized blocks, then normal sync is a no-op', t => {
  const { home, run } = fixture(t);
  const args = ['--install-workflow'];
  const dry = run(args);
  assert.deepEqual(fs.readdirSync(home), []);
  assert.equal(dry.operations.length, 5);
  assert.deepEqual(dry.workflowInstructions.map(r => r.action), Array(5).fill('would-create'));
  const result = run([...args, '--apply']);
  assert.equal(result.applied.copiedMissing, 5);
  assert.equal(result.workflowInstructions.length, 5);
  for (const [client, rel] of Object.entries(files)) {
    const body = fs.readFileSync(path.join(home, rel), 'utf8');
    const op = result.operations.find(o => o.target === client);
    assert.equal(op.id, 'project-workflow');
    assert.equal(body.split(start).length, 2);
    assert.equal(body.split(end).length, 2);
    assert.ok(body.includes(path.join(op.destPath, 'SKILL.md').replaceAll('\\', '/')));
    assert.ok(body.includes('omit both QA prompts'));
    assert.ok(body.includes('Omit the workflow status footer'));
    assert.ok(body.includes('Frontend → backend → UI'));
    assert.ok(body.includes('Swagger → backend'));
    const guide = fs.readFileSync(path.join(op.destPath, 'references/manual-learning.md'), 'utf8');
    const workflow = fs.readFileSync(path.join(op.destPath, 'SKILL.md'), 'utf8');
    for (const doc of [body, workflow, guide]) {
      assert.ok(doc.includes('Step N.M-এর goal কী?'));
      assert.ok(doc.includes('Use only examples from the current project'));
      assert.ok(doc.includes('Never use everyday analogies'));
      assert.doesNotMatch(doc, /real-life example|everyday comparison|একটা বাস্তব উদাহরণ|fictional shop/i);
      assert.ok(doc.includes('Omit Postman unless explicitly requested'));
      assert.ok(doc.includes('Brief test summary'));
      assert.doesNotMatch(doc, /Swagger (?:and|or) Postman|Swagger\/Postman/i);
    }
    assert.ok(guide.includes('style B fill:'));
    for (const heading of ['Frontend → backend → UI', 'Swagger → backend']) {
      assert.ok(guide.includes('### ' + heading));
      assert.ok(workflow.includes(heading));
    }
    assert.ok(body.includes('**Next step**'));
    assert.ok(!body.includes('owner-context:start'));
    if (client === 'vscode') assert.ok(body.startsWith('---\napplyTo: "**"\n---\n'));
  }
  const again = run(['--apply']);
  assert.equal(again.applied.backupRoot, null);
  assert.deepEqual(again.workflowInstructions.map(r => r.action), Array(5).fill('unchanged'));
});

test('normal sync previews, preserves other sections, BOM, CRLF and a rollback copy', t => {
  const { run, home } = fixture(t);
  const file = path.join(home, files.codex);
  fs.mkdirSync(path.dirname(file));
  const old = '\uFEFF# keep\r\n' + start + '\r\noutdated\r\n' + end + '\r\nother instructions';
  fs.writeFileSync(file, old);
  run(['--install-workflow', '--apply', '--create-missing-roots', '--no-workflow-instructions']);
  assert.equal(fs.readFileSync(file, 'utf8'), old);
  const preview = run([]);
  assert.equal(preview.workflowInstructions[0].action, 'would-update');
  assert.equal(fs.readFileSync(file, 'utf8'), old);
  const result = run(['--apply']);
  const updated = fs.readFileSync(file, 'utf8');
  assert.equal(fs.readFileSync(result.workflowInstructions[0].backup, 'utf8'), old);
  assert.ok(updated.startsWith('\uFEFF# keep\r\n' + start));
  assert.ok(updated.endsWith(end + '\r\nother instructions'));
  assert.doesNotMatch(updated, /(?<!\r)\n|outdated/);
  const custom = run(['--codex-root', path.join(home, 'custom')]);
  assert.equal(custom.workflowInstructionsSkipped, 'custom roots');
});

test('install from checkout backs up an older skill and leaves unrelated skills untouched', t => {
  const { run, home } = fixture(t);
  const root = path.join(home, '.codex/skills');
  const old = path.join(root, 'project-workflow');
  const other = path.join(root, 'unrelated');
  for (const f of [old, other]) {
    fs.mkdirSync(f, { recursive: true });
    fs.writeFileSync(path.join(f, 'SKILL.md'), 'earlier copy');
  }
  const result = run(['--install-workflow', '--apply']);
  assert.equal(result.applied.replacedOutdated, 1);
  const backup = result.operations.find(op => op.target === 'codex').backupPath;
  assert.equal(fs.readFileSync(path.join(backup, 'SKILL.md'), 'utf8'), 'earlier copy');
  assert.equal(fs.readFileSync(path.join(other, 'SKILL.md'), 'utf8'), 'earlier copy');
  assert.equal(fs.existsSync(path.join(home, '.claude/skills/unrelated')), false);
  assert.equal(run(['--install-workflow', '--apply']).operations.length, 0);
});

test('partial, duplicate or reversed markers and incompatible VS Code scope are blocked', () => {
  for (const invalid of [start, end, end+'\n'+start, [start,end,start,end].join('\n')]) {
    assert.throws(() => mergeWorkflow(invalid, 'block', false), /Ambiguous/);
  }
  assert.throws(() => mergeWorkflow('---\napplyTo: "*.js"\n---\n', 'block', true), /applyTo/);
});

test('malformed existing instructions survive a blocked apply', t => {
  const { run, home } = fixture(t);
  const file = path.join(home, files.claude);
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, start);
  const result = run(['--install-workflow', '--create-missing-roots', '--apply'], 1);
  assert.equal(result.workflowInstructions.find(r => r.client === 'claude').action, 'blocked');
  assert.equal(fs.readFileSync(file, 'utf8'), start);
});
