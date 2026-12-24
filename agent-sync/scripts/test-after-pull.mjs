import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {planSetup,applyPlan,patch,previousReminder} from './after-pull.mjs';

const root = fileURLToPath(new URL('../../',import.meta.url));
const meta = JSON.parse(fs.readFileSync(path.join(root,'tools/personal-chrome/updates.json'),'utf8'));
function fixture(t) {
  const parent = fs.realpathSync(os.tmpdir());
  const home = fs.mkdtempSync(path.join(parent,'skills-pull-test-'));
  t.after(()=>{
    if (path.dirname(home)===parent && path.basename(home).startsWith('skills-pull-test-'))
      fs.rmSync(home,{recursive:true,force:true});
  });
  const at = rel=>path.join(home,rel);
  const dir = rel=>fs.mkdirSync(at(rel),{recursive:true});
  const put = (rel,txt)=>{dir(path.dirname(rel)); fs.writeFileSync(at(rel),txt);};
  const get = rel=>fs.readFileSync(at(rel),'utf8');
  const plan = ()=>planSetup({home});
  return {home,at,dir,put,get,plan};
}
const action = (plan,key)=>plan.groups.find(g=>g.key===key)?.action;
const pending = plan=>plan.groups.filter(g=>g.action==='update').map(g=>g.key);

test('agent pull on a fresh Windows home is scoped, repeatable and leaves pairing to the owner',t=>{
  const {dir,put,get,at,plan}=fixture(t);
  for (const p of ['.codex/skills','.claude','.gemini','.config/opencode','.copilot',
    'AppData/Roaming/Code/User','.openclaw/workspace']) dir(p);
  const original='\uFEFF# Keep me\r\nMore rules\r\n';
  put('.claude/CLAUDE.md',original);
  const first=plan();
  assert.equal(first.pairing,'pending');
  assert.equal(get('.claude/CLAUDE.md'),original);
  assert.ok(!fs.existsSync(at('.codex/scripts')));
  assert.equal(action(first,'openclaw-plugins'),'blocked');
  const name=applyPlan(first);
  assert.equal(get('.codex/backups/'+name+'/claude.before'),original);
  assert.match(get('.codex/AGENTS.md'),/-PersonalChrome/);
  assert.match(get('.codex/scripts/Invoke-MuseTask.ps1'),/switch\]\$PersonalChrome/);
  assert.match(get('.codex/scripts/MuseTaskCore.ps1'),/Get-MusePersonalConfig/);
  assert.doesNotMatch(get('.codex/scripts/PersonalChromeBrowse.mjs'),/Profile \d+/i);
  assert.match(get('.claude/CLAUDE.md'),/^\uFEFF/);
  assert.ok(get('.claude/CLAUDE.md').includes(original.slice(1)));
  assert.doesNotMatch(get('.claude/CLAUDE.md'),/(?<!\r)\n/);
  assert.match(get('AppData/Roaming/Code/User/prompts/owner-context.instructions.md'),/^---\napplyTo: "\*\*"/);
  for(const file of ['.copilot/copilot-instructions.md','.gemini/GEMINI.md','.config/opencode/AGENTS.md',
    '.config/opencode/browser-profile-rule.md','.openclaw/workspace/AGENTS.md','.openclaw/workspace/TOOLS.md'])
    assert.match(get(file),/skills-pull-reminder:start/);
  assert.match(get('.openclaw/workspace/TOOLS.md'),/personal_chrome/);
  assert.ok(!fs.existsSync(at('.codex/scripts/personal-chrome.binding.local.json')));
  assert.ok(!fs.existsSync(at('.openclaw/workspace/plugins')));
  assert.deepEqual(pending(plan()),[]);
  assert.equal(applyPlan(plan()),undefined);
});

test('existing binding and model settings stay intact. No extra clients appear on a second pass', t=>{
  const {put,get,plan,at}=fixture(t);
  const file='.config/opencode/opencode.jsonc';
  const binding='.codex/scripts/personal-chrome.binding.local.json';
  put(binding,'private fixture, deliberately not JSON');
  const config='{\n  "model": "unchanged",\n  "agent": { "browser": {\n    '+meta.prompt.previous+'\n  } }\n}';
  put(file,config);
  const first=plan();
  assert.equal(first.pairing,'present-unverified');
  const backup=applyPlan(first);
  assert.equal(get(binding),'private fixture, deliberately not JSON');
  assert.equal(get(file),config.replace(meta.prompt.previous,meta.prompt.next));
  assert.equal(get('.codex/backups/'+backup+'/prompt.before'),meta.prompt.previous);
  assert.deepEqual(pending(plan()),[]);
  assert.ok(!fs.existsSync(at('.codex/AGENTS.md')));
  assert.ok(!fs.existsSync(at('.gemini')));
});

