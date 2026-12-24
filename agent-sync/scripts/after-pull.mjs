// Only the agent-assisted, owner-requested pull path invokes this command.
// No hooks, network access, pairing, live QA, service restart or automatic background work.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {isUtf8} from 'node:buffer';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {merge, routes} from './sync-personal-chrome.mjs';
import {assertSafeSkillApply} from './sync-safety.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const assets = path.join(root, 'tools/personal-chrome');
const readAsset = name => fs.readFileSync(path.join(assets, name), 'utf8');
if (!fs.existsSync(path.join(assets,'updates.json'))) {
  throw new Error('Run after-pull from the refreshed SKILLS main checkout using its own agent-sync script.');
}
const updates = JSON.parse(readAsset('updates.json'));
const git = (...args) => execFileSync('git', ['-C', root, ...args], {
  encoding:'utf8', windowsHide:true, timeout:15000, stdio:['ignore','pipe','ignore']
}).trim();
const normalize = text => text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trimEnd();
const digest = text => createHash('sha256').update(normalize(text)).digest('hex');
const eol = text => text.includes('\r\n') ? '\r\n' : '\n';
const installText = (text, original) => (original?.startsWith('\uFEFF') ? '\uFEFF' : '') +
  (normalize(text) + '\n').replaceAll('\n', eol(original ?? ''));
const fail = reason => { throw new Error(reason); };

export function verifySource() {
  const origin = git('remote','get-url','origin');
  if (!/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)Yousuf59zaman\/SKILLS(?:\.git)?\/?$/i.test(origin) ||
      git('branch','--show-current') !== 'main' || git('rev-parse','HEAD') !== git('rev-parse','refs/remotes/origin/main') ||
      git('rev-parse','--show-prefix') !== '') fail('Use the reviewed SKILLS main checkout at the fetched origin/main.');
  const files = ['AGENTS.md','agent-sync','tools/personal-chrome','skill-manager/references/skill-aliases.json'];
  if (git('--no-optional-locks','status','--porcelain','--untracked-files=all','--',...files))
    fail('Local installer changes detected. Preserve and review them before applying.');
  git('ls-files','--error-unmatch','--','agent-sync/scripts/after-pull.mjs','tools/personal-chrome/updates.json',
    'tools/personal-chrome/PersonalChromeBrowse.mjs','tools/personal-chrome/personal-chrome.js');
}

export function patch(source, update) {
  if (digest(source) === update.result) return source;
  if (digest(source) !== update.base) fail('unrecognized base version');
  const lines = normalize(source).split('\n');
  for (const edit of [...update.edits].reverse()) lines.splice(...edit);
  const result = lines.join('\n');
  if (digest(result) !== update.result) fail('unexpected patch result');
  return installText(result,source);
}

function reviewed(original, target, meta = {}) {
  if (original === null) return installText(target,null);
  const hash = digest(original);
  if (hash === digest(target) || meta.equivalent?.includes(hash)) return original;
  if (hash === meta.base || meta.upgradable?.includes(hash)) return installText(target, original);
  fail('custom local version preserved');
}

export const previousReminder = [
  '<!-- skills-pull-reminder:start -->',
  'When the owner asks an agent to pull Yousuf59zaman/SKILLS main, re-read AGENTS.md in that refreshed checkout, even when already current. Review, preview, apply compatible portable setup and verify in the same task. Respect narrower requests. Never run this on a push, fetch-only request, unattended task or other repository.',
  '<!-- skills-pull-reminder:end -->'
].join('\n');
const reminder = [
  '<!-- skills-pull-reminder:start -->',
  'Every owner-authorized push to Yousuf59zaman/SKILLS main must include matching OTHER-PC.md instructions for all changes. Follow the publishing procedure in the checkout AGENTS.md. On an owner-requested pull, re-read AGENTS.md and OTHER-PC.md even if current. Apply and verify compatible updates in the same task. Respect narrower instructions. Never install on a push, fetch-only request, unattended task or another repository.',
  '<!-- skills-pull-reminder:end -->'
].join('\n');

function instructions(src, key) {
  const initial = key==='vscode' && !src?.trim() ? '---\napplyTo: "**"\n---\n' : (src ?? '');
  // Leave a native Codex executor policy in place. Other clients receive only the portable rule.
  const native = key === 'codex' && initial.includes('<!-- codex-muse-executor:start -->') &&
    initial.includes('-PersonalChrome') && initial.includes('OpenCode Browse');
  const result = native ? initial : merge(initial,key);
  if (initial.includes('<!-- owner-personal-chrome:') && result !== initial)
    fail('custom managed browser rule needs review');
  if (result.includes('<!-- skills-pull-reminder:')) {
    const old = previousReminder.replaceAll('\n',eol(result));
    if (result.split('<!-- skills-pull-reminder:').length !== 3) fail('duplicate pull reminder needs review');
    if (result.includes(old)) return result.replace(old,reminder.replaceAll('\n',eol(result)));
    if (!result.includes(reminder.replaceAll('\n',eol(result)))) fail('custom pull reminder needs review');
    return result;
  }
  const nl = eol(result);
  return result + (result.endsWith('\n') ? nl : nl + nl) + reminder.replaceAll('\n',nl) + nl;
}

