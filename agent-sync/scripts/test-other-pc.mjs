// Local Git fixtures only. There is no transport, push, browser or real agent home.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {prepareOtherPc,checkOtherPc} from './other-pc.mjs';

const note='OTHER-PC.md';
function fixture(t) {
  const parent=fs.realpathSync(os.tmpdir());
  const dir=fs.mkdtempSync(path.join(parent,'skills-note-'));
  t.after(()=>{
    if (path.dirname(dir)===parent && path.basename(dir).startsWith('skills-note-'))
      fs.rmSync(dir,{recursive:true,force:true});
  });
  const git=(...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8',stdio:'pipe',windowsHide:true});
  const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
  function put(f,text,stage=true) {
    fs.mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});
    fs.writeFileSync(path.join(dir,f),text);
    if (stage) git('add','--',f);
  }
  git('init','-q','-b','main');
  git('config','user.name','Offline test');
  git('config','user.email','test@example.invalid');
  git('config','core.hooksPath',path.join(dir,'.git/no-hooks'));
  git('config','commit.gpgSign','false');
  git('config','core.autocrlf','false');
  git('remote','add','origin','https://github.com/Yousuf59zaman/SKILLS.git');
  put('example/SKILL.md','first\n');
  git('commit','-qm','initial');
  git('update-ref','refs/remotes/origin/main','HEAD');
  return {git,put,read,prepare:()=>prepareOtherPc(dir),check:(head=false)=>checkOtherPc(dir,head)};
}
test('scope covers multiple skills and excludes unrelated work. Changed payload invalidates an old note',t=>{
  const {git,put,read,prepare,check}=fixture(t);
  put('example/SKILL.md','second\n');
  put('new-skill/SKILL.md','new\n');
  put('local.txt','not for Git',false);
  assert.throws(()=>check(),/Missing or stale/);
  prepare();
  assert.match(read(note),/example.*new-skill/);
  assert.doesNotMatch(read(note),/local.txt/);
  assert.ok(check());
  assert.ok(prepare());
  put('example/SKILL.md','third\n');
  assert.throws(()=>check(),/stale/);
  prepare();
  git('commit','-qm','publish update');
  assert.ok(check(true));
  assert.match(git('status','--porcelain'),/^\?\? local.txt/);
  put('new-skill/install.mjs','another change\n');
  git('commit','-qm','accidental later change');
  assert.throws(()=>check(true),/stale/);
});
test('each revision needs its own handoff, including repository docs with no extra installation',t=>{
  const {git,put,read,prepare,check}=fixture(t);
  assert.throws(prepare,/No outgoing/);
  put('README.md','one');
  prepare();
  assert.match(read(note),/No additional local setup/);
  git('commit','-qm','first docs');
  git('update-ref','refs/remotes/origin/main','HEAD');
  put('README.md','two');
  assert.throws(()=>check(),/stale/);
  prepare();
  assert.ok(check());
});
test('unknown tools and removals require specific agent-written instructions',t=>{
  const {git,put,read,prepare,check}=fixture(t);
  git('rm','-q','example/SKILL.md');
  put('tools/new-tool/setup.mjs','tool');
  assert.throws(prepare,/Additional steps/);
  assert.match(read(note),/removals or renames/);
  assert.throws(()=>check(),/Additional steps/);
  put(note,read(note)+'Preserve the old skill. Review the new tool in a temporary home before installing.\n');
  assert.ok(check());
  put('README.md','changed');
  assert.throws(prepare,/existing staged note/);
});
test('reject edits to the handoff, other origins and restricted paths',t=>{
  const {git,put,prepare}=fixture(t);
  put('codex-execution-policy/SKILL.md','excluded');
  assert.throws(prepare,/Excluded/);
  git('rm','-q','--cached','codex-execution-policy/SKILL.md');
  put('example/SKILL.md','second');
  put(note,'my unsaved note',false);
  assert.throws(prepare,/unstaged/);
  git('remote','set-url','origin','https://example.invalid/other/repo.git');
  assert.throws(prepare,/official/);
});
test('managed procedures cover agent sync, project workflow and the explicit personal browser route',t=>{
  const {put,prepare,read}=fixture(t);
  put('agent-sync/SKILL.md','agent');
  put('project-workflow/SKILL.md','workflow');
  put('tools/personal-chrome/README.md','browser');
  prepare();
  assert.match(read(note),/standard Agent Sync copies/);
  assert.match(read(note),/--install-workflow/);
  assert.match(read(note),/Pairing stays/);
});
test('all repository agent entry points route both push and pull to the handoff',()=>{
  const root=fileURLToPath(new URL('../../',import.meta.url));
  for (const file of ['AGENTS.md','GEMINI.md','CLAUDE.md','.github/copilot-instructions.md','README.md','agent-sync/SKILL.md']) {
    const text=fs.readFileSync(path.join(root,file),'utf8');
    for (const pattern of [/push/i,/pull/i,/OTHER-PC\.md/]) assert.match(text,pattern,file);
  }
});