test('custom launcher, unrelated links, malformed instructions and scoped VS Code prompts stay untouched',t=>{
  const {put,get,plan,at,dir}=fixture(t);
  put('.codex/scripts/MuseTaskCore.ps1','custom launcher');
  put('.claude/CLAUDE.md','<!-- owner-personal-chrome:start -->');
  put('AppData/Roaming/Code/User/prompts/owner-context.instructions.md','---\napplyTo: "*.ts"\n---\n');
  put('unrelated','other');
  fs.linkSync(at('unrelated'),at('.codex/AGENTS.md'));
  dir('.gemini');
  const first=plan();
  for (const key of ['vscode','launcher','codex','claude']) assert.equal(action(first,key),'blocked');
  applyPlan(first);
  assert.ok(!fs.existsSync(at('.codex/scripts/Invoke-MuseTask.ps1')));
  assert.equal(get('.codex/scripts/MuseTaskCore.ps1'),'custom launcher');
  assert.equal(get('unrelated'),'other');
  assert.match(get('.gemini/GEMINI.md'),/Personal Chrome only/);
});

test('known Codex shadow homes retain their link and existing executor policy',t=>{
  const {put,plan,at,get}=fixture(t);
  const peer='.codex/multi-auth/runtime-shadow-homes/test/AGENTS.md';
  put(peer,'<!-- codex-muse-executor:start -->\n-PersonalChrome with OpenCode Browse\n<!-- codex-muse-executor:end -->');
  fs.linkSync(at(peer),at('.codex/AGENTS.md'));
  applyPlan(plan());
  assert.equal(fs.statSync(at(peer)).nlink,2);
  assert.match(get(peer),/skills-pull-reminder/);
  assert.doesNotMatch(get(peer),/owner-personal-chrome:start/);
  assert.deepEqual(pending(plan()),[]);
});

test('legacy stock launcher upgrades from committed base. Unknown patch output fails closed', t=>{
  const {dir,put,get,plan}=fixture(t);
  dir('.claude');
  for(const name of ['Invoke-MuseTask.ps1','MuseTaskCore.ps1']){
    const base=execFileSync('git',['-C',root,'show','HEAD:tools/codex-muse-launcher/'+name],{encoding:'utf8'});
    put('.codex/scripts/'+name,base);
    assert.throws(()=>patch(base,{...meta[name],result:'invalid'}),/unexpected patch result/);
  }
  applyPlan(plan());
  assert.match(get('.codex/scripts/MuseTaskCore.ps1'),/--standalone/);
  assert.deepEqual(pending(plan()),[]);
  const hash=s=>createHash('sha256').update(s).digest('hex');
  assert.equal(patch('one\r\ntwo\r\n',{base:hash('one\ntwo'),result:hash('one\nnew\ntwo'),edits:[[1,0,'new']]}),'one\r\nnew\r\ntwo\r\n');
  assert.throws(()=>patch('custom router',meta.router),/unrecognized/);
});

test('a concurrent edit stops the batch before writing', t=>{
  const {dir,put,plan,get,at}=fixture(t);
  dir('.gemini');
  put('.claude/CLAUDE.md','before');
  const first=plan();
  put('.claude/CLAUDE.md','concurrent');
  assert.throws(()=>applyPlan(first),/changed since preview/);
  assert.equal(get('.claude/CLAUDE.md'),'concurrent');
  assert.ok(!fs.existsSync(at('.gemini/GEMINI.md')));
});

test('an empty home and unsupported flags cannot install anything',t=>{
  const {plan}=fixture(t);
  assert.deepEqual(pending(plan()),[]);
  assert.throws(()=>execFileSync(process.execPath,[path.join(root,'agent-sync/scripts/agent-sync.mjs'),'after-pull','--all'],{stdio:'pipe'}), /Command failed/);
});

test('upgrade only the known pull reminder to cover every push and preserve custom reminders',t=>{
  const {put,get,plan}=fixture(t);
  put('.claude/CLAUDE.md',previousReminder.replaceAll('\n','\r\n')+'\r\nKeep local text');
  put('.gemini/GEMINI.md',previousReminder.replace('agent to pull','agent to inspect'));
  const first=plan();
  assert.equal(action(first,'gemini'),'blocked');
  applyPlan(first);
  assert.match(get('.claude/CLAUDE.md'),/Every owner-authorized push[\s\S]*OTHER-PC\.md/);
  assert.match(get('.claude/CLAUDE.md'),/Keep local text/);
  assert.match(get('.gemini/GEMINI.md'),/agent to inspect/);
  assert.deepEqual(pending(plan()),[]);
});