function prompt(src) {
  if (src === null || !/"browser"\s*:\s*\{/.test(src)) return src;
  const {previous, next} = updates.prompt;
  const parts = src.split(/("browser"\s*:\s*\{[^{}]*?\n[ \t]*)("prompt":[^\r\n]*)/);
  if (parts.length !== 4 || ![previous,next].includes(parts[2].trim())) fail('custom browser prompt needs review');
  return parts[0] + parts[1] + next + parts[3];
}

// Keep writes inside the selected home. Never traverse a junction or a symlink.
function checked(home, file) {
  const rel = path.relative(home,file);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.includes(':')) fail('unexpected destination');
  let cur = home;
  for (const part of rel.split(path.sep)) {
    cur = path.join(cur,part);
    const st = fs.lstatSync(cur,{throwIfNoEntry:false});
    if (!st) return null;
    if (st.isSymbolicLink() || (cur !== file && !st.isDirectory())) fail('linked or invalid destination');
  }
  return fs.lstatSync(file);
}

// The Codex account switcher intentionally shares AGENTS.md with runtime shadows.
// Account for every link and preserve the inode. Unknown aliases remain blocked.
function knownCodexLinks(home,file,st) {
  if (file !== path.join(home,'.codex/AGENTS.md')) return false;
  const peers = path.join(home,'.codex/multi-auth/runtime-shadow-homes');
  if (!checked(home,peers)?.isDirectory()) return false;
  let count = 1;
  for (const entry of fs.readdirSync(peers,{withFileTypes:true})) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
    const peer = checked(home,path.join(peers,entry.name,'AGENTS.md'));
    if (peer && peer.ino===st.ino && peer.dev===st.dev) count++;
  }
  return count===st.nlink;
}

function read(home,file) {
  const st = checked(home,file);
  if (!st) return null;
  if (!st.isFile() || (st.nlink !== 1 && !knownCodexLinks(home,file,st)) || st.size > 4*1024*1024) fail('unsafe target type or size');
  const bytes = fs.readFileSync(file);
  if (!isUtf8(bytes) || bytes.includes(0)) fail('expected UTF-8 text');
  return bytes.toString();
}

const skillRoots = ['.codex/skills','.claude/skills','.gemini/antigravity/skills','.vscode/skills','.config/opencode/skills'];
export function planSetup({home, appData = path.join(home,'AppData/Roaming')}) {
  home = path.resolve(home);
  const local = rel => path.resolve(home,rel);
  const groups = [];
  const directory = dir => checked(home,local(dir))?.isDirectory();
  const group = (key, enabled, build) => {
    const files = [];
    const add = (name, rel, transform) => {
      const file = local(rel);
      const before = read(home,file);
      const after = transform(before);
      if (after !== before) files.push({name,file,before,after});
    };
    try {
      if (!enabled()) return groups.push({key,action:'not-installed',files:[]});
      build(add);
      groups.push({key,action:files.length ? 'update' : 'verified',files});
    } catch (err) {
      groups.push({key,action:'blocked',reason:err.code || err.message,files:[]});
    }
  };

  const vscode = path.join(appData,'Code/User');
  const targets = {codex:'.codex/AGENTS.md', ...routes, vscode:path.join(vscode,'prompts/owner-context.instructions.md')};
  for (const [key,file] of Object.entries(targets)) {
    const dir = key==='vscode' ? vscode : path.dirname(file);
    group(key, () => directory(dir) && (key!=='codex' ||
      ['AGENTS.md','skills','config.toml'].some(marker=>checked(home,local('.codex/'+marker)))),
      add => add(key,file,src=>instructions(src,key)));
  }
  const installed = groups.some(g=>['update','verified'].includes(g.action));
  group('launcher', () => installed, add => {
    for (const name of ['MuseTaskCore.ps1','Invoke-MuseTask.ps1']) {
      const base = git('show','HEAD:tools/codex-muse-launcher/'+name);
      const target = patch(base,updates[name]);
      add(name,'.codex/scripts/'+name,src=>reviewed(src,target,updates[name]));
    }
    add('bridge','.codex/scripts/PersonalChromeBrowse.mjs',src=>reviewed(src,readAsset('PersonalChromeBrowse.mjs'),updates.bridge));
  });
  const config = '.config/opencode/opencode.jsonc';
  group('opencode-prompt', () => checked(home,local(config)), add => add('prompt',config,prompt));
  const plugins = '.openclaw/workspace/plugins/';
  group('openclaw-plugins', () => directory('.openclaw/workspace'), add => {
    if (groups.find(g=>g.key==='launcher').action === 'blocked') fail('local launcher needs review');
    add('tool',plugins+'browser-media-router/personal-chrome.js',src=>reviewed(src,readAsset('personal-chrome.js')));
    for (const [key,file] of Object.entries({router:'browser-media-router/index.js',
        manifest:'browser-media-router/openclaw.plugin.json', enforcer:'browser-profile-enforcer/index.js'})) {
      add(key,plugins+file,src => src === null ? fail('compatible OpenClaw host plugins missing') : patch(src,updates[key]));
    }
  });
  // Existence only. Never load, create, migrate or print a binding.
  const present = file => {
    try { return !!checked(home,local(file))?.isFile(); } catch { return false; }
  };
  return {home, groups, pairing:present('.codex/scripts/personal-chrome.binding.local.json')?'present-unverified':'pending',
    browse:present('.local/bin/browse.exe')?'present-unverified':'missing'};
}

export function applyPlan({home,groups}) {
  const selected = groups.filter(g=>g.action==='update');
  if (!selected.length) return;
  const backup = path.join(home,'.codex/backups/skills-pull-'+new Date().toISOString().replace(/\D/g,'')+'-'+randomUUID());
  if (checked(home,backup)) fail('backup collision');
  const matches = row => read(home,row.file) === row.before;
  const rows = selected.flatMap(g=>g.files);
  if (!rows.every(matches)) fail('targets changed since preview');
  fs.mkdirSync(backup,{recursive:true,mode:0o700});
  for (const row of rows) {
    // Never back up the rest of an OpenCode configuration with this operation.
    const data = row.name === 'prompt' ? updates.prompt.previous : row.before;
    if (data !== null) fs.writeFileSync(path.join(backup,row.name+'.before'),data,{flag:'wx',mode:0o600});
  }
  fs.writeFileSync(path.join(backup,'changes.json'),JSON.stringify(rows.map(r=>({
    name:r.name,path:path.relative(home,r.file),created:r.before===null
  }))),{flag:'wx',mode:0o600});
  const done = [];
  try {
    for (const row of rows) {
      fs.mkdirSync(path.dirname(row.file),{recursive:true,mode:0o700});
      if (!matches(row)) fail('concurrent edit detected');
      if (row.before === null) {
        fs.writeFileSync(row.file,row.after,{flag:'wx',mode:0o600});
      } else if (fs.statSync(row.file).nlink>1) {
        // read() admits only the verified Codex shadows above.
        fs.writeFileSync(row.file,row.after);
      } else {
        const tmp = row.file+'.skills-'+randomUUID();
        const mode = fs.statSync(row.file).mode & 0o777;
        fs.writeFileSync(tmp,row.after,{flag:'wx',mode});
        try {
          if (!matches(row)) fail('concurrent edit detected');
          fs.renameSync(tmp,row.file);
        } finally { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
      }
      done.push(row);
      if (read(home,row.file)!==row.after) fail('readback failed');
    }
  } catch (err) {
    let conflict = false;
    for (const row of done.reverse()) {
      try {
        if (read(home,row.file)!==row.after) { conflict=true; continue; }
        if (row.before===null) fs.unlinkSync(row.file);
        else fs.writeFileSync(row.file,row.before);
      } catch { conflict=true; }
    }
    if (conflict) fail('rollback conflict, inspect the private backup before retrying');
    throw err;
  }
  for (const group of selected) group.action='updated';
  return path.basename(backup);
}

function prerequisites() {
  // Report availability only. Do not invoke binaries, connect to a profile or probe credentials.
  const dirs = (process.env.PATH || '').split(path.delimiter)
    .map(p=>p.replace(/^"|"$/g,'')).filter(p=>/^[A-Za-z]:[\\/]/.test(p));
  const appData = process.env.APPDATA;
  const bundled = appData ? ['@opencode/cli','opencode-ai'].map(p=>path.join(appData,'npm/node_modules',p,'bin')) : [];
  function available(exe, paths) {
    return paths.some(p=>{
      try { return fs.statSync(path.join(p,exe)).isFile(); } catch { return false; }
    }) ? 'present-unverified' : 'missing';
  }
  return {pwsh:available('pwsh.exe',dirs),opencode:available('opencode.exe',[...dirs,...bundled])};
}

function main(args) {
  if (args.length>1 || (args.length && args[0]!=='--apply')) fail('Only --apply is supported.');
  if (process.platform!=='win32') fail('This portable setup currently targets Windows PCs.');
  verifySource();
  const apply = args.includes('--apply');
  const home = os.homedir();
  const config = {home, appData:process.env.APPDATA};
  const plan = planSetup(config);
  let backup;
  if (apply) {
    assertSafeSkillApply({apply, roots:skillRoots.map(p=>path.join(home,p)),githubWorktree:root});
    backup=applyPlan(plan);
    if (planSetup(config).groups.some(g=>g.action==='update')) fail('changes remain after apply');
  }
  const targets = plan.groups.map(({key,action,reason,files})=>({
    key,action,reason,changes:files.map(row=>path.relative(home,row.file))
  }));
  console.log(JSON.stringify({mode:apply?'apply':'preview',targets,backup,
    pairing:plan.pairing,browse:plan.browse,...prerequisites(),liveCheck:'not-run',
    blocked:targets.filter(t=>t.action==='blocked').map(t=>t.key)},null,2));
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)); }
  catch (err) {
    console.error('After-pull setup stopped:',err.code || err.message);
    process.exitCode=1;
  }
}
